import type { AccountRole } from '@/domain/auth/auth';

/**
 * Modo con el que se usa la app. Un usuario con rol Tutor puede alternar entre Tutee y Tutor (RF03); una cuenta
 * administradora entra siempre al modo Administrador (como en la web).
 */
export type ActiveRole = 'tutee' | 'tutor' | 'admin';
export type TabName = 'index' | 'buscar' | 'historial' | 'perfil';
export type RouteGroup = 'public' | 'authenticated' | 'tutor' | 'admin';

export const ROUTES = {
  login: '/login',
  registro: '/registro',
  home: '/',
  buscar: '/buscar',
  historial: '/historial',
  detalleSesion: '/detalle-sesion',
  publicarDisponibilidad: '/publicar-disponibilidad',
  postulacionTutor: '/postulacion-tutor',
  adminPanel: '/admin',
  adminPostulaciones: '/admin/postulaciones',
  adminReportes: '/admin/reportes',
  adminConflictos: '/admin/conflictos',
  adminCuentas: '/admin/cuentas',
  adminTutoresRevision: '/admin/tutores-revision',
  verificarCuenta: '/verificar-cuenta',
  recuperarPassword: '/recuperar-password',
  tutorMisTutorias: '/tutor/mis-tutorias',
  tutorPerfil: '/tutor/[id]',
  tutorTutoria: '/tutor/tutoria/[id]',
} as const;

export function hasRole(roles: readonly AccountRole[], role: AccountRole): boolean {
  return roles.includes(role);
}

export function canBeTutor(roles: readonly AccountRole[]): boolean {
  return hasRole(roles, 'tutor');
}

export function isAdmin(roles: readonly AccountRole[]): boolean {
  return hasRole(roles, 'admin');
}

/** Modo activo: el administrador siempre en su modo; solo es Tutor si lo pidió Y tiene ese rol. */
export function getActiveRole(roles: readonly AccountRole[], tutorMode: boolean): ActiveRole {
  if (isAdmin(roles)) return 'admin';
  return tutorMode && canBeTutor(roles) ? 'tutor' : 'tutee';
}

/** Pestañas visibles: el Tutor no busca tutores, los publica; el administrador tiene su panel en Inicio. */
export function getVisibleTabs(role: ActiveRole): TabName[] {
  if (role === 'admin') return ['index', 'buscar', 'perfil'];
  return role === 'tutor' ? ['index', 'historial', 'perfil'] : ['index', 'buscar', 'historial', 'perfil'];
}

/** ¿Puede entrar al grupo de rutas? Sirve para los `Stack.Protected` del layout raíz. */
export function canAccess(group: RouteGroup, session: { isAuthenticated: boolean; roles: readonly AccountRole[] }): boolean {
  if (group === 'public') return !session.isAuthenticated;
  if (group === 'authenticated') return session.isAuthenticated;
  if (group === 'admin') return session.isAuthenticated && isAdmin(session.roles);
  return session.isAuthenticated && canBeTutor(session.roles);
}
