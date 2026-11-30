export const PERFIL_REPOSITORY = Symbol('PERFIL_REPOSITORY');

export const LIMITES_PERFIL = {
  nombre: 150,
  carrera: 150,
  biografia: 1000,
  semestreMinimo: 1,
  semestreMaximo: 14,
  asignaturasInteres: 10,
} as const;

export interface PerfilUsuario {
  id: string;
  nombre: string;
  correo_institucional: string;
  carrera: string | null;
  semestre_actual: number | null;
  biografia: string | null;
  asignaturas_interes: string[];
}

// Solo los campos presentes se modifican; null borra un dato opcional.
export interface CambiosPerfil {
  nombre?: string;
  carrera?: string | null;
  semestre_actual?: number | null;
  biografia?: string | null;
  asignaturas_interes?: string[];
}

export interface PerfilRepository {
  obtener(idUsuario: bigint): Promise<PerfilUsuario | null>;
  actualizar(
    idUsuario: bigint,
    cambios: CambiosPerfil,
  ): Promise<PerfilUsuario | null>;
}
