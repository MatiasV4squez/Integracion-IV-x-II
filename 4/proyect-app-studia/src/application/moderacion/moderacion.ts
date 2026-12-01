import type { ModeracionRepository, UsuariosRepository } from '@/application/ports/repositories';
import {
  cuentasDesdeReportes,
  ESTADOS_REPORTE_LISTA,
  estaPendiente,
  suspensionVigente,
  validarMotivoConflicto,
  validarResolucion,
  type AccionReporte,
  type CuentaSuspendida,
  type EstadoReporte,
  type Reporte,
  type ResumenModeracion,
  type SesionEnConflicto,
} from '@/domain/moderacion/moderacion';
import type { ClosureResult } from '@/domain/sesiones/session';
import type { Page } from '@/shared/pagination';

/** Tamaño de página de los listados del administrador. */
export const PAGINA_REPORTES = 20;
/** Tope de páginas al reunir todas las suspensiones (100 reportes por página). */
const MAX_PAGINAS_SUSPENSIONES = 10;

/** Casos de uso del administrador sobre reportes, cuentas suspendidas y sesiones en conflicto. */
export function createModeracionUseCases(deps: { moderacion: ModeracionRepository; usuarios: UsuariosRepository }) {
  const nombres = async (ids: string[], signal?: AbortSignal) => {
    const personas = await deps.usuarios.datosPublicos(ids, signal);
    return (id: string) => personas.get(id)?.nombre ?? `Usuario #${id}`;
  };

  const conNombres = async (lista: Reporte[], signal?: AbortSignal): Promise<Reporte[]> => {
    const nombreDe = await nombres(lista.flatMap((r) => [r.idReportador, r.idUsuarioReportado]), signal);
    return lista.map((r) => ({ ...r, nombreReportador: nombreDe(r.idReportador), nombreReportado: nombreDe(r.idUsuarioReportado) }));
  };

  return {
    /** Una página de reportes (filtrada por estado si se indica) con el nombre de ambas partes. */
    async reportes(estado: EstadoReporte | undefined, pagina: number, signal?: AbortSignal): Promise<Page<Reporte>> {
      const res = await deps.moderacion.reportes({ estado, pagina, limite: PAGINA_REPORTES }, signal);
      return {
        items: await conNombres(res.reportes, signal),
        page: res.pagina,
        pageSize: PAGINA_REPORTES,
        total: res.total,
        hasMore: res.pagina < res.totalPaginas,
      };
    },

    /** Métricas del panel: total por estado (se pide `limite=1` y se lee `paginacion.total`) y conflictos abiertos. */
    async resumen(signal?: AbortSignal): Promise<ResumenModeracion> {
      const [conteos, conflictos] = await Promise.all([
        Promise.all(ESTADOS_REPORTE_LISTA.map((estado) => deps.moderacion.reportes({ estado, pagina: 1, limite: 1 }, signal).then((p) => p.total))),
        deps.moderacion.conflictos(signal),
      ]);
      const reportesPorEstado = Object.fromEntries(ESTADOS_REPORTE_LISTA.map((e, i) => [e, conteos[i]])) as Record<EstadoReporte, number>;
      return { reportesPorEstado, totalReportes: conteos.reduce((a, b) => a + b, 0), conflictos: conflictos.length };
    },

    resolverReporte(reporte: Reporte, accion: AccionReporte, comentario: string): Promise<Reporte> {
      if (!estaPendiente(reporte)) return Promise.reject(new Error('Este reporte ya fue resuelto.'));
      const problema = validarResolucion(accion, comentario);
      if (problema) return Promise.reject(new Error(problema));
      return deps.moderacion.resolverReporte(reporte.idReporte, accion, comentario.trim());
    },

    /** Cuentas con suspensión vigente: reportes SUSPENDIDO sin reactivar, una fila por usuario. */
    async cuentasSuspendidas(signal?: AbortSignal): Promise<CuentaSuspendida[]> {
      const suspendidos: Reporte[] = [];
      for (let pagina = 1; pagina <= MAX_PAGINAS_SUSPENSIONES; pagina++) {
        const res = await deps.moderacion.reportes({ estado: 'SUSPENDIDO', pagina, limite: 100 }, signal);
        suspendidos.push(...res.reportes.filter(suspensionVigente));
        if (pagina >= res.totalPaginas) break;
      }
      return cuentasDesdeReportes(await conNombres(suspendidos, signal));
    },

    reactivarCuenta: (cuenta: CuentaSuspendida) => deps.moderacion.reactivarSuspension(cuenta.idReporte),

    /** Sesiones en conflicto con el nombre de tutor y tutee. */
    async conflictos(signal?: AbortSignal): Promise<SesionEnConflicto[]> {
      const lista = await deps.moderacion.conflictos(signal);
      const nombreDe = await nombres(lista.flatMap((s) => [s.idTutor, s.idTutee]), signal);
      return lista.map((s) => ({ ...s, nombreTutor: nombreDe(s.idTutor), nombreTutee: nombreDe(s.idTutee) }));
    },

    resolverConflicto(idSesion: string, resultado: ClosureResult, motivo: string): Promise<void> {
      const problema = validarMotivoConflicto(motivo);
      if (problema) return Promise.reject(new Error(problema));
      return deps.moderacion.resolverConflicto(idSesion, resultado, motivo.trim());
    },
  };
}

export type ModeracionUseCases = ReturnType<typeof createModeracionUseCases>;
