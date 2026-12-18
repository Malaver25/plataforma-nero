BEGIN;
CREATE TABLE "activo" (
  id uuid NOT NULL,
  creado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version integer NOT NULL DEFAULT 1,
  empresa_id uuid NOT NULL,
  sede_id uuid,
  puesto_propietario_id uuid,
  responsable_id uuid,
  nombre text NOT NULL,
  codigo text,
  tipo text,
  clasificacion text,
  configuracion_activo text,
  estado text NOT NULL,
  descripcion text,
  archivado_en timestamptz(3),
  CONSTRAINT "activo_pkey" PRIMARY KEY (id),
  CONSTRAINT "activo_version" CHECK (version>0),
  CONSTRAINT "activo_nombre" CHECK (length(btrim(nombre)) BETWEEN 1 AND 160 AND nombre !~ '[[:cntrl:]]'),
  CONSTRAINT "activo_estado" CHECK (estado IN ('Activo','Inactivo')),
  CONSTRAINT "activo_codigo" CHECK (codigo IS NULL OR (length(btrim(codigo)) BETWEEN 1 AND 5000 AND codigo !~ '[[:cntrl:]]')),
  CONSTRAINT "activo_tipo" CHECK (tipo IN ('Información','Tecnología','Instalación','Otro')),
  CONSTRAINT "activo_clasificacion" CHECK (clasificacion IN ('Pública','Interna','Confidencial')),
  CONSTRAINT "activo_configuracion" CHECK (length(configuracion_activo)<=5000),
  CONSTRAINT "activo_descripcion" CHECK (length(descripcion)<=5000),
  CONSTRAINT "activo_empresa_id_id_key" UNIQUE (empresa_id,id),
  CONSTRAINT "activo_empresa_id_fkey" FOREIGN KEY (empresa_id) REFERENCES empresa(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "activo_empresa_id_sede_id_fkey" FOREIGN KEY (empresa_id,sede_id) REFERENCES sede(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "activo_empresa_id_puesto_propietario_id_fkey" FOREIGN KEY (empresa_id,puesto_propietario_id) REFERENCES puesto(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "activo_empresa_id_responsable_id_fkey" FOREIGN KEY (empresa_id,responsable_id) REFERENCES persona(empresa_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "activo_empresa_id_sede_id_idx" ON activo (empresa_id,sede_id);
CREATE INDEX "activo_empresa_id_puesto_propietario_id_idx" ON activo (empresa_id,puesto_propietario_id);
CREATE INDEX "activo_empresa_id_responsable_id_idx" ON activo (empresa_id,responsable_id);
ALTER TABLE "activo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activo" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "activo"
  USING (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid)
  WITH CHECK (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid);
REVOKE ALL ON activo FROM PUBLIC,aytana_app;
GRANT SELECT ON activo TO aytana_app;
CREATE TRIGGER revision BEFORE UPDATE ON "activo" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "activo" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');

INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'activos.'||accion,'empresarial','activos',accion,descripcion
FROM (VALUES ('consultar','Consultar activos propios'),('crear','Registrar activos propios'),
             ('editar','Editar activos propios'),('eliminar','Archivar activos propios sin dependencias')) AS p(accion,descripcion);

-- El campo demo admite hasta 5000 caracteres. Indexar una huella de longitud fija
-- evita superar el tamaño máximo de una entrada B-tree con códigos largos.
CREATE FUNCTION public.huella_codigo_activo(valor text) RETURNS bytea
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
  SELECT sha256(convert_to(lower(btrim(regexp_replace(valor,'[[:space:]]+',' ','g'))),'UTF8'));
$$;
REVOKE ALL ON FUNCTION public.huella_codigo_activo(text) FROM PUBLIC,aytana_app;
CREATE UNIQUE INDEX activo_codigo_vigente ON public.activo (empresa_id,public.huella_codigo_activo(codigo))
  WHERE archivado_en IS NULL AND codigo IS NOT NULL;

-- Reutiliza el disparador de activación de la 015. El relleno de activos no restaura otros permisos revocados.
CREATE FUNCTION public.permisos_activos_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo IN ('activos.consultar','activos.crear','activos.editar','activos.eliminar')
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_activos_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
CREATE OR REPLACE FUNCTION public.activar_permisos_organizacion() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.estado='pendiente' THEN
    PERFORM public.permisos_organizacion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_sedes_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_procesos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_departamentos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_activos_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_019 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_activos_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_019 ON public.membresia;

-- Bloquear el archivado si todavía hay activos vinculados, incluso inactivos.
CREATE FUNCTION public.proteger_activos() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF NEW.archivado_en IS NOT NULL AND OLD.archivado_en IS NULL AND EXISTS (
    SELECT 1 FROM public.activo a WHERE a.empresa_id=NEW.empresa_id AND a.archivado_en IS NULL
      AND ((TG_TABLE_NAME='sede' AND a.sede_id=NEW.id) OR (TG_TABLE_NAME='puesto' AND a.puesto_propietario_id=NEW.id))
  ) THEN RAISE EXCEPTION 'Activos vinculados' USING ERRCODE='PA001'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_activos() FROM PUBLIC,aytana_app;
CREATE TRIGGER protege_activos BEFORE UPDATE OF archivado_en ON sede FOR EACH ROW EXECUTE FUNCTION public.proteger_activos();
CREATE TRIGGER protege_activos BEFORE UPDATE OF archivado_en ON puesto FOR EACH ROW EXECUTE FUNCTION public.proteger_activos();

-- Compartir el bloqueo de las referencias hasta confirmar el registro para evitar carreras con el archivado.
CREATE FUNCTION public.validar_activo() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF NEW.archivado_en IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.sede_id IS NOT NULL THEN
    PERFORM 1 FROM public.sede WHERE empresa_id=NEW.empresa_id AND id=NEW.sede_id AND archivado_en IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sede no disponible' USING ERRCODE='PA002'; END IF;
  END IF;
  IF NEW.puesto_propietario_id IS NOT NULL THEN
    PERFORM 1 FROM public.puesto WHERE empresa_id=NEW.empresa_id AND id=NEW.puesto_propietario_id AND archivado_en IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Puesto no disponible' USING ERRCODE='PA003'; END IF;
  END IF;
  IF NEW.responsable_id IS NOT NULL THEN
    PERFORM 1 FROM public.persona f JOIN public.membresia m ON m.empresa_id=f.empresa_id AND m.persona_id=f.id
      JOIN public.cuenta c ON c.id=m.cuenta_id
      WHERE f.empresa_id=NEW.empresa_id AND f.id=NEW.responsable_id AND f.estado='activa'
        AND f.archivado_en IS NULL AND m.estado='activa' AND c.estado='activa' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Responsable no disponible' USING ERRCODE='PA004'; END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validar_activo() FROM PUBLIC,aytana_app;
CREATE TRIGGER vinculos_activo BEFORE INSERT OR UPDATE ON activo FOR EACH ROW EXECUTE FUNCTION public.validar_activo();

CREATE FUNCTION public.operar_activo(p_sesion text,p_accion text,p_id uuid,p_version integer,
  p_nombre text,p_sede uuid,p_puesto uuid,p_responsable uuid,p_codigo text,p_tipo text,p_clasificacion text,p_configuracion text,p_estado text,p_descripcion text,p_correlacion uuid)
RETURNS TABLE(resultado text,activo_id uuid) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid; destino uuid; restriccion text; anterior public.activo;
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
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='activos.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='activos.'||p_accion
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
  IF p_accion='crear' THEN
    IF p_id IS NOT NULL OR p_version IS NOT NULL THEN RETURN NEXT; RETURN; END IF;
    destino:=gen_random_uuid();
    INSERT INTO public.activo(id,empresa_id,nombre,sede_id,puesto_propietario_id,responsable_id,codigo,tipo,clasificacion,configuracion_activo,estado,descripcion)
      VALUES(destino,empresa_actual,p_nombre,p_sede,p_puesto,p_responsable,p_codigo,p_tipo,p_clasificacion,p_configuracion,p_estado,p_descripcion);
  ELSE
    destino:=p_id;
    SELECT x.* INTO anterior FROM public.activo x WHERE x.id=destino AND x.empresa_id=empresa_actual
      AND x.archivado_en IS NULL FOR UPDATE;
    IF NOT FOUND THEN resultado:='ausente'; RETURN NEXT; RETURN; END IF;
    IF anterior.version IS DISTINCT FROM p_version THEN resultado:='conflicto'; RETURN NEXT; RETURN; END IF;
    IF p_accion='eliminar' THEN
      UPDATE public.activo SET archivado_en=clock_timestamp() WHERE id=destino AND empresa_id=empresa_actual;
    ELSE
      UPDATE public.activo SET nombre=p_nombre,sede_id=p_sede,puesto_propietario_id=p_puesto,responsable_id=p_responsable,
        codigo=p_codigo,tipo=p_tipo,clasificacion=p_clasificacion,configuracion_activo=p_configuracion,
        estado=p_estado,descripcion=p_descripcion WHERE id=destino AND empresa_id=empresa_actual;
    END IF;
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'activos.'||p_accion,'exito',p_correlacion,'activo',destino,'{}');
  resultado:='ok'; activo_id:=destino; RETURN NEXT;
EXCEPTION
  WHEN SQLSTATE 'PA002' THEN resultado:='sede'; RETURN NEXT;
  WHEN SQLSTATE 'PA003' THEN resultado:='puesto'; RETURN NEXT;
  WHEN SQLSTATE 'PA004' THEN resultado:='responsable'; RETURN NEXT;
  WHEN check_violation OR not_null_violation THEN resultado:='invalido'; RETURN NEXT;
  WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS restriccion=CONSTRAINT_NAME;
  IF restriccion<>'activo_codigo_vigente' THEN RAISE; END IF;
  resultado:='duplicado'; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.operar_activo(text,text,uuid,integer,text,uuid,uuid,uuid,text,text,text,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operar_activo(text,text,uuid,integer,text,uuid,uuid,uuid,text,text,text,text,text,text,uuid) TO aytana_app;
COMMIT;
