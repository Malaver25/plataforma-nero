-- Defensa adicional: no concede permisos SQL ni crea roles de conexión.
-- Antes de datos reales: provisionar rol API NOLOGIN/LOGIN según despliegue, sin BYPASSRLS,
-- sin propiedad de tablas y con GRANT mínimo. El migrador NO será el usuario de la API.
-- app.empresa_id solo lo fija el futuro servidor autorizado con SET LOCAL en transacción.
BEGIN;
ALTER TABLE "empresa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "empresa" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "empresa" USING (id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "sede" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sede" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "sede" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "proceso" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "proceso" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "proceso" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "puesto" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "puesto" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "puesto" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "puesto_proceso" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "puesto_proceso" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "puesto_proceso" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "persona" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "persona" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "persona" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "membresia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "membresia" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "membresia" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "rol_empresarial" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rol_empresarial" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "rol_empresarial" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "rol_empresarial_permiso" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rol_empresarial_permiso" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "rol_empresarial_permiso" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "archivo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "archivo" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "archivo" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "invitacion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invitacion" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "invitacion" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
ALTER TABLE "evento_auditoria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "evento_auditoria" FORCE ROW LEVEL SECURITY;
CREATE POLICY empresa_aislada ON "evento_auditoria" USING (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid) WITH CHECK (empresa_id = NULLIF(current_setting('app.empresa_id', true), '')::uuid);
-- Sin contexto, incluso el dueño ordinario no accede a filas empresariales.
-- Eventos globales quedan denegados para la API ordinaria hasta definir su política específica.
-- Autenticación, roles globales y sesiones requieren GRANT y endpoints restringidos, aún ausentes.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION actualizar_revision(), impedir_cambio_identidad(), proteger_administrador_inicial(), impedir_cambio_auditoria(), comprobar_ciclo_proceso() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION proteger_secreto_consumido(), proteger_sesion_revocada() FROM PUBLIC;
COMMIT;
