BEGIN;
CREATE OR REPLACE FUNCTION gestionar_invitacion_inicial(p_sesion text,p_empresa uuid,p_operacion text,p_hash bytea,p_correlacion uuid)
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
  -- Revalidar tras esperar bloqueos: la sesion pudo caducar durante la espera.
  IF NOT EXISTS (SELECT 1 FROM public.sesion WHERE secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND revocada_en IS NULL AND expira_en>ahora) THEN
    RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501';
  END IF;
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

COMMIT;
