/**
 * Avisos del administrador: compara lo que está pendiente ahora (postulaciones, reportes y conflictos) con lo que
 * ya se le avisó, y arma una notificación por categoría con los elementos nuevos. Al tocarla se abre la pantalla
 * correspondiente. La primera vez por usuario solo se guarda el punto de partida (no avisa lo que ya existía).
 */
import type { NotificationIntent } from './planner';

export const CATEGORIAS_ADMIN = ['postulaciones', 'reportes', 'conflictos'] as const;
export type CategoriaAdmin = (typeof CATEGORIAS_ADMIN)[number];

/** IDs pendientes de revisión por categoría. */
export type PendientesAdmin = Record<CategoriaAdmin, string[]>;

export const ADMIN_PREFIX = 'admin:';

const TEXTOS: Record<CategoriaAdmin, { titulo: string; uno: string; varios: (n: number) => string; ruta: string }> = {
  postulaciones: {
    titulo: 'Nueva postulación a tutor',
    uno: 'Un estudiante postuló como tutor. Revisa su certificado.',
    varios: (n) => `${n} estudiantes postularon como tutor. Revisa sus certificados.`,
    ruta: '/admin/postulaciones',
  },
  reportes: {
    titulo: 'Nuevo reporte de conducta',
    uno: 'Hay un reporte nuevo esperando tu revisión.',
    varios: (n) => `Hay ${n} reportes nuevos esperando tu revisión.`,
    ruta: '/admin/reportes',
  },
  conflictos: {
    titulo: 'Sesión en conflicto',
    uno: 'Las declaraciones de una sesión no coinciden. Decide el resultado.',
    varios: (n) => `Las declaraciones de ${n} sesiones no coinciden. Decide el resultado.`,
    ruta: '/admin/conflictos',
  },
};

export function planAvisosAdmin(actual: PendientesAdmin, vistos: PendientesAdmin | null): NotificationIntent[] {
  if (!vistos) return [];
  return CATEGORIAS_ADMIN.flatMap((c) => {
    const conocidos = new Set(vistos[c] ?? []);
    const nuevos = actual[c].filter((id) => !conocidos.has(id));
    if (nuevos.length === 0) return [];
    const t = TEXTOS[c];
    return [
      {
        key: `${ADMIN_PREFIX}${c}:${[...nuevos].sort().join(',')}`,
        sessionId: '',
        ruta: t.ruta,
        title: t.titulo,
        body: nuevos.length === 1 ? t.uno : t.varios(nuevos.length),
      },
    ];
  });
}

/**
 * Lo que queda como "ya avisado": lo pendiente ahora. Lo resuelto sale de la lista, y si algo vuelve a quedar
 * pendiente (por ejemplo, un nuevo conflicto en la misma sesión) se avisa otra vez.
 */
export const vistosAdmin = (actual: PendientesAdmin): PendientesAdmin => ({
  postulaciones: [...actual.postulaciones],
  reportes: [...actual.reportes],
  conflictos: [...actual.conflictos],
});
