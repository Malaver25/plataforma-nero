BEGIN;
-- Permiso único autorizado: no concede lectura empresarial ni otros permisos.
INSERT INTO permiso(id,codigo,ambito,recurso,accion,descripcion)
VALUES ('a1100000-0000-4000-8000-000000000001','empresas.invitacion_inicial','global','invitacion_inicial','gestionar','Emitir, revocar y reemplazar la invitación inicial de empresas pendientes');
INSERT INTO rol_global_permiso(rol_global_id,permiso_id)
SELECT id,'a1100000-0000-4000-8000-000000000001'::uuid FROM rol_global WHERE codigo='administrador_global_inicial';

-- Solo el propietario de estas funciones puede localizar la invitación por hash.
-- El rol API no recibe SELECT/INSERT/UPDATE sobre invitaciones ni UPDATE de cuentas.
CREATE POLICY invitacion_secreto ON invitacion FOR SELECT TO aytana_migrator
USING (encode(secreto_hash,'hex')=current_setting('app.invitacion_hash',true));

CREATE FUNCTION gestionar_invitacion_inicial(p_sesion text,p_empresa uuid,p_operacion text,p_hash bytea,p_correlacion uuid)
RETURNS TABLE(invitacion_id uuid,correo text,expira timestamptz)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE anterior text:=current_setting('app.empresa_id',true); actor uuid; m public.membresia; c public.cuenta; nuevo uuid; fin timestamptz; ahora timestamptz;
BEGIN
  -- Entrega implementada exclusivamente en el entorno de pruebas local.
  IF current_database()<>'aytana_test' THEN RAISE EXCEPTION 'Entrega no disponible' USING ERRCODE='P0001'; END IF;
  IF p_operacion NOT IN ('emitir','reemplazar','revocar') OR p_operacion IS NULL THEN RAISE EXCEPTION 'Solicitud no válida' USING ERRCODE='P0001'; END IF;
  SELECT s.cuenta_id INTO actor FROM public.sesion s JOIN public.cuenta a ON a.id=s.cuenta_id
  WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='global' AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND a.estado='activa'
  AND EXISTS (SELECT 1 FROM public.cuenta_rol_global cr JOIN public.rol_global r ON r.id=cr.rol_global_id
    JOIN public.rol_global_permiso rp ON rp.rol_global_id=r.id JOIN public.permiso p ON p.id=rp.permiso_id
    WHERE cr.cuenta_id=a.id AND r.activo AND p.codigo='empresas.invitacion_inicial' AND p.ambito='global')
  FOR SHARE OF s,a;
  IF actor IS NULL THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
  PERFORM set_config('app.empresa_id',p_empresa::text,true);
  PERFORM 1 FROM public.empresa WHERE id=p_empresa AND estado='pendiente' AND archivado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicitud no válida' USING ERRCODE='P0001'; END IF;
  SELECT * INTO m FROM public.membresia WHERE empresa_id=p_empresa AND administrador_inicial AND estado='pendiente' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicitud no válida' USING ERRCODE='P0001'; END IF;
  SELECT * INTO c FROM public.cuenta WHERE id=m.cuenta_id AND estado='pendiente' FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.credencial WHERE cuenta_id=m.cuenta_id) OR EXISTS(SELECT 1 FROM public.cuenta_rol_global WHERE cuenta_id=m.cuenta_id)
    OR NOT EXISTS(SELECT 1 FROM public.persona WHERE empresa_id=p_empresa AND id=m.persona_id AND archivado_en IS NULL AND estado='inactiva')
    OR NOT EXISTS(SELECT 1 FROM public.rol_empresarial WHERE empresa_id=p_empresa AND id=m.rol_empresarial_id AND activo)
  THEN RAISE EXCEPTION 'Solicitud no válida' USING ERRCODE='P0001'; END IF;
  ahora:=clock_timestamp();
  IF p_operacion='emitir' AND EXISTS(SELECT 1 FROM public.invitacion WHERE empresa_id=p_empresa AND correo_canonico=c.correo_canonico AND consumida_en IS NULL AND revocada_en IS NULL)
  THEN RAISE EXCEPTION 'Invitación abierta existente' USING ERRCODE='P0001'; END IF;
  IF p_operacion IN ('reemplazar','revocar') THEN
    UPDATE public.invitacion SET revocada_en=ahora WHERE empresa_id=p_empresa AND correo_canonico=c.correo_canonico AND consumida_en IS NULL AND revocada_en IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Solicitud no válida' USING ERRCODE='P0001'; END IF;
  END IF;
  IF p_operacion<>'revocar' THEN
    IF octet_length(p_hash) IS DISTINCT FROM 32 THEN RAISE EXCEPTION 'Solicitud no válida' USING ERRCODE='P0001'; END IF;
    nuevo:=gen_random_uuid(); fin:=ahora+interval '48 hours';
    INSERT INTO public.invitacion(id,empresa_id,persona_id,rol_empresarial_id,correo_canonico,secreto_hash,creada_por_cuenta_id,creada_en,expira_en)
    VALUES(nuevo,p_empresa,m.persona_id,m.rol_empresarial_id,c.correo_canonico,p_hash,actor,ahora,fin);
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,accion,resultado,correlacion_id,detalle)
  VALUES(gen_random_uuid(),p_empresa,actor,'invitacion.'||p_operacion,'exito',p_correlacion,'{}');
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  RETURN QUERY SELECT nuevo,CASE WHEN nuevo IS NOT NULL THEN c.correo_canonico ELSE NULL END,fin;
END $$;

CREATE FUNCTION aceptar_invitacion_inicial(p_secreto text,p_argon text,p_correlacion uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE anterior text:=current_setting('app.empresa_id',true); hash_anterior text:=current_setting('app.invitacion_hash',true); p_hash bytea; i public.invitacion; m public.membresia; c public.cuenta; ahora timestamptz;
BEGIN
  IF current_database()<>'aytana_test' OR p_secreto IS NULL OR p_secreto !~ '^[A-Za-z0-9_-]{43}$' THEN RAISE EXCEPTION 'Invitacion no valida' USING ERRCODE='P0001'; END IF;
  p_hash:=sha256(convert_to(p_secreto,'UTF8'));
  IF octet_length(p_hash) IS DISTINCT FROM 32 OR p_argon IS NULL OR p_argon NOT LIKE '$argon2id$%' THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  PERFORM set_config('app.invitacion_hash',encode(p_hash,'hex'),true);
  SELECT * INTO i FROM public.invitacion WHERE secreto_hash=p_hash;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  PERFORM set_config('app.empresa_id',i.empresa_id::text,true);
  -- Mismo orden en emitir/revocar/aceptar: empresa, membresía, cuenta, invitación.
  PERFORM 1 FROM public.empresa WHERE id=i.empresa_id AND estado='pendiente' AND archivado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  SELECT * INTO m FROM public.membresia WHERE empresa_id=i.empresa_id AND persona_id=i.persona_id AND rol_empresarial_id=i.rol_empresarial_id AND administrador_inicial AND estado='pendiente' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  SELECT * INTO c FROM public.cuenta WHERE id=m.cuenta_id AND correo_canonico=i.correo_canonico AND estado='pendiente' FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.credencial WHERE cuenta_id=m.cuenta_id) OR EXISTS(SELECT 1 FROM public.cuenta_rol_global WHERE cuenta_id=m.cuenta_id) THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  PERFORM 1 FROM public.persona WHERE empresa_id=i.empresa_id AND id=i.persona_id AND estado='inactiva' AND archivado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  PERFORM 1 FROM public.rol_empresarial WHERE empresa_id=i.empresa_id AND id=i.rol_empresarial_id AND activo FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  SELECT * INTO i FROM public.invitacion WHERE id=i.id FOR UPDATE;
  ahora:=clock_timestamp();
  IF i.consumida_en IS NOT NULL OR i.revocada_en IS NOT NULL OR i.expira_en<=ahora THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  -- La unicidad parcial de membresía activa impide otra empresa, incluso bajo RLS.
  INSERT INTO public.credencial(cuenta_id,hash_argon2id) VALUES(c.id,p_argon);
  UPDATE public.cuenta SET estado='activa' WHERE id=c.id;
  UPDATE public.persona SET estado='activa' WHERE id=i.persona_id AND empresa_id=i.empresa_id;
  UPDATE public.empresa SET estado='activa' WHERE id=i.empresa_id;
  UPDATE public.membresia SET estado='activa',activada_en=ahora WHERE id=m.id AND empresa_id=i.empresa_id;
  UPDATE public.invitacion SET consumida_en=ahora,consumida_por_cuenta_id=c.id WHERE id=i.id AND consumida_en IS NULL AND revocada_en IS NULL AND expira_en>ahora;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no válida' USING ERRCODE='P0001'; END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,detalle)
  VALUES(gen_random_uuid(),i.empresa_id,c.id,m.id,'invitacion.aceptar','exito',p_correlacion,'{}');
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  PERFORM set_config('app.invitacion_hash',coalesce(hash_anterior,''),true);
  -- No verificar correo ficticio ni crear sesiones ni conceder permisos adicionales.
END $$;
REVOKE ALL ON FUNCTION gestionar_invitacion_inicial(text,uuid,text,bytea,uuid),aceptar_invitacion_inicial(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gestionar_invitacion_inicial(text,uuid,text,bytea,uuid),aceptar_invitacion_inicial(text,text,uuid) TO aytana_app;
COMMIT;
