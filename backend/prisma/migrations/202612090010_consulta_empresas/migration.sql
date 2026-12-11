BEGIN;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.rol_global WHERE codigo='administrador_global_inicial' AND activo)<>1 THEN
    RAISE EXCEPTION 'Rol inicial autorizado no disponible';
  END IF;
END $$;
INSERT INTO permiso(id,codigo,ambito,recurso,accion,descripcion)
VALUES ('a1100000-0000-4000-8000-000000000002','empresas.consultar','global','empresas','consultar','Consultar exclusivamente el catalogo administrativo de empresas');
INSERT INTO rol_global_permiso(rol_global_id,permiso_id)
SELECT id,'a1100000-0000-4000-8000-000000000002'::uuid FROM rol_global WHERE codigo='administrador_global_inicial' AND activo;

-- Solo la funcion propietaria usa esta politica. El runtime no recibe acceso
-- empresarial por establecer GUC. La sesion y permiso se verifican nuevamente.
CREATE POLICY catalogo_administrativo ON empresa FOR SELECT TO aytana_migrator
USING (EXISTS (
  SELECT 1 FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
  JOIN public.cuenta_rol_global cr ON cr.cuenta_id=c.id
  JOIN public.rol_global r ON r.id=cr.rol_global_id
  JOIN public.rol_global_permiso rp ON rp.rol_global_id=r.id
  JOIN public.permiso p ON p.id=rp.permiso_id
  WHERE s.secreto_hash=decode(NULLIF(current_setting('app.catalogo_sesion_hash',true),''),'hex')
    AND s.ambito='global' AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp()
    AND c.estado='activa' AND r.activo AND p.ambito='global' AND p.codigo='empresas.consultar'
));

CREATE FUNCTION consultar_empresas_administrativas(p_sesion text,p_id uuid,p_buscar text,p_estado text,p_pagina integer,p_limite integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE anterior text:=current_setting('app.catalogo_sesion_hash',true); resultado jsonb;
BEGIN
  IF p_sesion IS NULL OR p_sesion !~ '^[A-Za-z0-9_-]{43}$' OR NOT EXISTS (
    SELECT 1 FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.cuenta_rol_global cr ON cr.cuenta_id=c.id JOIN public.rol_global r ON r.id=cr.rol_global_id
    JOIN public.rol_global_permiso rp ON rp.rol_global_id=r.id JOIN public.permiso p ON p.id=rp.permiso_id
    WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='global'
      AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
      AND r.activo AND p.ambito='global' AND p.codigo='empresas.consultar'
  ) THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
  IF p_pagina IS NULL OR p_pagina NOT BETWEEN 1 AND 10000 OR p_limite IS NULL OR p_limite NOT BETWEEN 1 AND 100
    OR p_buscar IS NULL OR length(p_buscar)>160 OR (p_estado IS NOT NULL AND p_estado NOT IN ('pendiente','activa','inactiva'))
  THEN RAISE EXCEPTION 'Consulta invalida' USING ERRCODE='22023'; END IF;
  PERFORM set_config('app.catalogo_sesion_hash',encode(sha256(convert_to(p_sesion,'UTF8')),'hex'),true);
  WITH filtradas AS MATERIALIZED (
    SELECT e.id,e.razon_social,e.nombre_comercial,e.ruc,e.estado,e.moneda,e.zona_horaria,e.creado_en
    FROM public.empresa e WHERE (p_id IS NULL OR e.id=p_id) AND (p_estado IS NULL OR e.estado=p_estado)
      AND (p_buscar='' OR strpos(lower(e.razon_social),lower(p_buscar))>0
        OR strpos(lower(coalesce(e.nombre_comercial,'')),lower(p_buscar))>0 OR strpos(e.ruc,p_buscar)>0)
  ), pagina AS (
    SELECT * FROM filtradas ORDER BY razon_social,id LIMIT p_limite OFFSET ((p_pagina-1)*p_limite)
  )
  SELECT jsonb_build_object('total',(SELECT count(*) FROM filtradas),'empresas',coalesce((
    SELECT jsonb_agg(jsonb_build_object('id',id,'razonSocial',razon_social,'nombreComercial',nombre_comercial,
      'ruc',ruc,'estado',estado,'monedaBase',moneda,'zonaHoraria',zona_horaria,'fechaCreacion',creado_en)
      ORDER BY razon_social,id) FROM pagina),'[]'::jsonb)) INTO resultado;
  PERFORM set_config('app.catalogo_sesion_hash',coalesce(anterior,''),true);
  RETURN resultado;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.catalogo_sesion_hash',coalesce(anterior,''),true);
  RAISE;
END $$;
REVOKE ALL ON FUNCTION consultar_empresas_administrativas(text,uuid,text,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consultar_empresas_administrativas(text,uuid,text,text,integer,integer) TO aytana_app;
COMMIT;
