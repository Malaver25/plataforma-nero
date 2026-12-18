BEGIN;
INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
VALUES(gen_random_uuid(),'organizacion.configurar','empresarial','organizacion','configurar','Configurar contacto, nombre comercial y actividad empresarial');

CREATE FUNCTION public.permisos_configuracion_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo='organizacion.configurar'
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_configuracion_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
CREATE OR REPLACE FUNCTION public.activar_permisos_organizacion() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.estado='pendiente' THEN
    PERFORM public.permisos_organizacion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_sedes_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_procesos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_departamentos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_activos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_normas_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_personalizacion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_configuracion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_024 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_configuracion_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_024 ON public.membresia;

CREATE FUNCTION public.configurar_organizacion(p_sesion text,p_version integer,p_nombre text,p_correo text,p_telefono text,p_actividad text,p_correlacion uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid;
BEGIN
  IF p_sesion IS NULL OR p_sesion !~ '^[A-Za-z0-9_-]{43}$' OR
     current_setting('app.ambito',true) IS DISTINCT FROM 'empresarial' THEN RETURN 'denegado'; END IF;
  SELECT c.id,m.id,m.empresa_id INTO actor,miembro,empresa_actual
  FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.membresia m ON m.id=s.membresia_id AND m.cuenta_id=c.id
    JOIN public.persona f ON f.empresa_id=m.empresa_id AND f.id=m.persona_id
    JOIN public.rol_empresarial r ON r.empresa_id=m.empresa_id AND r.id=m.rol_empresarial_id
    JOIN public.rol_empresarial_permiso rc ON rc.empresa_id=m.empresa_id AND rc.rol_empresarial_id=r.id
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='organizacion.consultar'
    JOIN public.rol_empresarial_permiso re ON re.empresa_id=m.empresa_id AND re.rol_empresarial_id=r.id
    JOIN public.permiso pe ON pe.id=re.permiso_id AND pe.ambito='empresarial' AND pe.codigo='organizacion.configurar'
  WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='empresarial'
    AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
    AND m.administrador_inicial AND r.codigo='administrador_empresarial_inicial'
    AND m.estado='activa' AND f.estado='activa' AND f.archivado_en IS NULL AND r.activo
    AND m.empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid
    AND c.id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  FOR SHARE;
  IF NOT FOUND THEN RETURN 'denegado'; END IF;
  IF length(p_nombre)>160 OR length(p_correo)>254 OR p_correo !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     OR length(p_telefono)>32 OR p_telefono !~ '^[+0-9() .-]*[0-9][0-9() .-]*$'
     OR p_actividad ~ '[[:cntrl:]]' OR p_nombre ~ '[[:cntrl:]]' THEN RETURN 'invalido'; END IF;
  UPDATE public.empresa SET nombre_comercial=p_nombre,correo_contacto=p_correo,telefono=p_telefono,actividad=p_actividad
    WHERE id=empresa_actual AND estado='activa' AND archivado_en IS NULL AND version=p_version;
  IF NOT FOUND THEN RETURN 'conflicto'; END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'organizacion.configurar','exito',p_correlacion,'{}');
  RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION public.configurar_organizacion(text,integer,text,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.configurar_organizacion(text,integer,text,text,text,text,uuid) TO aytana_app;
COMMIT;
