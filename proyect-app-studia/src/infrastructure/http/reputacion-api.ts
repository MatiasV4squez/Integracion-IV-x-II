import type { ReputacionRepository } from '@/application/ports/repositories';
import { ESTADOS_REPUTACION, type ReputacionTutor } from '@/domain/moderacion/revision-tutores';

import { api, SERVICIOS } from './http-client';

/** materias-tutores acepta `limit` hasta 100. */
const LIMITE = 100;
/** Tope de páginas por materia (10 000 tutores), para no quedar en un bucle si el servidor responde mal. */
const MAX_PAGINAS = 100;

type Id = string | number;
type PaginaTutoresApi = { items: { idTutor: Id }[]; page: number; totalPages: number };
type ReputacionApi = { idTutor: Id; cantidadCalificaciones: number; promedio: number | null; estado: string };

/**
 * Adaptador del puerto ReputacionRepository (materias-tutores):
 *   GET /tutores?materiaId=&page=&limit=   → tutores habilitados (vigentes) de una materia
 *   GET /tutores/:idTutor/reputacion       → { idTutor, cantidadCalificaciones, promedio, estado }
 * El micro no expone un listado de tutores EN_REVISION (la web lo pide a `/tutores/en-revision`, que hoy responde 404).
 */
export function createHttpReputacionRepository(): ReputacionRepository {
  return {
    async tutoresDeMateria(idMateria, signal) {
      const ids: string[] = [];
      for (let page = 1; page <= MAX_PAGINAS; page++) {
        const res = await api.get<PaginaTutoresApi>(`${SERVICIOS.materias}/tutores`, { materiaId: idMateria, page, limit: LIMITE }, signal);
        ids.push(...res.items.map((t) => String(t.idTutor)));
        if (page >= res.totalPages) break;
      }
      return ids;
    },

    async reputacion(idTutor, signal) {
      const r = await api.get<ReputacionApi>(`${SERVICIOS.materias}/tutores/${encodeURIComponent(idTutor)}/reputacion`, undefined, signal);
      const estado = ESTADOS_REPUTACION.find((e) => e === r.estado.trim().toUpperCase()) ?? 'ACTIVO';
      return { idTutor: String(r.idTutor), cantidadCalificaciones: r.cantidadCalificaciones, promedio: r.promedio, estado } satisfies ReputacionTutor;
    },
  };
}
