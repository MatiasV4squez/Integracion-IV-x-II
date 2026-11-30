-- Asignaturas de interés del perfil propio (IDs de materias-tutores).
ALTER TABLE "usuario"
  ADD COLUMN "asignaturas_interes" BIGINT[] NOT NULL DEFAULT ARRAY[]::BIGINT[];
