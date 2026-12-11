BEGIN;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.rol_global WHERE codigo='administrador_global_inicial' AND activo)<>1 THEN
    RAISE EXCEPTION 'Rol inicial autorizado no disponible';
  END IF;
END $$;
INSERT INTO permiso(id,codigo,ambito,recurso,accion,descripcion)
VALUES ('a1100000-0000-4000-8000-000000000003','empresas.crear','global','empresas','crear','Crear empresa y administrador inicial pendientes, sin invitacion automatica');
INSERT INTO rol_global_permiso(rol_global_id,permiso_id)
SELECT id,'a1100000-0000-4000-8000-000000000003'::uuid FROM rol_global WHERE codigo='administrador_global_inicial' AND activo;

CREATE FUNCTION crear_empresa_pendiente(p_sesion text,p_razon text,p_comercial text,p_ruc text,p_moneda text,p_zona text,p_nombre text,p_correo text,p_correlacion uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $$
DECLARE anterior text:=current_setting('app.empresa_id',true); actor uuid;
  empresa_id uuid:=gen_random_uuid(); cuenta_id uuid:=gen_random_uuid(); persona_id uuid:=gen_random_uuid();
  rol_id uuid:=gen_random_uuid(); membresia_id uuid:=gen_random_uuid(); creado timestamptz;
BEGIN
  IF p_sesion IS NULL OR p_sesion !~ '^[A-Za-z0-9_-]{43}$' THEN
    RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501';
  END IF;
  SELECT c.id INTO actor FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.cuenta_rol_global cr ON cr.cuenta_id=c.id JOIN public.rol_global r ON r.id=cr.rol_global_id
    JOIN public.rol_global_permiso rp ON rp.rol_global_id=r.id JOIN public.permiso p ON p.id=rp.permiso_id
    WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='global'
      AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
      AND r.activo AND p.ambito='global' AND p.codigo='empresas.crear'
    LIMIT 1 FOR SHARE OF s,c,cr,r,rp,p;
  IF actor IS NULL THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
  IF p_razon IS NULL OR length(btrim(p_razon)) NOT BETWEEN 1 AND 200
    OR (p_comercial IS NOT NULL AND length(btrim(p_comercial))>160)
    OR p_ruc IS NULL OR p_ruc !~ '^[0-9]{11}$' OR p_moneda IS NULL OR p_moneda !~ '^[A-Z]{3}$'
    OR p_zona IS NULL OR length(p_zona)>100 OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=p_zona)
    OR p_nombre IS NULL OR length(btrim(p_nombre)) NOT BETWEEN 1 AND 200
    OR p_correo IS NULL OR length(p_correo)>254 OR p_correo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR p_correlacion IS NULL
  THEN RAISE EXCEPTION 'Datos invalidos' USING ERRCODE='22023'; END IF;
  -- El conflicto no reutiliza ni modifica la identidad. La unicidad de la BD
  -- resuelve tambien carreras sin depender de una comprobacion previa.
  IF EXISTS(SELECT 1 FROM public.cuenta c WHERE c.correo_canonico=lower(btrim(p_correo))) THEN
    RETURN jsonb_build_object('error','IDENTIFICADORES_EXISTENTES');
  END IF;
  -- UUID generado dentro de la funcion; nunca una empresa seleccionada por cliente.
  PERFORM set_config('app.empresa_id',empresa_id::text,true);
  INSERT INTO public.empresa(id,razon_social,nombre_comercial,ruc,estado,moneda,zona_horaria)
    VALUES(empresa_id,btrim(p_razon),nullif(btrim(p_comercial),''),p_ruc,'pendiente',p_moneda,p_zona)
    RETURNING creado_en INTO creado;
  INSERT INTO public.cuenta(id,correo,correo_canonico,estado) VALUES(cuenta_id,lower(btrim(p_correo)),lower(btrim(p_correo)),'pendiente');
  INSERT INTO public.persona(id,empresa_id,nombre,estado) VALUES(persona_id,empresa_id,btrim(p_nombre),'inactiva');
  INSERT INTO public.rol_empresarial(id,empresa_id,codigo,nombre) VALUES(rol_id,empresa_id,'administrador_empresarial_inicial','Administrador empresarial inicial');
  INSERT INTO public.membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,administrador_inicial)
    VALUES(membresia_id,empresa_id,cuenta_id,persona_id,rol_id,'pendiente',true);
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,accion,resultado,correlacion_id,detalle)
    VALUES(gen_random_uuid(),empresa_id,actor,'empresa.crear','exito',p_correlacion,
      jsonb_build_object('cuentaId',cuenta_id,'personaId',persona_id,'membresiaId',membresia_id,'rolId',rol_id));
  -- Tras posibles esperas de unicidad/bloqueos no confirmar con sesion caducada.
  IF NOT EXISTS(SELECT 1 FROM public.sesion s WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.expira_en>clock_timestamp() AND s.revocada_en IS NULL) THEN
    RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501';
  END IF;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  RETURN jsonb_build_object('empresa',jsonb_build_object('id',empresa_id,'razonSocial',btrim(p_razon),'nombreComercial',nullif(btrim(p_comercial),''),
    'ruc',p_ruc,'estado','pendiente','monedaBase',p_moneda,'zonaHoraria',p_zona,'fechaCreacion',creado));
EXCEPTION WHEN unique_violation THEN
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  RETURN jsonb_build_object('error','IDENTIFICADORES_EXISTENTES');
WHEN OTHERS THEN
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
  RAISE;
END $$;
REVOKE ALL ON FUNCTION crear_empresa_pendiente(text,text,text,text,text,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crear_empresa_pendiente(text,text,text,text,text,text,text,text,uuid) TO aytana_app;
COMMIT;
