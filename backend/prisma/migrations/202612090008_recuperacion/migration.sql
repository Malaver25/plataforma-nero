BEGIN;
ALTER TABLE "recuperacion_contrasena" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recuperacion_contrasena" FORCE ROW LEVEL SECURITY;
CREATE POLICY recuperacion_operacion ON recuperacion_contrasena TO aytana_migrator
USING (cuenta_id=NULLIF(current_setting('app.recuperacion_cuenta',true),'')::uuid
 OR encode(secreto_hash,'hex')=current_setting('app.recuperacion_hash',true))
WITH CHECK (cuenta_id=NULLIF(current_setting('app.recuperacion_cuenta',true),'')::uuid);

CREATE FUNCTION solicitar_recuperacion(p_correo text,p_hash bytea,p_correlacion uuid)
RETURNS TABLE(recuperacion_id uuid,expira timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE c public.cuenta; nuevo uuid; ahora timestamptz; anterior text:=current_setting('app.recuperacion_cuenta',true);
BEGIN
  IF current_database()<>'aytana_test' OR octet_length(p_hash) IS DISTINCT FROM 32 THEN RAISE EXCEPTION 'Operacion no disponible' USING ERRCODE='P0001'; END IF;
  SELECT * INTO c FROM public.cuenta WHERE correo_canonico=p_correo AND estado='activa';
  IF NOT FOUND THEN RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(c.id::text,1));
  SELECT * INTO c FROM public.cuenta WHERE id=c.id AND estado='activa' FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.credencial WHERE cuenta_id=c.id) THEN RETURN; END IF;
  PERFORM set_config('app.recuperacion_cuenta',c.id::text,true);
  ahora:=clock_timestamp(); nuevo:=gen_random_uuid();
  UPDATE public.recuperacion_contrasena SET revocada_en=ahora WHERE cuenta_id=c.id AND revocada_en IS NULL AND consumida_en IS NULL;
  INSERT INTO public.recuperacion_contrasena(id,cuenta_id,secreto_hash,creada_en,expira_en)
  VALUES(nuevo,c.id,p_hash,ahora,ahora+interval '30 minutes');
  INSERT INTO public.evento_auditoria(id,actor_cuenta_id,accion,resultado,correlacion_id,detalle)
  VALUES(gen_random_uuid(),c.id,'recuperacion.solicitar','exito',p_correlacion,'{}');
  PERFORM set_config('app.recuperacion_cuenta',coalesce(anterior,''),true);
  RETURN QUERY SELECT nuevo,ahora+interval '30 minutes';
END $$;

-- Resolución mínima solo con prueba de secreto; se usa para limitar por cuenta.
CREATE FUNCTION cuenta_recuperacion(p_secreto text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE resultado uuid; anterior text:=current_setting('app.recuperacion_hash',true);
BEGIN
  IF current_database()<>'aytana_test' OR p_secreto IS NULL OR p_secreto !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
  PERFORM set_config('app.recuperacion_hash',encode(sha256(convert_to(p_secreto,'UTF8')),'hex'),true);
  SELECT r.cuenta_id INTO resultado FROM public.recuperacion_contrasena r JOIN public.cuenta c ON c.id=r.cuenta_id
  WHERE r.secreto_hash=sha256(convert_to(p_secreto,'UTF8')) AND r.consumida_en IS NULL AND r.revocada_en IS NULL AND r.expira_en>clock_timestamp() AND c.estado='activa';
  PERFORM set_config('app.recuperacion_hash',coalesce(anterior,''),true);
  RETURN resultado;
END $$;

CREATE FUNCTION confirmar_recuperacion(p_secreto text,p_argon text,p_correlacion uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE r public.recuperacion_contrasena; ahora timestamptz; h bytea;
 anterior text:=current_setting('app.recuperacion_hash',true); cuenta_anterior text:=current_setting('app.recuperacion_cuenta',true);
BEGIN
  IF current_database()<>'aytana_test' OR p_secreto IS NULL OR p_secreto !~ '^[A-Za-z0-9_-]{43}$' OR p_argon IS NULL OR p_argon NOT LIKE '$argon2id$%' THEN RAISE EXCEPTION 'Recuperacion no valida' USING ERRCODE='P0001'; END IF;
  h:=sha256(convert_to(p_secreto,'UTF8'));
  PERFORM set_config('app.recuperacion_hash',encode(h,'hex'),true);
  SELECT * INTO r FROM public.recuperacion_contrasena WHERE secreto_hash=h;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recuperacion no valida' USING ERRCODE='P0001'; END IF;
  -- Misma coordinación con solicitud y login: cuenta primero, luego secreto.
  PERFORM pg_advisory_xact_lock(hashtextextended(r.cuenta_id::text,1));
  PERFORM 1 FROM public.cuenta WHERE id=r.cuenta_id AND estado='activa' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recuperacion no valida' USING ERRCODE='P0001'; END IF;
  PERFORM set_config('app.recuperacion_cuenta',r.cuenta_id::text,true);
  SELECT * INTO r FROM public.recuperacion_contrasena WHERE secreto_hash=h FOR UPDATE;
  ahora:=clock_timestamp();
  IF r.consumida_en IS NOT NULL OR r.revocada_en IS NOT NULL OR r.expira_en<=ahora THEN RAISE EXCEPTION 'Recuperacion no valida' USING ERRCODE='P0001'; END IF;
  UPDATE public.credencial SET hash_argon2id=p_argon,cambiada_en=ahora WHERE cuenta_id=r.cuenta_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recuperacion no valida' USING ERRCODE='P0001'; END IF;
  UPDATE public.recuperacion_contrasena SET consumida_en=ahora WHERE id=r.id AND consumida_en IS NULL AND revocada_en IS NULL AND expira_en>ahora;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recuperacion no valida' USING ERRCODE='P0001'; END IF;
  UPDATE public.recuperacion_contrasena SET revocada_en=ahora WHERE cuenta_id=r.cuenta_id AND id<>r.id AND consumida_en IS NULL AND revocada_en IS NULL;
  UPDATE public.sesion SET revocada_en=ahora WHERE cuenta_id=r.cuenta_id AND revocada_en IS NULL;
  INSERT INTO public.evento_auditoria(id,actor_cuenta_id,accion,resultado,correlacion_id,detalle)
  VALUES(gen_random_uuid(),r.cuenta_id,'recuperacion.confirmar','exito',p_correlacion,'{}');
  PERFORM set_config('app.recuperacion_hash',coalesce(anterior,''),true);
  PERFORM set_config('app.recuperacion_cuenta',coalesce(cuenta_anterior,''),true);
END $$;
CREATE POLICY auditoria_recuperacion ON evento_auditoria FOR INSERT TO aytana_migrator
WITH CHECK (empresa_id IS NULL AND actor_membresia_id IS NULL AND actor_cuenta_id=NULLIF(current_setting('app.recuperacion_cuenta',true),'')::uuid
 AND accion IN ('recuperacion.solicitar','recuperacion.confirmar') AND detalle='{}'::jsonb AND resultado='exito');
CREATE POLICY auditoria_sesiones ON evento_auditoria FOR INSERT TO aytana_app
WITH CHECK (empresa_id IS NULL AND actor_membresia_id IS NULL AND actor_cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
 AND accion IN ('sesion.revocar','sesion.cerrar_todas') AND detalle='{}'::jsonb AND resultado='exito');
REVOKE ALL ON FUNCTION solicitar_recuperacion(text,bytea,uuid),cuenta_recuperacion(text),confirmar_recuperacion(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION solicitar_recuperacion(text,bytea,uuid),cuenta_recuperacion(text),confirmar_recuperacion(text,text,uuid) TO aytana_app;
COMMIT;
