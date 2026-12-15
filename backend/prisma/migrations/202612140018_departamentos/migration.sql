BEGIN;
CREATE TABLE "departamento" (
  id uuid NOT NULL,
  creado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version integer NOT NULL DEFAULT 1,
  empresa_id uuid NOT NULL,
  sede_id uuid NOT NULL,
  proceso_id uuid,
  responsable_id uuid,
  padre_id uuid,
  nombre text NOT NULL,
  estado text NOT NULL,
  descripcion text,
  archivado_en timestamptz(3),
  CONSTRAINT "departamento_pkey" PRIMARY KEY (id),
  CONSTRAINT "departamento_version" CHECK (version>0),
  CONSTRAINT "departamento_nombre" CHECK (length(btrim(nombre)) BETWEEN 1 AND 120 AND nombre !~ '[[:cntrl:]]'),
  CONSTRAINT "departamento_estado" CHECK (estado IN ('Activo','Inactivo')),
  CONSTRAINT "departamento_descripcion" CHECK (length(descripcion)<=2000),
  CONSTRAINT "departamento_no_autorreferencia" CHECK (padre_id<>id),
  CONSTRAINT "departamento_empresa_id_id_key" UNIQUE (empresa_id,id),
  CONSTRAINT "departamento_empresa_id_fkey" FOREIGN KEY (empresa_id) REFERENCES empresa(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "departamento_empresa_id_sede_id_fkey" FOREIGN KEY (empresa_id,sede_id) REFERENCES sede(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "departamento_empresa_id_proceso_id_fkey" FOREIGN KEY (empresa_id,proceso_id) REFERENCES proceso(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "departamento_empresa_id_responsable_id_fkey" FOREIGN KEY (empresa_id,responsable_id) REFERENCES persona(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "departamento_empresa_id_padre_id_fkey" FOREIGN KEY (empresa_id,padre_id) REFERENCES departamento(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "departamento_empresa_id_sede_id_idx" ON departamento (empresa_id,sede_id);
CREATE INDEX "departamento_empresa_id_proceso_id_idx" ON departamento (empresa_id,proceso_id);
CREATE INDEX "departamento_empresa_id_responsable_id_idx" ON departamento (empresa_id,responsable_id);
CREATE INDEX "departamento_empresa_id_padre_id_idx" ON departamento (empresa_id,padre_id);
ALTER TABLE "departamento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "departamento" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "departamento"
  USING (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid)
  WITH CHECK (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid);
REVOKE ALL ON departamento FROM PUBLIC,aytana_app;
GRANT SELECT ON departamento TO aytana_app;
CREATE TRIGGER revision BEFORE UPDATE ON "departamento" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "departamento" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');

INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'departamentos.'||accion,'empresarial','departamentos',accion,descripcion
FROM (VALUES ('consultar','Consultar departamentos propios'),('crear','Registrar departamentos propios'),
             ('editar','Editar departamentos propios'),('eliminar','Archivar departamentos propios sin dependencias')) AS p(accion,descripcion);

CREATE UNIQUE INDEX departamento_nombre_activo ON public.departamento
  (empresa_id,sede_id,lower(btrim(regexp_replace(nombre,'[[:space:]]+',' ','g'))))
  WHERE archivado_en IS NULL;

-- Reutiliza el disparador de activación de la 015. El relleno de departamentos no restaura otros permisos revocados.
CREATE FUNCTION public.permisos_departamentos_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo IN ('departamentos.consultar','departamentos.crear','departamentos.editar','departamentos.eliminar')
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_departamentos_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
CREATE OR REPLACE FUNCTION public.activar_permisos_organizacion() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.estado='pendiente' THEN
    PERFORM public.permisos_organizacion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_sedes_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_procesos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_departamentos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_018 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_departamentos_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_018 ON public.membresia;

-- Los cambios de sede y archivados desde 016/017 también deben respetar los vínculos nuevos.
CREATE FUNCTION public.proteger_departamentos() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME='sede' THEN
    IF NEW.archivado_en IS NULL OR NOT EXISTS (SELECT 1 FROM public.departamento d
        WHERE d.empresa_id=NEW.empresa_id AND d.sede_id=NEW.id AND d.archivado_en IS NULL) THEN RETURN NEW; END IF;
  ELSE
    IF (NEW.archivado_en IS NULL AND NEW.sede_id=OLD.sede_id) OR NOT EXISTS (SELECT 1 FROM public.departamento d
        WHERE d.empresa_id=NEW.empresa_id AND d.proceso_id=NEW.id AND d.archivado_en IS NULL) THEN RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'Departamentos vinculados' USING ERRCODE='PD001';
END $$;
REVOKE ALL ON FUNCTION public.proteger_departamentos() FROM PUBLIC,aytana_app;
CREATE TRIGGER protege_sede BEFORE UPDATE OF archivado_en ON sede FOR EACH ROW EXECUTE FUNCTION public.proteger_departamentos();
CREATE TRIGGER protege_proceso BEFORE UPDATE OF archivado_en,sede_id ON proceso FOR EACH ROW EXECUTE FUNCTION public.proteger_departamentos();

CREATE FUNCTION public.validar_departamento() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  -- Serializar modificaciones del árbol por empresa, incluida la validación de sus ancestros.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.empresa_id::text,18));
  IF TG_OP='UPDATE' AND (NEW.archivado_en IS NOT NULL OR NEW.sede_id<>OLD.sede_id)
      AND EXISTS (SELECT 1 FROM public.departamento d WHERE d.empresa_id=NEW.empresa_id
        AND d.padre_id=NEW.id AND d.archivado_en IS NULL) THEN
    RAISE EXCEPTION 'Tiene subdepartamentos' USING ERRCODE='PD001';
  END IF;
  IF NEW.archivado_en IS NOT NULL THEN RETURN NEW; END IF;
  PERFORM 1 FROM public.sede WHERE empresa_id=NEW.empresa_id AND id=NEW.sede_id AND archivado_en IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sede no disponible' USING ERRCODE='PD002'; END IF;
  IF NEW.proceso_id IS NOT NULL THEN
    PERFORM 1 FROM public.proceso WHERE empresa_id=NEW.empresa_id AND id=NEW.proceso_id
      AND sede_id=NEW.sede_id AND archivado_en IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Proceso no disponible' USING ERRCODE='PD003'; END IF;
  END IF;
  IF NEW.responsable_id IS NOT NULL THEN
    PERFORM 1 FROM public.persona f JOIN public.membresia m ON m.empresa_id=f.empresa_id AND m.persona_id=f.id
      JOIN public.cuenta c ON c.id=m.cuenta_id
      WHERE f.empresa_id=NEW.empresa_id AND f.id=NEW.responsable_id AND f.estado='activa'
        AND f.archivado_en IS NULL AND m.estado='activa' AND c.estado='activa' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Responsable no disponible' USING ERRCODE='PD004'; END IF;
  END IF;
  IF NEW.padre_id IS NOT NULL THEN
    PERFORM 1 FROM public.departamento WHERE empresa_id=NEW.empresa_id AND sede_id=NEW.sede_id
      AND id=NEW.padre_id AND archivado_en IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Superior no disponible' USING ERRCODE='PD005'; END IF;
    IF EXISTS (
      WITH RECURSIVE rama(id,padre_id) AS (
        SELECT id,padre_id FROM public.departamento WHERE empresa_id=NEW.empresa_id AND id=NEW.padre_id
        UNION
        SELECT d.id,d.padre_id FROM public.departamento d JOIN rama r ON r.padre_id=d.id WHERE d.empresa_id=NEW.empresa_id
      ) SELECT 1 FROM rama WHERE id=NEW.id
    ) THEN RAISE EXCEPTION 'Referencia circular' USING ERRCODE='PD006'; END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validar_departamento() FROM PUBLIC,aytana_app;
CREATE TRIGGER vinculos_departamento BEFORE INSERT OR UPDATE ON departamento FOR EACH ROW EXECUTE FUNCTION public.validar_departamento();

CREATE FUNCTION public.operar_departamento(p_sesion text,p_accion text,p_id uuid,p_version integer,
  p_nombre text,p_sede uuid,p_proceso uuid,p_responsable uuid,p_padre uuid,p_estado text,p_descripcion text,p_correlacion uuid)
RETURNS TABLE(resultado text,departamento_id uuid) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid; destino uuid; restriccion text; anterior public.departamento;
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
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='departamentos.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='departamentos.'||p_accion
    JOIN public.rol_empresarial_permiso rs ON rs.empresa_id=m.empresa_id AND rs.rol_empresarial_id=r.id
    JOIN public.permiso ps ON ps.id=rs.permiso_id AND ps.ambito='empresarial' AND ps.codigo='sedes.consultar'
    JOIN public.rol_empresarial_permiso rx ON rx.empresa_id=m.empresa_id AND rx.rol_empresarial_id=r.id
    JOIN public.permiso px ON px.id=rx.permiso_id AND px.ambito='empresarial' AND px.codigo='procesos.consultar'
  WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='empresarial'
    AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
    AND m.estado='activa' AND f.estado='activa' AND f.archivado_en IS NULL AND r.activo
    AND m.empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid
    AND c.id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  FOR SHARE;
  IF NOT FOUND THEN RETURN NEXT; RETURN; END IF;
  resultado:='invalido';
  PERFORM pg_advisory_xact_lock(hashtextextended(empresa_actual::text,18));
  IF p_accion='crear' THEN
    IF p_id IS NOT NULL OR p_version IS NOT NULL THEN RETURN NEXT; RETURN; END IF;
    destino:=gen_random_uuid();
    INSERT INTO public.departamento(id,empresa_id,nombre,sede_id,proceso_id,responsable_id,padre_id,estado,descripcion)
      VALUES(destino,empresa_actual,p_nombre,p_sede,p_proceso,p_responsable,p_padre,p_estado,p_descripcion);
  ELSE
    destino:=p_id;
    SELECT x.* INTO anterior FROM public.departamento x WHERE x.id=destino AND x.empresa_id=empresa_actual
      AND x.archivado_en IS NULL FOR UPDATE;
    IF NOT FOUND THEN resultado:='ausente'; RETURN NEXT; RETURN; END IF;
    IF anterior.version IS DISTINCT FROM p_version THEN resultado:='conflicto'; RETURN NEXT; RETURN; END IF;
    IF p_accion='eliminar' THEN
      UPDATE public.departamento SET archivado_en=clock_timestamp() WHERE id=destino AND empresa_id=empresa_actual;
    ELSE
      UPDATE public.departamento SET nombre=p_nombre,sede_id=p_sede,proceso_id=p_proceso,responsable_id=p_responsable,
        padre_id=p_padre,estado=p_estado,descripcion=p_descripcion WHERE id=destino AND empresa_id=empresa_actual;
    END IF;
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'departamentos.'||p_accion,'exito',p_correlacion,'departamento',destino,'{}');
  resultado:='ok'; departamento_id:=destino; RETURN NEXT;
EXCEPTION
  WHEN SQLSTATE 'PD001' THEN resultado:='dependencias'; RETURN NEXT;
  WHEN SQLSTATE 'PD002' THEN resultado:='sede'; RETURN NEXT;
  WHEN SQLSTATE 'PD003' THEN resultado:='proceso'; RETURN NEXT;
  WHEN SQLSTATE 'PD004' THEN resultado:='responsable'; RETURN NEXT;
  WHEN SQLSTATE 'PD005' THEN resultado:='padre'; RETURN NEXT;
  WHEN SQLSTATE 'PD006' THEN resultado:='ciclo'; RETURN NEXT;
  WHEN check_violation OR not_null_violation THEN resultado:='invalido'; RETURN NEXT;
  WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS restriccion=CONSTRAINT_NAME;
  IF restriccion<>'departamento_nombre_activo' THEN RAISE; END IF;
  resultado:='duplicado'; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.operar_departamento(text,text,uuid,integer,text,uuid,uuid,uuid,uuid,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operar_departamento(text,text,uuid,integer,text,uuid,uuid,uuid,uuid,text,text,uuid) TO aytana_app;
COMMIT;
