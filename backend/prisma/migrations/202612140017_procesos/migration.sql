BEGIN;
INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'procesos.'||accion,'empresarial','procesos',accion,descripcion
FROM (VALUES ('consultar','Consultar procesos propios'),('crear','Registrar procesos propios'),
             ('editar','Editar procesos propios'),('eliminar','Archivar procesos propios sin dependencias')) AS p(accion,descripcion);

CREATE UNIQUE INDEX proceso_nombre_activo ON public.proceso
  (empresa_id,lower(btrim(regexp_replace(nombre,'[[:space:]]+',' ','g'))))
  WHERE archivado_en IS NULL;

-- Reutiliza el disparador de activación de la 015. El relleno de procesos no restaura otros permisos revocados.
CREATE FUNCTION public.permisos_procesos_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo IN ('procesos.consultar','procesos.crear','procesos.editar','procesos.eliminar')
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_procesos_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
CREATE OR REPLACE FUNCTION public.activar_permisos_organizacion() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.estado='pendiente' THEN
    PERFORM public.permisos_organizacion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_sedes_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_procesos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_017 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_procesos_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_017 ON public.membresia;

-- Las claves compuestas verifican la empresa. Las referencias nuevas también
-- deben esperar la resolución de cualquier archivado del proceso.
CREATE FUNCTION public.comprobar_proceso_activo() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE destino uuid;
BEGIN
  IF TG_TABLE_NAME='proceso' THEN destino:=NEW.padre_id;
  ELSE destino:=NEW.proceso_id; END IF;
  IF destino IS NULL THEN RETURN NEW; END IF;
  PERFORM 1 FROM public.proceso WHERE empresa_id=NEW.empresa_id AND id=destino
    AND archivado_en IS NULL FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Proceso no disponible' USING ERRCODE='23503'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.comprobar_proceso_activo() FROM PUBLIC,aytana_app;
CREATE TRIGGER vinculo_proceso_activo BEFORE INSERT OR UPDATE OF proceso_id ON puesto_proceso FOR EACH ROW EXECUTE FUNCTION public.comprobar_proceso_activo();
CREATE TRIGGER vinculo_padre_activo BEFORE INSERT OR UPDATE OF padre_id ON proceso FOR EACH ROW EXECUTE FUNCTION public.comprobar_proceso_activo();

CREATE FUNCTION public.operar_proceso(p_sesion text,p_accion text,p_id uuid,p_version integer,
  p_nombre text,p_sede uuid,p_tipo text,p_descripcion text,p_correlacion uuid)
RETURNS TABLE(resultado text,proceso_id uuid) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid; destino uuid; restriccion text; anterior public.proceso;
BEGIN
  resultado:='denegado';
  IF p_accion IS NULL OR p_accion NOT IN ('crear','editar','eliminar')
    OR p_sesion IS NULL OR p_sesion !~ '^[A-Za-z0-9_-]{43}$'
    OR current_setting('app.ambito',true) IS DISTINCT FROM 'empresarial' THEN RETURN NEXT; RETURN; END IF;
  SELECT c.id,m.id,m.empresa_id INTO actor,miembro,empresa_actual
  FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.membresia m ON m.id=s.membresia_id AND m.cuenta_id=c.id
    JOIN public.persona f ON f.empresa_id=m.empresa_id AND f.id=m.persona_id
    JOIN public.empresa e ON e.id=m.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
    JOIN public.rol_empresarial r ON r.empresa_id=m.empresa_id AND r.id=m.rol_empresarial_id
    JOIN public.rol_empresarial_permiso rc ON rc.empresa_id=m.empresa_id AND rc.rol_empresarial_id=r.id
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='procesos.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='procesos.'||p_accion
    JOIN public.rol_empresarial_permiso rs ON rs.empresa_id=m.empresa_id AND rs.rol_empresarial_id=r.id
    JOIN public.permiso ps ON ps.id=rs.permiso_id AND ps.ambito='empresarial' AND ps.codigo='sedes.consultar'
  WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='empresarial'
    AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
    AND m.estado='activa' AND f.estado='activa' AND f.archivado_en IS NULL AND r.activo
    AND m.empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid
    AND c.id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  FOR SHARE;
  IF NOT FOUND THEN RETURN NEXT; RETURN; END IF;
  resultado:='invalido';
  IF p_accion<>'eliminar' THEN
    IF p_nombre IS NULL OR length(btrim(p_nombre)) NOT BETWEEN 1 AND 120 OR p_nombre ~ '[[:cntrl:]]'
      OR p_tipo IS NULL OR p_tipo NOT IN ('estrategico','operativo','apoyo') OR length(p_descripcion)>2000
    THEN RETURN NEXT; RETURN; END IF;
    PERFORM 1 FROM public.sede WHERE id=p_sede AND empresa_id=empresa_actual AND archivado_en IS NULL FOR KEY SHARE;
    IF NOT FOUND THEN resultado:='sede'; RETURN NEXT; RETURN; END IF;
  END IF;
  IF p_accion='crear' THEN
    IF p_id IS NOT NULL OR p_version IS NOT NULL THEN RETURN NEXT; RETURN; END IF;
    destino:=gen_random_uuid();
    INSERT INTO public.proceso(id,empresa_id,nombre,sede_id,tipo,descripcion)
      VALUES(destino,empresa_actual,p_nombre,p_sede,p_tipo,p_descripcion);
  ELSE
    destino:=p_id;
    SELECT x.* INTO anterior FROM public.proceso x WHERE x.id=destino AND x.empresa_id=empresa_actual
      AND x.archivado_en IS NULL FOR UPDATE;
    IF NOT FOUND THEN resultado:='ausente'; RETURN NEXT; RETURN; END IF;
    IF anterior.version IS DISTINCT FROM p_version THEN resultado:='conflicto'; RETURN NEXT; RETURN; END IF;
    IF p_accion='eliminar' OR p_sede<>anterior.sede_id THEN
      IF EXISTS(SELECT 1 FROM public.puesto_proceso x WHERE x.empresa_id=empresa_actual AND x.proceso_id=destino)
        OR EXISTS(SELECT 1 FROM public.proceso x WHERE x.empresa_id=empresa_actual AND x.padre_id=destino AND x.archivado_en IS NULL)
        OR (p_accion='editar' AND anterior.padre_id IS NOT NULL)
      THEN resultado:='dependencias'; RETURN NEXT; RETURN; END IF;
    END IF;
    IF p_accion='eliminar' THEN
      UPDATE public.proceso SET archivado_en=clock_timestamp() WHERE id=destino AND empresa_id=empresa_actual;
    ELSE
      UPDATE public.proceso SET nombre=p_nombre,sede_id=p_sede,tipo=p_tipo,descripcion=p_descripcion
        WHERE id=destino AND empresa_id=empresa_actual;
    END IF;
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'procesos.'||p_accion,'exito',p_correlacion,'proceso',destino,'{}');
  resultado:='ok'; proceso_id:=destino; RETURN NEXT;
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS restriccion=CONSTRAINT_NAME;
  IF restriccion<>'proceso_nombre_activo' THEN RAISE; END IF;
  resultado:='duplicado'; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.operar_proceso(text,text,uuid,integer,text,uuid,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operar_proceso(text,text,uuid,integer,text,uuid,text,text,uuid) TO aytana_app;
COMMIT;
