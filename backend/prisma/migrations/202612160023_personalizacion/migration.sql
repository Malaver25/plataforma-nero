BEGIN;
CREATE TABLE "preferencia_interfaz_empresa" (
  empresa_id uuid PRIMARY KEY REFERENCES public.empresa(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  mostrar_paneles boolean NOT NULL DEFAULT true,
  mostrar_indicadores boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1 CHECK (version>0),
  actualizado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "preferencia_interfaz_empresa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "preferencia_interfaz_empresa" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "preferencia_interfaz_empresa"
  USING (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid)
  WITH CHECK (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid);
REVOKE ALL ON public.preferencia_interfaz_empresa FROM PUBLIC,aytana_app;
GRANT SELECT ON public.preferencia_interfaz_empresa TO aytana_app;
CREATE TRIGGER revision BEFORE UPDATE ON public.preferencia_interfaz_empresa FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON public.preferencia_interfaz_empresa FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('empresa_id');

INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'personalizacion.'||accion,'empresarial','personalizacion',accion,descripcion
FROM (VALUES ('consultar','Consultar personalización de interfaz'),('editar','Editar personalización de interfaz')) AS p(accion,descripcion);

CREATE FUNCTION public.permisos_personalizacion_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo IN ('personalizacion.consultar','personalizacion.editar')
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_personalizacion_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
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
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_023 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_personalizacion_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_023 ON public.membresia;



CREATE FUNCTION public.guardar_personalizacion(p_sesion text,p_version integer,p_paneles boolean,p_indicadores boolean,p_correlacion uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid;
BEGIN
  SELECT c.id,m.id,m.empresa_id INTO actor,miembro,empresa_actual
  FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.membresia m ON m.id=s.membresia_id AND m.cuenta_id=c.id
    JOIN public.persona f ON f.empresa_id=m.empresa_id AND f.id=m.persona_id
    JOIN public.empresa e ON e.id=m.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
    JOIN public.rol_empresarial r ON r.empresa_id=m.empresa_id AND r.id=m.rol_empresarial_id
    JOIN public.rol_empresarial_permiso rc ON rc.empresa_id=m.empresa_id AND rc.rol_empresarial_id=r.id
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='personalizacion.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='personalizacion.editar'

  WHERE current_setting('app.ambito',true)='empresarial' AND s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='empresarial'
    AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
    AND m.administrador_inicial AND r.codigo='administrador_empresarial_inicial' AND m.estado='activa' AND f.estado='activa' AND f.archivado_en IS NULL AND r.activo
    AND m.empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid
    AND c.id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  FOR SHARE;
  IF NOT FOUND THEN RETURN 'denegado'; END IF;
  -- La versión cero representa la configuración inicial sin fila persistida.
  IF p_version=0 THEN
    INSERT INTO public.preferencia_interfaz_empresa(empresa_id,mostrar_paneles,mostrar_indicadores)
      VALUES(empresa_actual,p_paneles,p_indicadores) ON CONFLICT (empresa_id) DO NOTHING;
  ELSE
    UPDATE public.preferencia_interfaz_empresa SET mostrar_paneles=p_paneles,mostrar_indicadores=p_indicadores
      WHERE empresa_id=empresa_actual AND version=p_version;
  END IF;
  IF NOT FOUND THEN RETURN 'conflicto'; END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'personalizacion.editar','exito',p_correlacion,'preferencia_interfaz_empresa',empresa_actual,'{}');
  RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION public.guardar_personalizacion(text,integer,boolean,boolean,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.guardar_personalizacion(text,integer,boolean,boolean,uuid) TO aytana_app;
COMMIT;
