BEGIN;
CREATE UNIQUE INDEX "norma_nombre_vigente" ON public.norma_objetivo
  (empresa_id,tipo,lower(btrim(regexp_replace(nombre,'[[:space:]]+',' ','g'))))
  WHERE archivado_en IS NULL;

INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'normas.'||accion,'empresarial','normas',accion,descripcion
FROM (VALUES ('archivar','Archivar normas y objetivos'),('restaurar','Restaurar normas y objetivos'),
             ('exportar','Exportar normas y objetivos a CSV')) AS p(accion,descripcion);

CREATE FUNCTION public.permisos_normas_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo IN ('normas.consultar','normas.crear','normas.editar','normas.archivar','normas.restaurar','normas.exportar')
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_normas_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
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
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_022 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_normas_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_022 ON public.membresia;


-- Solo las funciones propietarias comparten la comprobación de sesión y permisos.
CREATE FUNCTION public.identidad_norma(p_sesion text,p_accion text)
RETURNS TABLE(actor uuid,miembro uuid,empresa_actual uuid)
LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  SELECT c.id,m.id,m.empresa_id
  FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.membresia m ON m.id=s.membresia_id AND m.cuenta_id=c.id
    JOIN public.persona f ON f.empresa_id=m.empresa_id AND f.id=m.persona_id
    JOIN public.empresa e ON e.id=m.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
    JOIN public.rol_empresarial r ON r.empresa_id=m.empresa_id AND r.id=m.rol_empresarial_id
    JOIN public.rol_empresarial_permiso rc ON rc.empresa_id=m.empresa_id AND rc.rol_empresarial_id=r.id
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='normas.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='normas.'||p_accion

  WHERE current_setting('app.ambito',true)='empresarial' AND s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='empresarial'
    AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
    AND m.estado='activa' AND f.estado='activa' AND f.archivado_en IS NULL AND r.activo
    AND m.empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid
    AND c.id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  FOR SHARE;
$$;
REVOKE ALL ON FUNCTION public.identidad_norma(text,text) FROM PUBLIC,aytana_app;

CREATE FUNCTION public.historial_norma(p_sesion text,p_id uuid)
RETURNS TABLE(accion text,fecha timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
  SELECT e.accion,e.ocurrido_en FROM public.identidad_norma(p_sesion,'consultar') i
  JOIN public.evento_auditoria e ON e.empresa_id=i.empresa_actual
  WHERE e.tipo_recurso='norma_objetivo' AND e.recurso_id=p_id AND e.resultado='exito'
    AND e.accion IN ('normas.crear','normas.editar','normas.archivar','normas.restaurar')
  ORDER BY e.ocurrido_en DESC,e.id;
$$;
REVOKE ALL ON FUNCTION public.historial_norma(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.historial_norma(text,uuid) TO aytana_app;

CREATE OR REPLACE FUNCTION public.operar_norma(p_sesion text,p_accion text,p_id uuid,p_version integer,
  p_nombre text,p_tipo text,p_estado text,p_descripcion text,p_correlacion uuid)
RETURNS TABLE(resultado text,norma_id uuid) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE restriccion text; actor uuid; miembro uuid; empresa_actual uuid; destino uuid; previo public.norma_objetivo;
BEGIN
  resultado:='denegado';
  IF p_accion IS NULL OR p_accion NOT IN ('crear','editar','archivar','restaurar')
    OR p_sesion IS NULL OR p_sesion !~ '^[A-Za-z0-9_-]{43}$'
    OR current_setting('app.ambito',true) IS DISTINCT FROM 'empresarial' THEN RETURN NEXT; RETURN; END IF;
  SELECT * INTO actor,miembro,empresa_actual FROM public.identidad_norma(p_sesion,p_accion);
  IF NOT FOUND THEN RETURN NEXT; RETURN; END IF;
  resultado:='invalido';
  IF p_accion='crear' THEN
    IF p_id IS NOT NULL OR p_version IS NOT NULL THEN RETURN NEXT; RETURN; END IF;
    destino:=gen_random_uuid();
    INSERT INTO public.norma_objetivo(id,empresa_id,nombre,tipo,estado,descripcion)
      VALUES(destino,empresa_actual,p_nombre,p_tipo,p_estado,p_descripcion);
  ELSE
    destino:=p_id;
    SELECT x.* INTO previo FROM public.norma_objetivo x
      WHERE x.empresa_id=empresa_actual AND x.id=destino FOR UPDATE;
    IF NOT FOUND THEN resultado:='ausente'; RETURN NEXT; RETURN; END IF;
    IF previo.version IS DISTINCT FROM p_version THEN resultado:='conflicto'; RETURN NEXT; RETURN; END IF;
    IF p_accion='editar' THEN
      UPDATE public.norma_objetivo SET nombre=p_nombre,tipo=p_tipo,estado=p_estado,descripcion=p_descripcion
        WHERE empresa_id=empresa_actual AND id=destino;
    ELSE
      IF (previo.archivado_en IS NULL) IS DISTINCT FROM (p_accion='archivar') THEN
        resultado:='conflicto'; RETURN NEXT; RETURN;
      END IF;
      UPDATE public.norma_objetivo SET archivado_en=CASE WHEN p_accion='archivar' THEN clock_timestamp() END
        WHERE empresa_id=empresa_actual AND id=destino;
    END IF;
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'normas.'||p_accion,'exito',p_correlacion,'norma_objetivo',destino,'{}');
  resultado:='ok'; norma_id:=destino; RETURN NEXT;
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS restriccion=CONSTRAINT_NAME;
  IF restriccion <> 'norma_nombre_vigente' THEN RAISE; END IF;
  resultado:='duplicado'; RETURN NEXT;
WHEN check_violation OR not_null_violation THEN resultado:='invalido'; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.operar_norma(text,text,uuid,integer,text,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operar_norma(text,text,uuid,integer,text,text,text,text,uuid) TO aytana_app;
COMMIT;
