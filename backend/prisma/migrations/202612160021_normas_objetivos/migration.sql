BEGIN;
CREATE TABLE public.norma_objetivo (
  id uuid PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES public.empresa(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  nombre text NOT NULL CHECK (length(btrim(nombre)) BETWEEN 1 AND 160 AND nombre !~ '[[:cntrl:]]'),
  tipo text NOT NULL CHECK (tipo IN ('Norma','Objetivo')),
  estado text NOT NULL CHECK (estado IN ('Activa','Inactiva')),
  descripcion text CHECK (length(descripcion)<=5000),
  creado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archivado_en timestamptz(3),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE (empresa_id,id)
);
CREATE INDEX "norma_objetivo_empresa_id_creado_en_id_idx" ON public.norma_objetivo(empresa_id,creado_en,id);
ALTER TABLE "norma_objetivo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "norma_objetivo" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "norma_objetivo"
  USING (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid)
  WITH CHECK (empresa_id=NULLIF(current_setting('app.empresa_id',true),'')::uuid);
REVOKE ALL ON norma_objetivo FROM PUBLIC,aytana_app;
GRANT SELECT ON norma_objetivo TO aytana_app;
CREATE TRIGGER revision BEFORE UPDATE ON "norma_objetivo" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "norma_objetivo" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');

INSERT INTO public.permiso(id,codigo,ambito,recurso,accion,descripcion)
SELECT gen_random_uuid(),'normas.'||accion,'empresarial','normas',accion,descripcion
FROM (VALUES ('consultar','Consultar normas y objetivos'),('crear','Crear normas y objetivos'),
             ('editar','Editar normas y objetivos')) AS p(accion,descripcion);

CREATE FUNCTION public.operar_norma(p_sesion text,p_accion text,p_id uuid,p_version integer,
  p_nombre text,p_tipo text,p_estado text,p_descripcion text,p_correlacion uuid)
RETURNS TABLE(resultado text,norma_id uuid) LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid; miembro uuid; empresa_actual uuid; destino uuid; previo public.norma_objetivo;
BEGIN
  resultado:='denegado';
  IF p_accion IS NULL OR p_accion NOT IN ('crear','editar')
    OR p_sesion IS NULL OR p_sesion !~ '^[A-Za-z0-9_-]{43}$'
    OR current_setting('app.ambito',true) IS DISTINCT FROM 'empresarial' THEN RETURN NEXT; RETURN; END IF;
  SELECT c.id,m.id,m.empresa_id INTO actor,miembro,empresa_actual
  FROM public.sesion s JOIN public.cuenta c ON c.id=s.cuenta_id
    JOIN public.membresia m ON m.id=s.membresia_id AND m.cuenta_id=c.id
    JOIN public.persona f ON f.empresa_id=m.empresa_id AND f.id=m.persona_id
    JOIN public.empresa e ON e.id=m.empresa_id AND e.estado='activa' AND e.archivado_en IS NULL
    JOIN public.rol_empresarial r ON r.empresa_id=m.empresa_id AND r.id=m.rol_empresarial_id
    JOIN public.rol_empresarial_permiso rc ON rc.empresa_id=m.empresa_id AND rc.rol_empresarial_id=r.id
    JOIN public.permiso pc ON pc.id=rc.permiso_id AND pc.ambito='empresarial' AND pc.codigo='normas.consultar'
    JOIN public.rol_empresarial_permiso rp ON rp.empresa_id=m.empresa_id AND rp.rol_empresarial_id=r.id
    JOIN public.permiso p ON p.id=rp.permiso_id AND p.ambito='empresarial' AND p.codigo='normas.'||p_accion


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
    END IF;
  END IF;
  INSERT INTO public.evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id,tipo_recurso,recurso_id,detalle)
    VALUES(gen_random_uuid(),empresa_actual,actor,miembro,'normas.'||p_accion,'exito',p_correlacion,'norma_objetivo',destino,'{}');
  resultado:='ok'; norma_id:=destino; RETURN NEXT;
EXCEPTION WHEN check_violation OR not_null_violation THEN resultado:='invalido'; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.operar_norma(text,text,uuid,integer,text,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operar_norma(text,text,uuid,integer,text,text,text,text,uuid) TO aytana_app;
COMMIT;
