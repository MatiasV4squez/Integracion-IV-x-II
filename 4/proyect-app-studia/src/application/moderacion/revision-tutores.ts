import type { CatalogoRepository, ReputacionRepository, UsuariosRepository } from '@/application/ports/repositories';
import { estaEnRevision, ordenarRevision, type ReputacionTutor, type TutorEnRevision } from '@/domain/moderacion/revision-tutores';

/** Consultas de reputación simultáneas como máximo, para no saturar el Gateway. */
const CONCURRENCIA = 6;

async function enLotes<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const trabajador = async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, trabajador));
  return out;
}

export type ResultadoRevision = { tutores: TutorEnRevision[]; revisados: number };

/**
 * Tutores en revisión (RF25). Como materias-tutores no los lista, se recorren los tutores habilitados de cada
 * materia del catálogo, se consulta la reputación de cada uno y se dejan los marcados `EN_REVISION`.
 */
export function createRevisionTutoresUseCases(deps: { catalogo: CatalogoRepository; reputacion: ReputacionRepository; usuarios: UsuariosRepository }) {
  return {
    async tutoresEnRevision(signal?: AbortSignal): Promise<ResultadoRevision> {
      const materias = await deps.catalogo.listar(signal);
      const porTutor = new Map<string, string[]>();
      const listas = await Promise.all(materias.map((m) => deps.reputacion.tutoresDeMateria(m.id, signal)));
      listas.forEach((ids, i) => {
        for (const id of ids) porTutor.set(id, [...(porTutor.get(id) ?? []), materias[i].name]);
      });

      const ids = [...porTutor.keys()];
      const reputaciones: ReputacionTutor[] = await enLotes(ids, CONCURRENCIA, (id) => deps.reputacion.reputacion(id, signal));
      const marcados = reputaciones.filter(estaEnRevision);
      const personas = await deps.usuarios.datosPublicos(marcados.map((r) => r.idTutor), signal);

      return {
        revisados: ids.length,
        tutores: ordenarRevision(
          marcados.map((r) => ({ ...r, nombre: personas.get(r.idTutor)?.nombre ?? `Usuario #${r.idTutor}`, materias: porTutor.get(r.idTutor) ?? [] })),
        ),
      };
    },
  };
}

export type RevisionTutoresUseCases = ReturnType<typeof createRevisionTutoresUseCases>;
