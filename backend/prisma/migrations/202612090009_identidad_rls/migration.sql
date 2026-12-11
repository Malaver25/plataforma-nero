BEGIN;
-- Contextos locales establecidos exclusivamente por el servidor. No conceden
-- confianza a una conexion SQL comprometida capaz de fijar sus propios GUC.
ALTER TABLE "cuenta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cuenta" FORCE ROW LEVEL SECURITY;
ALTER TABLE "credencial" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credencial" FORCE ROW LEVEL SECURITY;
ALTER TABLE "sesion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sesion" FORCE ROW LEVEL SECURITY;
ALTER TABLE "cuenta_rol_global" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cuenta_rol_global" FORCE ROW LEVEL SECURITY;

CREATE POLICY identidad_cuenta ON cuenta FOR SELECT TO aytana_app
USING (id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  OR correo_canonico=NULLIF(current_setting('app.login_correo',true),''));
CREATE POLICY identidad_credencial ON credencial FOR SELECT TO aytana_app
USING (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid);
CREATE POLICY identidad_roles ON cuenta_rol_global FOR SELECT TO aytana_app
USING (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid);
CREATE POLICY identidad_sesion_lectura ON sesion FOR SELECT TO aytana_app
USING (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  OR secreto_hash=decode(NULLIF(current_setting('app.sesion_hash',true),''),'hex'));
CREATE POLICY identidad_sesion_alta ON sesion FOR INSERT TO aytana_app
WITH CHECK (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid);
CREATE POLICY identidad_sesion_revocar ON sesion FOR UPDATE TO aytana_app
USING (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid)
WITH CHECK (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid);

-- Operador offline y funciones SECURITY DEFINER existentes: el propietario
-- necesita resolver identidad antes de conocer cuenta_id. Nunca aytana_app.
-- Sus funciones conservan validacion de secreto, alcance y EXECUTE restringido.
CREATE POLICY identidad_mantenimiento ON cuenta TO aytana_migrator USING (true) WITH CHECK (true);
CREATE POLICY identidad_mantenimiento ON credencial TO aytana_migrator USING (true) WITH CHECK (true);
CREATE POLICY identidad_mantenimiento ON sesion TO aytana_migrator USING (true) WITH CHECK (true);
CREATE POLICY identidad_mantenimiento ON cuenta_rol_global TO aytana_migrator USING (true) WITH CHECK (true);

-- Una identidad global no descubre una membresia empresarial implicitamente.
ALTER POLICY membresia_autenticada ON membresia USING (
  current_setting('app.ambito',true)='empresarial'
  AND cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND estado='activa');
ALTER POLICY empresa_autenticada ON empresa USING (
  current_setting('app.ambito',true)='empresarial'
  AND EXISTS (SELECT 1 FROM membresia m WHERE m.empresa_id=empresa.id AND m.cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND m.estado='activa'));
ALTER POLICY persona_autenticada ON persona USING (
  current_setting('app.ambito',true)='empresarial'
  AND EXISTS (SELECT 1 FROM membresia m WHERE m.persona_id=persona.id AND m.empresa_id=persona.empresa_id AND m.cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND m.estado='activa'));
ALTER POLICY rol_autenticado ON rol_empresarial USING (
  current_setting('app.ambito',true)='empresarial'
  AND EXISTS (SELECT 1 FROM membresia m WHERE m.rol_empresarial_id=rol_empresarial.id AND m.empresa_id=rol_empresarial.empresa_id AND m.cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND m.estado='activa'));
COMMIT;
