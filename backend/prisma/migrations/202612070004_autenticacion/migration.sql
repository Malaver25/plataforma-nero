BEGIN;
-- El servidor fija cuenta_id únicamente tras verificar credencial o sesión.
-- Descubrimiento de membresía propia, sin escoger una empresa desde el cliente.
CREATE POLICY membresia_autenticada ON membresia FOR SELECT TO aytana_app
USING (cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND estado='activa');
CREATE POLICY empresa_autenticada ON empresa FOR SELECT TO aytana_app
USING (EXISTS (SELECT 1 FROM membresia m WHERE m.empresa_id=empresa.id AND m.cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND m.estado='activa'));
CREATE POLICY persona_autenticada ON persona FOR SELECT TO aytana_app
USING (EXISTS (SELECT 1 FROM membresia m WHERE m.persona_id=persona.id AND m.empresa_id=persona.empresa_id AND m.cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND m.estado='activa'));
CREATE POLICY rol_autenticado ON rol_empresarial FOR SELECT TO aytana_app
USING (EXISTS (SELECT 1 FROM membresia m WHERE m.rol_empresarial_id=rol_empresarial.id AND m.empresa_id=rol_empresarial.empresa_id AND m.cuenta_id=NULLIF(current_setting('app.cuenta_id',true),'')::uuid AND m.estado='activa'));
-- Eventos globales de autenticación: solo insertar, sin lectura ni mutación global.
CREATE POLICY auditoria_autenticacion ON evento_auditoria FOR INSERT TO aytana_app
WITH CHECK (empresa_id IS NULL AND actor_membresia_id IS NULL
  AND actor_cuenta_id IS NOT DISTINCT FROM NULLIF(current_setting('app.cuenta_id',true),'')::uuid
  AND accion IN ('auth.login','auth.logout','auth.sesion_denegada')
  AND tipo_recurso IS NULL AND recurso_id IS NULL AND detalle='{}'::jsonb);
GRANT SELECT ON cuenta,credencial,sesion,cuenta_rol_global,rol_global,rol_global_permiso,permiso TO aytana_app;
GRANT INSERT ON sesion,evento_auditoria TO aytana_app;
GRANT UPDATE(revocada_en) ON sesion TO aytana_app;
-- Ningún permiso sobre recuperación, invitaciones ni cambios en cuentas/credenciales/roles.
COMMIT;
