BEGIN;
INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'sedes.'||accion,'empresarial','sedes',accion,descripcion
FROM (VALUES ('consultar','Consultar sedes propias'),('crear','Registrar sedes propias'),
             ('editar','Editar sedes propias'),('eliminar','Archivar sedes propias sin dependencias')) AS p(accion,descripcion);

CREATE UNIQUE INDEX sede_denominacion_activa ON public.sede
  (empresa_id,lower(btrim(regexp_replace(denominacion,'[[:space:]]+',' ','g'))))
  WHERE archivado_en IS NULL;

-- Reutiliza el disparador de activación de la 015. El relleno de sedes no restaura otros permisos revocados.
CREATE FUNCTION public.permisos_sedes_inicial(p_empresa uuid,p_rol uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id)
  SELECT r.empresa_id,r.id,p.id FROM public.rol_empresarial r
  JOIN public.empresa e ON e.id=r.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
  CROSS JOIN public.permiso p
  WHERE r.empresa_id=p_empresa AND r.id=p_rol AND r.activo AND r.codigo='administrador_empresarial_inicial'
    AND p.ambito='empresarial' AND p.codigo IN ('sedes.consultar','sedes.crear','sedes.editar','sedes.eliminar')
  ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.permisos_sedes_inicial(uuid,uuid) FROM PUBLIC,aytana_app;
CREATE OR REPLACE FUNCTION public.activar_permisos_organizacion() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.estado='pendiente' THEN
    PERFORM public.permisos_organizacion_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
    PERFORM public.permisos_sedes_inicial(NEW.empresa_id,NEW.rol_empresarial_id);
  END IF;
  RETURN NEW;
END $$;
CREATE POLICY iniciales_016 ON public.membresia FOR SELECT TO aytana_migrator
USING (administrador_inicial AND estado='activa');
DO $$
DECLARE m record; anterior text:=current_setting('app.empresa_id',true);
BEGIN
  FOR m IN SELECT empresa_id,rol_empresarial_id FROM public.membresia
           WHERE administrador_inicial AND estado='activa' LOOP
    PERFORM set_config('app.empresa_id',m.empresa_id::text,true);
    PERFORM public.permisos_sedes_inicial(m.empresa_id,m.rol_empresarial_id);
  END LOOP;
  PERFORM set_config('app.empresa_id',coalesce(anterior,''),true);
END $$;
DROP POLICY iniciales_016 ON public.membresia;

-- Las FK compuestas ya impiden cruces y borrados físicos. Serializar nuevas
-- referencias con el archivado para que no puedan apuntar a una sede archivada.
CREATE FUNCTION public.comprobar_sede_activa() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  PERFORM 1 FROM public.sede WHERE empresa_id=NEW.empresa_id AND id=NEW.sede_id
    AND archivado_en IS NULL FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sede no disponible' USING ERRCODE='23503'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.comprobar_sede_activa() FROM PUBLIC,aytana_app;
CREATE TRIGGER sede_activa BEFORE INSERT OR UPDATE OF sede_id ON proceso FOR EACH ROW EXECUTE FUNCTION public.comprobar_sede_activa();
CREATE TRIGGER sede_activa BEFORE INSERT OR UPDATE OF sede_id ON puesto FOR EACH ROW EXECUTE FUNCTION public.comprobar_sede_activa();

CREATE FUNCTION public.operar_sede(p_sesion text,p_accion text,p_id uuid,p_version integer,p_nombre text,
  p_acronimo text,p_direccion text,p_localidad text,p_provincia text,p_pais text,p_correlacion uuid)
RETURNS TABLE(resultado text,sede_id uuid) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid; revision integer; destino uuid; restriccion text;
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
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='sedes.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='sedes.'||p_accion
  WHERE s.secreto_hash=sha256(convert_to(p_sesion,'UTF8')) AND s.ambito='empresarial'
    AND s.revocada_en IS NULL AND s.expira_en>clock_timestamp() AND c.estado='activa'
    AND m.estado='activa' AND f.estado='activa' AND f.archivado_en IS NULL AND r.activo
    AND m.empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid
    AND c.id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  FOR SHARE;
  IF NOT FOUND THEN RETURN NEXT; RETURN; END IF;
  resultado:='invalido';
  IF p_accion<>'eliminar' AND (p_nombre IS NULL OR length(btrim(p_nombre)) NOT BETWEEN 1 AND 120
     OR p_nombre ~ '[[:cntrl:]]' OR length(p_direccion)>250
     OR greatest(length(p_acronimo),length(p_localidad),length(p_provincia),length(p_pais))>120)
  THEN RETURN NEXT; RETURN; END IF;
  IF p_accion='crear' THEN
    IF p_id IS NOT NULL OR p_version IS NOT NULL THEN RETURN NEXT; RETURN; END IF;
    destino:=gen_random_uuid();
    INSERT INTO public.sede(id,empresa_id,denominacion,acronimo,direccion,localidad,provincia,pais)
      VALUES(destino,empresa_actual,p_nombre,p_acronimo,p_direccion,p_localidad,p_provincia,p_pais);
  ELSE
    destino:=p_id;
    SELECT s.version INTO revision FROM public.sede s WHERE s.id=destino AND s.empresa_id=empresa_actual
      AND s.archivado_en IS NULL FOR UPDATE;
    IF NOT FOUND THEN resultado:='ausente'; RETURN NEXT; RETURN; END IF;
    IF revision IS DISTINCT FROM p_version THEN resultado:='conflicto'; RETURN NEXT; RETURN; END IF;
    IF p_accion='eliminar' THEN
      IF EXISTS(SELECT 1 FROM public.proceso x WHERE x.empresa_id=empresa_actual AND x.sede_id=destino)
        OR EXISTS(SELECT 1 FROM public.puesto x WHERE x.empresa_id=empresa_actual AND x.sede_id=destino)
      THEN resultado:='dependencias'; RETURN NEXT; RETURN; END IF;
      UPDATE public.sede SET archivado_en=clock_timestamp() WHERE id=destino AND empresa_id=empresa_actual;
    ELSE
      UPDATE public.sede SET denominacion=p_nombre,acronimo=p_acronimo,direccion=p_direccion,
        localidad=p_localidad,provincia=p_provincia,pais=p_pais WHERE id=destino AND empresa_id=empresa_actual;
    END IF;
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'sedes.'||p_accion,'exito',p_correlacion,'sede',destino,'{}');
  resultado:='ok'; sede_id:=destino; RETURN NEXT;
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS restriccion=CONSTRAINT_NAME;
  IF restriccion<>'sede_denominacion_activa' THEN RAISE; END IF;
  resultado:='duplicada'; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.operar_sede(text,text,uuid,integer,text,text,text,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operar_sede(text,text,uuid,integer,text,text,text,text,text,text,uuid) TO aytana_app;
COMMIT;
