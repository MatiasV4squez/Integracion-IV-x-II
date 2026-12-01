-- Recuperación de contraseña con código de un solo uso (solo se guarda su HMAC).
CREATE TABLE "recuperacion_password" (
    "id_recuperacion" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "codigo_hash" VARCHAR(64) NOT NULL,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_expiracion" TIMESTAMP(3) NOT NULL,
    "fecha_utilizacion" TIMESTAMP(3),
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "recuperacion_password_pkey" PRIMARY KEY ("id_recuperacion")
);

CREATE INDEX "recuperacion_password_id_usuario_fecha_creacion_idx"
    ON "recuperacion_password"("id_usuario", "fecha_creacion");

ALTER TABLE "recuperacion_password"
    ADD CONSTRAINT "recuperacion_password_id_usuario_fkey"
    FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario")
    ON DELETE RESTRICT ON UPDATE CASCADE;
