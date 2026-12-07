-- Restricciones no representadas por el esquema Prisma. Sin semillas ni credenciales.
BEGIN;
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_1" CHECK (estado IN ('pendiente','activa','inactiva'));
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_2" CHECK (archivado_en IS NULL OR estado = 'inactiva');
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_3" CHECK (ruc ~ '^[0-9]{11}$');
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_4" CHECK (btrim(razon_social) <> '');
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_5" CHECK (btrim(moneda) <> '');
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_6" CHECK (btrim(zona_horaria) <> '');
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_7" CHECK (version > 0);
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_check_8" CHECK (actualizado_en >= creado_en);
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_check_1" CHECK (estado IN ('pendiente','activa','desactivada'));
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_check_2" CHECK (correo_canonico = lower(btrim(correo)) AND correo_canonico <> '');
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_check_3" CHECK ((estado = 'desactivada') = (desactivada_en IS NOT NULL));
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_check_4" CHECK (desactivada_en IS NULL OR desactivada_en >= creado_en);
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_check_5" CHECK (version > 0);
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_check_6" CHECK (actualizado_en >= creado_en);
ALTER TABLE "persona" ADD CONSTRAINT "persona_check_1" CHECK (estado IN ('activa','inactiva'));
ALTER TABLE "persona" ADD CONSTRAINT "persona_check_2" CHECK (archivado_en IS NULL OR estado='inactiva');
ALTER TABLE "persona" ADD CONSTRAINT "persona_check_3" CHECK (btrim(nombre) <> '');
ALTER TABLE "persona" ADD CONSTRAINT "persona_check_4" CHECK (version > 0);
ALTER TABLE "persona" ADD CONSTRAINT "persona_check_5" CHECK (actualizado_en >= creado_en);
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_check_1" CHECK (tipo IN ('estrategico','operativo','apoyo'));
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_check_2" CHECK (padre_id IS NULL OR padre_id <> id);
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_check_3" CHECK (btrim(nombre) <> '');
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_check_4" CHECK (version > 0);
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_check_5" CHECK (actualizado_en >= creado_en);
ALTER TABLE "sede" ADD CONSTRAINT "sede_check_1" CHECK (btrim(denominacion) <> '');
ALTER TABLE "sede" ADD CONSTRAINT "sede_check_2" CHECK (version > 0);
ALTER TABLE "sede" ADD CONSTRAINT "sede_check_3" CHECK (actualizado_en >= creado_en);
ALTER TABLE "puesto" ADD CONSTRAINT "puesto_check_1" CHECK (btrim(nombre) <> '');
ALTER TABLE "puesto" ADD CONSTRAINT "puesto_check_2" CHECK (version > 0);
ALTER TABLE "puesto" ADD CONSTRAINT "puesto_check_3" CHECK (actualizado_en >= creado_en);
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_1" CHECK (estado IN ('pendiente','activa','inactiva'));
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_2" CHECK ((estado='pendiente' AND activada_en IS NULL AND desactivada_en IS NULL) OR (estado='activa' AND activada_en IS NOT NULL AND desactivada_en IS NULL) OR (estado='inactiva' AND desactivada_en IS NOT NULL));
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_3" CHECK (activada_en IS NULL OR activada_en >= creado_en);
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_4" CHECK (desactivada_en IS NULL OR desactivada_en >= creado_en);
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_5" CHECK (activada_en IS NULL OR desactivada_en IS NULL OR desactivada_en >= activada_en);
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_6" CHECK (version > 0);
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_check_7" CHECK (actualizado_en >= creado_en);
ALTER TABLE "permiso" ADD CONSTRAINT "permiso_check_1" CHECK (ambito IN ('global','empresarial'));
ALTER TABLE "permiso" ADD CONSTRAINT "permiso_check_2" CHECK (btrim(codigo) <> '' AND btrim(recurso) <> '' AND btrim(accion) <> '');
ALTER TABLE "rol_global" ADD CONSTRAINT "rol_global_check_1" CHECK (btrim(codigo) <> '' AND btrim(nombre) <> '');
ALTER TABLE "rol_empresarial" ADD CONSTRAINT "rol_empresarial_check_1" CHECK (btrim(codigo) <> '' AND btrim(nombre) <> '');
ALTER TABLE "rol_empresarial" ADD CONSTRAINT "rol_empresarial_check_2" CHECK (version > 0);
ALTER TABLE "rol_empresarial" ADD CONSTRAINT "rol_empresarial_check_3" CHECK (actualizado_en >= creado_en);
ALTER TABLE "rol_global_permiso" ADD CONSTRAINT "rol_global_permiso_check_1" CHECK (ambito='global');
ALTER TABLE "rol_empresarial_permiso" ADD CONSTRAINT "rol_empresarial_permiso_check_1" CHECK (ambito='empresarial');
ALTER TABLE "credencial" ADD CONSTRAINT "credencial_check_1" CHECK (hash_argon2id LIKE '$argon2id$%');
ALTER TABLE "credencial" ADD CONSTRAINT "credencial_check_2" CHECK (cambiada_en >= creada_en);
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_check_1" CHECK (octet_length(secreto_hash)=32);
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_check_2" CHECK (expira_en > creada_en);
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_check_3" CHECK (revocada_en IS NULL OR revocada_en >= creada_en);
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_check_4" CHECK ((ambito='global' AND membresia_id IS NULL) OR (ambito='empresarial' AND membresia_id IS NOT NULL));
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_1" CHECK (octet_length(secreto_hash)=32);
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_2" CHECK (expira_en > creada_en);
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_3" CHECK ((consumida_en IS NULL) = (consumida_por_cuenta_id IS NULL));
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_4" CHECK (consumida_en IS NULL OR (consumida_en >= creada_en AND consumida_en < expira_en));
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_5" CHECK (revocada_en IS NULL OR revocada_en >= creada_en);
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_6" CHECK (consumida_en IS NULL OR revocada_en IS NULL);
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_check_7" CHECK (correo_canonico=lower(btrim(correo_canonico)) AND correo_canonico<>'');
ALTER TABLE "recuperacion_contrasena" ADD CONSTRAINT "recuperacion_contrasena_check_1" CHECK (octet_length(secreto_hash)=32);
ALTER TABLE "recuperacion_contrasena" ADD CONSTRAINT "recuperacion_contrasena_check_2" CHECK (expira_en > creada_en);
ALTER TABLE "recuperacion_contrasena" ADD CONSTRAINT "recuperacion_contrasena_check_3" CHECK (consumida_en IS NULL OR (consumida_en >= creada_en AND consumida_en < expira_en));
ALTER TABLE "recuperacion_contrasena" ADD CONSTRAINT "recuperacion_contrasena_check_4" CHECK (revocada_en IS NULL OR revocada_en >= creada_en);
ALTER TABLE "recuperacion_contrasena" ADD CONSTRAINT "recuperacion_contrasena_check_5" CHECK (consumida_en IS NULL OR revocada_en IS NULL);
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_check_1" CHECK (tamano_bytes >= 0);
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_check_2" CHECK (sha256 IS NULL OR octet_length(sha256)=32);
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_check_3" CHECK (estado IN ('pendiente','disponible','fallido'));
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_check_4" CHECK (btrim(clave_objeto)<>'' AND btrim(nombre_original)<>'' AND btrim(mime_declarado)<>'');
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_check_5" CHECK (version > 0);
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_check_6" CHECK (actualizado_en >= creado_en);
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_check_1" CHECK (resultado IN ('exito','denegado','error'));
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_check_2" CHECK (actor_membresia_id IS NULL OR (empresa_id IS NOT NULL AND actor_cuenta_id IS NOT NULL));
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_check_3" CHECK ((tipo_recurso IS NULL) = (recurso_id IS NULL));
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_check_4" CHECK (jsonb_typeof(detalle)='object');
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_check_5" CHECK (btrim(accion)<>'');

CREATE UNIQUE INDEX membresia_cuenta_activa ON membresia(cuenta_id) WHERE estado='activa';
CREATE UNIQUE INDEX membresia_admin_inicial ON membresia(empresa_id) WHERE administrador_inicial;
CREATE UNIQUE INDEX invitacion_abierta ON invitacion(empresa_id,correo_canonico) WHERE consumida_en IS NULL AND revocada_en IS NULL;

-- La revisión se incrementa en BD; el servicio deberá usar WHERE id/version y exigir una fila.
CREATE FUNCTION actualizar_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.version := OLD.version + 1;
  NEW.actualizado_en := clock_timestamp();
  RETURN NEW;
END $$;

-- ON UPDATE RESTRICT no protege cambios de la FK: inmovilizar identidad y pertenencia.
CREATE FUNCTION impedir_cambio_identidad() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE campo text;
BEGIN
  FOREACH campo IN ARRAY TG_ARGV LOOP
    IF (to_jsonb(NEW)->campo) IS DISTINCT FROM (to_jsonb(OLD)->campo) THEN
      RAISE EXCEPTION 'No se permite cambiar identidad o ámbito de %', TG_TABLE_NAME USING ERRCODE='23514';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

CREATE FUNCTION proteger_administrador_inicial() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.administrador_inicial AND (TG_OP='DELETE' OR NEW.rol_empresarial_id IS DISTINCT FROM OLD.rol_empresarial_id OR NOT NEW.administrador_inicial) THEN
    RAISE EXCEPTION 'Administrador inicial protegido; transferencia pendiente de definición' USING ERRCODE='23514';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER proteger_administrador BEFORE UPDATE OR DELETE ON membresia FOR EACH ROW EXECUTE FUNCTION proteger_administrador_inicial();

CREATE FUNCTION impedir_cambio_auditoria() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Auditoría append-only; retención no definida' USING ERRCODE='23514';
END $$;
CREATE TRIGGER auditoria_inmutable BEFORE UPDATE OR DELETE OR TRUNCATE ON evento_auditoria FOR EACH STATEMENT EXECUTE FUNCTION impedir_cambio_auditoria();

-- Serializar cambios jerárquicos por empresa, sin imponer igualdad de sede.
CREATE FUNCTION comprobar_ciclo_proceso() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.empresa_id::text, 0));
  IF NEW.padre_id IS NOT NULL AND EXISTS (
    WITH RECURSIVE ancestros AS (
      SELECT id,padre_id FROM proceso WHERE empresa_id=NEW.empresa_id AND id=NEW.padre_id
      UNION
      SELECT p.id,p.padre_id FROM proceso p JOIN ancestros a ON p.id=a.padre_id WHERE p.empresa_id=NEW.empresa_id
    ) SELECT 1 FROM ancestros WHERE id=NEW.id
  ) THEN RAISE EXCEPTION 'La jerarquía de procesos contiene un ciclo' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER proceso_sin_ciclos BEFORE INSERT OR UPDATE OF padre_id ON proceso FOR EACH ROW EXECUTE FUNCTION comprobar_ciclo_proceso();
CREATE TRIGGER revision BEFORE UPDATE ON "empresa" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "cuenta" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "sede" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "proceso" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "puesto" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "persona" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "membresia" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "rol_empresarial" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER revision BEFORE UPDATE ON "archivo" FOR EACH ROW EXECUTE FUNCTION actualizar_revision();
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "empresa" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "cuenta" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "sede" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "proceso" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "puesto" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "persona" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "membresia" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id','cuenta_id','persona_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "rol_empresarial" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "archivo" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "sesion" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','cuenta_id','membresia_id','ambito','secreto_hash','creada_en');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "invitacion" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','empresa_id','persona_id','rol_empresarial_id','correo_canonico','secreto_hash','creada_por_cuenta_id','creada_en');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON "recuperacion_contrasena" FOR EACH ROW EXECUTE FUNCTION impedir_cambio_identidad('id','cuenta_id','secreto_hash','creada_en');

-- Consumo/revocación monotónicos: un secreto no vuelve a estar disponible.
CREATE FUNCTION proteger_secreto_consumido() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.consumida_en IS NOT NULL AND NEW.consumida_en IS DISTINCT FROM OLD.consumida_en)
     OR (OLD.revocada_en IS NOT NULL AND NEW.revocada_en IS DISTINCT FROM OLD.revocada_en)
     OR NEW.expira_en IS DISTINCT FROM OLD.expira_en THEN
    RAISE EXCEPTION 'No se puede reactivar ni extender un secreto emitido' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='invitacion' AND OLD.consumida_en IS NOT NULL
     AND (to_jsonb(NEW)->'consumida_por_cuenta_id') IS DISTINCT FROM (to_jsonb(OLD)->'consumida_por_cuenta_id') THEN
    RAISE EXCEPTION 'No se puede cambiar el consumidor de una invitación' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER consumo_monotono BEFORE UPDATE ON invitacion FOR EACH ROW EXECUTE FUNCTION proteger_secreto_consumido();
CREATE TRIGGER consumo_monotono BEFORE UPDATE ON recuperacion_contrasena FOR EACH ROW EXECUTE FUNCTION proteger_secreto_consumido();

CREATE FUNCTION proteger_sesion_revocada() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.revocada_en IS NOT NULL AND NEW.revocada_en IS DISTINCT FROM OLD.revocada_en THEN
    RAISE EXCEPTION 'La sesión revocada no puede reactivarse' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER revocacion_monotona BEFORE UPDATE ON sesion FOR EACH ROW EXECUTE FUNCTION proteger_sesion_revocada();
COMMIT;
