BEGIN;
CREATE FUNCTION public.consultar_invitacion_inicial(p_secreto text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE i public.invitacion; resultado text;
  anterior text:=current_setting('app.empresa_id',true);
  hash_anterior text:=current_setting('app.invitacion_hash',true);
BEGIN
  IF NOT (current_database()='aytana_test' OR (current_database()='aytana_dev'
    AND coalesce(inet_client_addr() IN ('127.0.0.1'::inet,'::1'::inet),false)))
    OR p_secreto IS NULL OR p_secreto !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
  PERFORM set_config('app.invitacion_hash',encode(sha256(convert_to(p_secreto,'UTF8')),'hex'),true);
  SELECT * INTO i FROM public.invitacion WHERE secreto_hash=sha256(convert_to(p_secreto,'UTF8'))
    AND consumida_en IS NULL AND revocada_en IS NULL AND expira_en>clock_timestamp();
  PERFORM set_config('app.invitacion_hash',coalesce(hash_anterior,''),true);
  IF i.id IS NULL THEN RETURN NULL; END IF;
  PERFORM set_config('app.empresa_id',i.empresa_id::text,true);
  SELECT e.razon_social INTO resultado FROM public.empresa e
    JOIN public.membresia m ON m.empresa_id=e.id AND m.persona_id=i.persona_id AND m.rol_empresarial_id=i.rol_empresarial_id
    JOIN public.persona p ON p.empresa_id=e.id AND p.id=m.persona_id
    JOIN public.rol_empresarial r ON r.empresa_id=e.id AND r.id=m.rol_empresarial_id
    JOIN public.cuenta c ON c.id=m.cuenta_id AND c.correo_canonico=i.correo_canonico
    WHERE e.id=i.empresa_id AND e.estado='pendiente' AND e.archivado_en IS NULL
      AND m.administrador_inicial AND m.estado='pendiente' AND c.estado='pendiente'
      AND p.estado='inactiva' AND p.archivado_en IS NULL AND r.activo
      AND NOT EXISTS(SELECT 1 FROM public.credencial WHERE cuenta_id=c.id)
      AND NOT EXISTS(SELECT 1 FROM public.cuenta_rol_global WHERE cuenta_id=c.id);
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  RETURN resultado;
END $$;
REVOKE ALL ON FUNCTION public.consultar_invitacion_inicial(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consultar_invitacion_inicial(text) TO aytana_app;
COMMIT;
