BEGIN;
-- El marcador append-only hace que la inicialización sea de un solo uso por base.
CREATE UNIQUE INDEX bootstrap_inicial_unico ON evento_auditoria(accion)
WHERE accion='bootstrap.inicial';
-- Solo mantenimiento offline: no se conceden permisos adicionales a aytana_app.
CREATE POLICY bootstrap_lectura ON evento_auditoria FOR SELECT TO aytana_migrator
USING (empresa_id IS NULL AND accion='bootstrap.inicial');
CREATE POLICY bootstrap_registro ON evento_auditoria FOR INSERT TO aytana_migrator
WITH CHECK (empresa_id IS NULL AND accion='bootstrap.inicial'
  AND actor_cuenta_id IS NOT NULL AND actor_membresia_id IS NULL AND resultado='exito');
COMMIT;
