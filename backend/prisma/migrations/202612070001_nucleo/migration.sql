BEGIN;
-- public ya existe; el migrador tiene CREATE sobre ese esquema, no sobre la base.

-- CreateTable
CREATE TABLE "empresa" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "razon_social" TEXT NOT NULL,
    "nombre_comercial" TEXT,
    "ruc" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "archivado_en" TIMESTAMPTZ(3),
    "tipo_persona" TEXT,
    "forma_juridica" TEXT,
    "actividad" TEXT,
    "correo_contacto" TEXT,
    "telefono" TEXT,
    "direccion" TEXT,
    "region" TEXT,
    "ciudad" TEXT,
    "codigo_postal" TEXT,
    "moneda" TEXT NOT NULL,
    "zona_horaria" TEXT NOT NULL,
    "logo_archivo_id" UUID,

    CONSTRAINT "empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sede" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "denominacion" TEXT NOT NULL,
    "direccion" TEXT,
    "acronimo" TEXT,
    "localidad" TEXT,
    "provincia" TEXT,
    "pais" TEXT,
    "archivado_en" TIMESTAMPTZ(3),

    CONSTRAINT "sede_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proceso" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "sede_id" UUID NOT NULL,
    "padre_id" UUID,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "descripcion" TEXT,
    "adjunto_archivo_id" UUID,
    "archivado_en" TIMESTAMPTZ(3),

    CONSTRAINT "proceso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "puesto" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "sede_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "responsabilidades" TEXT,
    "requisitos" TEXT,
    "riesgo" TEXT,
    "revision" TEXT,
    "descripcion_puesto" TEXT,
    "otros_detalles" TEXT,
    "requiere_validacion_periodica" BOOLEAN,
    "caracteristicas_visibles" BOOLEAN,
    "archivado_en" TIMESTAMPTZ(3),

    CONSTRAINT "puesto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "puesto_proceso" (
    "empresa_id" UUID NOT NULL,
    "puesto_id" UUID NOT NULL,
    "proceso_id" UUID NOT NULL,

    CONSTRAINT "puesto_proceso_pkey" PRIMARY KEY ("empresa_id","puesto_id","proceso_id")
);

-- CreateTable
CREATE TABLE "cuenta" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "correo" TEXT NOT NULL,
    "correo_canonico" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "correo_verificado_en" TIMESTAMPTZ(3),
    "desactivada_en" TIMESTAMPTZ(3),

    CONSTRAINT "cuenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persona" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "apellidos" TEXT,
    "correo_contacto" TEXT,
    "fecha_nacimiento" DATE,
    "puesto_id" UUID,
    "estado" TEXT NOT NULL,
    "archivado_en" TIMESTAMPTZ(3),

    CONSTRAINT "persona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membresia" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "persona_id" UUID NOT NULL,
    "rol_empresarial_id" UUID NOT NULL,
    "estado" TEXT NOT NULL,
    "activada_en" TIMESTAMPTZ(3),
    "desactivada_en" TIMESTAMPTZ(3),
    "administrador_inicial" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "membresia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permiso" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "ambito" TEXT NOT NULL,
    "recurso" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,

    CONSTRAINT "permiso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rol_global" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "rol_global_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuenta_rol_global" (
    "cuenta_id" UUID NOT NULL,
    "rol_global_id" UUID NOT NULL,
    "asignado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "asignado_por_cuenta_id" UUID,

    CONSTRAINT "cuenta_rol_global_pkey" PRIMARY KEY ("cuenta_id","rol_global_id")
);

-- CreateTable
CREATE TABLE "rol_global_permiso" (
    "rol_global_id" UUID NOT NULL,
    "permiso_id" UUID NOT NULL,
    "ambito" TEXT NOT NULL DEFAULT 'global',

    CONSTRAINT "rol_global_permiso_pkey" PRIMARY KEY ("rol_global_id","permiso_id")
);

-- CreateTable
CREATE TABLE "rol_empresarial" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "es_base" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "rol_empresarial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rol_empresarial_permiso" (
    "empresa_id" UUID NOT NULL,
    "rol_empresarial_id" UUID NOT NULL,
    "permiso_id" UUID NOT NULL,
    "ambito" TEXT NOT NULL DEFAULT 'empresarial',

    CONSTRAINT "rol_empresarial_permiso_pkey" PRIMARY KEY ("empresa_id","rol_empresarial_id","permiso_id")
);

-- CreateTable
CREATE TABLE "credencial" (
    "cuenta_id" UUID NOT NULL,
    "hash_argon2id" TEXT NOT NULL,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cambiada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credencial_pkey" PRIMARY KEY ("cuenta_id")
);

-- CreateTable
CREATE TABLE "sesion" (
    "id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "membresia_id" UUID,
    "ambito" TEXT NOT NULL,
    "secreto_hash" BYTEA NOT NULL,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(3) NOT NULL,
    "revocada_en" TIMESTAMPTZ(3),

    CONSTRAINT "sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitacion" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "persona_id" UUID NOT NULL,
    "rol_empresarial_id" UUID NOT NULL,
    "correo_canonico" TEXT NOT NULL,
    "secreto_hash" BYTEA NOT NULL,
    "creada_por_cuenta_id" UUID NOT NULL,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(3) NOT NULL,
    "consumida_en" TIMESTAMPTZ(3),
    "revocada_en" TIMESTAMPTZ(3),
    "consumida_por_cuenta_id" UUID,

    CONSTRAINT "invitacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recuperacion_contrasena" (
    "id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "secreto_hash" BYTEA NOT NULL,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(3) NOT NULL,
    "consumida_en" TIMESTAMPTZ(3),
    "revocada_en" TIMESTAMPTZ(3),

    CONSTRAINT "recuperacion_contrasena_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivo" (
    "id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "empresa_id" UUID NOT NULL,
    "clave_objeto" TEXT NOT NULL,
    "nombre_original" TEXT NOT NULL,
    "mime_declarado" TEXT NOT NULL,
    "tamano_bytes" BIGINT NOT NULL,
    "sha256" BYTEA,
    "estado" TEXT NOT NULL,
    "subido_por_cuenta_id" UUID NOT NULL,
    "archivado_en" TIMESTAMPTZ(3),

    CONSTRAINT "archivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento_auditoria" (
    "id" UUID NOT NULL,
    "empresa_id" UUID,
    "actor_cuenta_id" UUID,
    "actor_membresia_id" UUID,
    "ocurrido_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accion" TEXT NOT NULL,
    "resultado" TEXT NOT NULL,
    "tipo_recurso" TEXT,
    "recurso_id" UUID,
    "correlacion_id" UUID NOT NULL,
    "detalle" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "evento_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "empresa_ruc_key" ON "empresa"("ruc");

-- CreateIndex
CREATE UNIQUE INDEX "sede_empresa_id_id_key" ON "sede"("empresa_id", "id");

-- CreateIndex
CREATE INDEX "proceso_empresa_id_sede_id_idx" ON "proceso"("empresa_id", "sede_id");

-- CreateIndex
CREATE INDEX "proceso_empresa_id_padre_id_idx" ON "proceso"("empresa_id", "padre_id");

-- CreateIndex
CREATE UNIQUE INDEX "proceso_empresa_id_id_key" ON "proceso"("empresa_id", "id");

-- CreateIndex
CREATE INDEX "puesto_empresa_id_sede_id_idx" ON "puesto"("empresa_id", "sede_id");

-- CreateIndex
CREATE UNIQUE INDEX "puesto_empresa_id_id_key" ON "puesto"("empresa_id", "id");

-- CreateIndex
CREATE INDEX "puesto_proceso_empresa_id_proceso_id_idx" ON "puesto_proceso"("empresa_id", "proceso_id");

-- CreateIndex
CREATE UNIQUE INDEX "cuenta_correo_canonico_key" ON "cuenta"("correo_canonico");

-- CreateIndex
CREATE INDEX "persona_empresa_id_puesto_id_idx" ON "persona"("empresa_id", "puesto_id");

-- CreateIndex
CREATE UNIQUE INDEX "persona_empresa_id_id_key" ON "persona"("empresa_id", "id");

-- CreateIndex
CREATE INDEX "membresia_empresa_id_rol_empresarial_id_idx" ON "membresia"("empresa_id", "rol_empresarial_id");

-- CreateIndex
CREATE UNIQUE INDEX "membresia_empresa_id_cuenta_id_key" ON "membresia"("empresa_id", "cuenta_id");

-- CreateIndex
CREATE UNIQUE INDEX "membresia_empresa_id_persona_id_key" ON "membresia"("empresa_id", "persona_id");

-- CreateIndex
CREATE UNIQUE INDEX "membresia_cuenta_id_id_key" ON "membresia"("cuenta_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "membresia_empresa_id_id_key" ON "membresia"("empresa_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "permiso_codigo_key" ON "permiso"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "permiso_ambito_recurso_accion_key" ON "permiso"("ambito", "recurso", "accion");

-- CreateIndex
CREATE UNIQUE INDEX "permiso_id_ambito_key" ON "permiso"("id", "ambito");

-- CreateIndex
CREATE UNIQUE INDEX "rol_global_codigo_key" ON "rol_global"("codigo");

-- CreateIndex
CREATE INDEX "cuenta_rol_global_rol_global_id_idx" ON "cuenta_rol_global"("rol_global_id");

-- CreateIndex
CREATE INDEX "rol_global_permiso_permiso_id_ambito_idx" ON "rol_global_permiso"("permiso_id", "ambito");

-- CreateIndex
CREATE UNIQUE INDEX "rol_empresarial_empresa_id_codigo_key" ON "rol_empresarial"("empresa_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "rol_empresarial_empresa_id_id_key" ON "rol_empresarial"("empresa_id", "id");

-- CreateIndex
CREATE INDEX "rol_empresarial_permiso_permiso_id_ambito_idx" ON "rol_empresarial_permiso"("permiso_id", "ambito");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_secreto_hash_key" ON "sesion"("secreto_hash");

-- CreateIndex
CREATE INDEX "sesion_cuenta_id_idx" ON "sesion"("cuenta_id");

-- CreateIndex
CREATE INDEX "sesion_membresia_id_idx" ON "sesion"("membresia_id");

-- CreateIndex
CREATE INDEX "sesion_expira_en_idx" ON "sesion"("expira_en");

-- CreateIndex
CREATE UNIQUE INDEX "invitacion_secreto_hash_key" ON "invitacion"("secreto_hash");

-- CreateIndex
CREATE INDEX "invitacion_expira_en_idx" ON "invitacion"("expira_en");

-- CreateIndex
CREATE INDEX "invitacion_empresa_id_persona_id_idx" ON "invitacion"("empresa_id", "persona_id");

-- CreateIndex
CREATE INDEX "invitacion_empresa_id_rol_empresarial_id_idx" ON "invitacion"("empresa_id", "rol_empresarial_id");

-- CreateIndex
CREATE UNIQUE INDEX "recuperacion_contrasena_secreto_hash_key" ON "recuperacion_contrasena"("secreto_hash");

-- CreateIndex
CREATE INDEX "recuperacion_contrasena_cuenta_id_idx" ON "recuperacion_contrasena"("cuenta_id");

-- CreateIndex
CREATE INDEX "recuperacion_contrasena_expira_en_idx" ON "recuperacion_contrasena"("expira_en");

-- CreateIndex
CREATE UNIQUE INDEX "archivo_clave_objeto_key" ON "archivo"("clave_objeto");

-- CreateIndex
CREATE INDEX "archivo_empresa_id_creado_en_id_idx" ON "archivo"("empresa_id", "creado_en", "id");

-- CreateIndex
CREATE UNIQUE INDEX "archivo_empresa_id_id_key" ON "archivo"("empresa_id", "id");

-- CreateIndex
CREATE INDEX "evento_auditoria_empresa_id_ocurrido_en_id_idx" ON "evento_auditoria"("empresa_id", "ocurrido_en", "id");

-- CreateIndex
CREATE INDEX "evento_auditoria_actor_cuenta_id_ocurrido_en_id_idx" ON "evento_auditoria"("actor_cuenta_id", "ocurrido_en", "id");

-- AddForeignKey
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_id_logo_archivo_id_fkey" FOREIGN KEY ("id", "logo_archivo_id") REFERENCES "archivo"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sede" ADD CONSTRAINT "sede_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_empresa_id_sede_id_fkey" FOREIGN KEY ("empresa_id", "sede_id") REFERENCES "sede"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_empresa_id_padre_id_fkey" FOREIGN KEY ("empresa_id", "padre_id") REFERENCES "proceso"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "proceso" ADD CONSTRAINT "proceso_empresa_id_adjunto_archivo_id_fkey" FOREIGN KEY ("empresa_id", "adjunto_archivo_id") REFERENCES "archivo"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "puesto" ADD CONSTRAINT "puesto_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "puesto" ADD CONSTRAINT "puesto_empresa_id_sede_id_fkey" FOREIGN KEY ("empresa_id", "sede_id") REFERENCES "sede"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "puesto_proceso" ADD CONSTRAINT "puesto_proceso_empresa_id_puesto_id_fkey" FOREIGN KEY ("empresa_id", "puesto_id") REFERENCES "puesto"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "puesto_proceso" ADD CONSTRAINT "puesto_proceso_empresa_id_proceso_id_fkey" FOREIGN KEY ("empresa_id", "proceso_id") REFERENCES "proceso"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "persona" ADD CONSTRAINT "persona_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "persona" ADD CONSTRAINT "persona_empresa_id_puesto_id_fkey" FOREIGN KEY ("empresa_id", "puesto_id") REFERENCES "puesto"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_empresa_id_persona_id_fkey" FOREIGN KEY ("empresa_id", "persona_id") REFERENCES "persona"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membresia" ADD CONSTRAINT "membresia_empresa_id_rol_empresarial_id_fkey" FOREIGN KEY ("empresa_id", "rol_empresarial_id") REFERENCES "rol_empresarial"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "cuenta_rol_global" ADD CONSTRAINT "cuenta_rol_global_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "cuenta_rol_global" ADD CONSTRAINT "cuenta_rol_global_asignado_por_cuenta_id_fkey" FOREIGN KEY ("asignado_por_cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "cuenta_rol_global" ADD CONSTRAINT "cuenta_rol_global_rol_global_id_fkey" FOREIGN KEY ("rol_global_id") REFERENCES "rol_global"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "rol_global_permiso" ADD CONSTRAINT "rol_global_permiso_rol_global_id_fkey" FOREIGN KEY ("rol_global_id") REFERENCES "rol_global"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "rol_global_permiso" ADD CONSTRAINT "rol_global_permiso_permiso_id_ambito_fkey" FOREIGN KEY ("permiso_id", "ambito") REFERENCES "permiso"("id", "ambito") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "rol_empresarial" ADD CONSTRAINT "rol_empresarial_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "rol_empresarial_permiso" ADD CONSTRAINT "rol_empresarial_permiso_empresa_id_rol_empresarial_id_fkey" FOREIGN KEY ("empresa_id", "rol_empresarial_id") REFERENCES "rol_empresarial"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "rol_empresarial_permiso" ADD CONSTRAINT "rol_empresarial_permiso_permiso_id_ambito_fkey" FOREIGN KEY ("permiso_id", "ambito") REFERENCES "permiso"("id", "ambito") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "credencial" ADD CONSTRAINT "credencial_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_cuenta_id_membresia_id_fkey" FOREIGN KEY ("cuenta_id", "membresia_id") REFERENCES "membresia"("cuenta_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_empresa_id_persona_id_fkey" FOREIGN KEY ("empresa_id", "persona_id") REFERENCES "persona"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_empresa_id_rol_empresarial_id_fkey" FOREIGN KEY ("empresa_id", "rol_empresarial_id") REFERENCES "rol_empresarial"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_creada_por_cuenta_id_fkey" FOREIGN KEY ("creada_por_cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "invitacion" ADD CONSTRAINT "invitacion_consumida_por_cuenta_id_fkey" FOREIGN KEY ("consumida_por_cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recuperacion_contrasena" ADD CONSTRAINT "recuperacion_contrasena_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_subido_por_cuenta_id_fkey" FOREIGN KEY ("subido_por_cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_actor_cuenta_id_fkey" FOREIGN KEY ("actor_cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_empresa_id_actor_membresia_id_fkey" FOREIGN KEY ("empresa_id", "actor_membresia_id") REFERENCES "membresia"("empresa_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_actor_cuenta_id_actor_membresia_id_fkey" FOREIGN KEY ("actor_cuenta_id", "actor_membresia_id") REFERENCES "membresia"("cuenta_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

COMMIT;
