/**
 * Reputación de tutores (BR07, BR08, CA09). materias-tutores marca `EN_REVISION` a un tutor cuando, desde tres
 * calificaciones, su promedio queda estrictamente bajo 2,5. La marca se conserva aunque el promedio suba después:
 * queda a la espera de la evaluación del administrador.
 */
export const ESTADOS_REPUTACION = ['ACTIVO', 'EN_REVISION'] as const;
export type EstadoReputacion = (typeof ESTADOS_REPUTACION)[number];

export const REVISION = { MIN_CALIFICACIONES: 3, UMBRAL_PROMEDIO: 2.5 } as const;

export type ReputacionTutor = {
  idTutor: string;
  cantidadCalificaciones: number;
  /** null mientras no tenga calificaciones. */
  promedio: number | null;
  estado: EstadoReputacion;
};

export type TutorEnRevision = ReputacionTutor & { nombre: string; materias: string[] };

export const estaEnRevision = (r: Pick<ReputacionTutor, 'estado'>) => r.estado === 'EN_REVISION';

/** Primero los de peor promedio; a igual promedio, los que tienen más calificaciones. */
export function ordenarRevision<T extends ReputacionTutor>(lista: T[]): T[] {
  return [...lista].sort(
    (a, b) => (a.promedio ?? Infinity) - (b.promedio ?? Infinity) || b.cantidadCalificaciones - a.cantidadCalificaciones,
  );
}

/** "2,3 de 5" o "Sin calificaciones". */
export function formatoPromedio(promedio: number | null): string {
  return promedio === null ? 'Sin calificaciones' : `${promedio.toFixed(1).replace('.', ',')} de 5`;
}
