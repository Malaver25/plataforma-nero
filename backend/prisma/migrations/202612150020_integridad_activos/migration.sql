BEGIN;
-- Las consultas de los triggers de 019 pueden usar una instantánea anterior
-- al alta concurrente. Las FK comprueban también referencias recién confirmadas.
-- Claves técnicas calculadas por PostgreSQL, sin escritura desde Prisma.
ALTER TABLE public.sede
  ADD COLUMN disponible_activos boolean GENERATED ALWAYS AS (archivado_en IS NULL) STORED,
  ADD CONSTRAINT "sede_disponible_activos" UNIQUE (empresa_id,id,disponible_activos);
ALTER TABLE public.puesto
  ADD COLUMN disponible_activos boolean GENERATED ALWAYS AS (archivado_en IS NULL) STORED,
  ADD CONSTRAINT "puesto_disponible_activos" UNIQUE (empresa_id,id,disponible_activos);

-- NULL exime al histórico de la condición de disponibilidad. Las FK de 019
-- siguen exigiendo que las referencias históricas existan en la misma empresa.
ALTER TABLE public.activo
  ADD COLUMN exige_disponibilidad boolean GENERATED ALWAYS AS
    (CASE WHEN archivado_en IS NULL THEN true END) STORED;
ALTER TABLE public.activo
  ADD CONSTRAINT "activo_sede_disponible" FOREIGN KEY (empresa_id,sede_id,exige_disponibilidad)
    REFERENCES public.sede(empresa_id,id,disponible_activos) ON UPDATE RESTRICT ON DELETE RESTRICT,
  ADD CONSTRAINT "activo_puesto_disponible" FOREIGN KEY (empresa_id,puesto_propietario_id,exige_disponibilidad)
    REFERENCES public.puesto(empresa_id,id,disponible_activos) ON UPDATE RESTRICT ON DELETE RESTRICT;
COMMIT;
