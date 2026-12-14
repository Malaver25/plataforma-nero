BEGIN;
CREATE FUNCTION public.ficha_empresa_administrativa(p_sesion text,p_empresa uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE anterior text:=current_setting('app.empresa_id',true); ficha jsonb; administrador jsonb;
BEGIN
  IF p_empresa IS NULL THEN RAISE EXCEPTION 'Empresa requerida' USING ERRCODE='22023'; END IF;
  -- El catálogo ya valida la sesión global y empresas.consultar.
  ficha:=public.consultar_empresas_administrativas(p_sesion,p_empresa,'',NULL,1,1);
  IF ficha->>'total'='1' AND EXISTS (
    SELECT 1 FROM public.sesion s JOIN public.cuenta_rol_global cr ON cr.cuenta_id=s.cuenta_id
    JOIN public.rol_global r ON r.id=cr.rol_global_id
    JOIN public.rol_global_permiso rp ON rp.rol_global_id=r.id JOIN public.permiso p ON p.id=rp.permiso_id
    WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='global'
      AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND r.activo
      AND p.ambito='global' AND p.codigo='empresas.invitacion_inicial'
  ) THEN
    PERFORM set_config('app.empresa_id',p_empresa::text,true);
    SELECT jsonb_build_object('nombre',p.nombre,'correo',c.correo,
      'estado',CASE WHEN i.id IS NULL THEN 'sin_emitir' WHEN i.consumida_en IS NOT NULL THEN 'aceptada'
        WHEN i.revocada_en IS NOT NULL THEN 'revocada' WHEN i.expira_en<=clock_timestamp() THEN 'vencida' ELSE 'vigente' END,
      'expira',i.expira_en,
      'gestionable',e.estado='pendiente' AND e.archivado_en IS NULL AND m.estado='pendiente'
        AND c.estado='pendiente' AND p.estado='inactiva' AND p.archivado_en IS NULL AND r.activo
        AND NOT EXISTS(SELECT 1 FROM public.credencial WHERE cuenta_id=c.id)
        AND NOT EXISTS(SELECT 1 FROM public.cuenta_rol_global WHERE cuenta_id=c.id))
    INTO administrador
    FROM public.membresia m JOIN public.empresa e ON e.id=m.empresa_id
    JOIN public.persona p ON p.empresa_id=m.empresa_id AND p.id=m.persona_id
    JOIN public.cuenta c ON c.id=m.cuenta_id
    JOIN public.rol_empresarial r ON r.empresa_id=m.empresa_id AND r.id=m.rol_empresarial_id
    LEFT JOIN LATERAL (
      SELECT id,consumida_en,revocada_en,expira_en FROM public.invitacion
      WHERE empresa_id=m.empresa_id AND persona_id=m.persona_id AND correo_canonico=c.correo_canonico
      ORDER BY creada_en DESC,id DESC LIMIT 1
    ) i ON true
    WHERE m.empresa_id=p_empresa AND m.administrador_inicial;
    PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  END IF;
  RETURN ficha || jsonb_build_object('administradorInicial',administrador);
END $$;
REVOKE ALL ON FUNCTION public.ficha_empresa_administrativa(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ficha_empresa_administrativa(text,uuid) TO aytana_app;
COMMIT;
