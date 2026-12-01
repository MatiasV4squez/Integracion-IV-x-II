import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createNotificacionesService } from './notificaciones.ts';

function fakeNotifier({ granted = true } = {}) {
  const scheduled = new Map();
  const shown = [];
  return {
    scheduled,
    shown,
    hasPermission: async () => granted,
    ensurePermission: async () => granted,
    schedule: async (n) => {
      if (n.at) scheduled.set(n.key, n.at);
      else shown.push(n);
    },
    listScheduled: async (prefix) => [...scheduled.keys()].filter((k) => k.startsWith(prefix)),
    cancel: async (key) => void scheduled.delete(key),
    onOpen: () => () => undefined,
  };
}

function session(over = {}) {
  return {
    id: 's1',
    subject: { code: 'MAT1', name: 'Cálculo' },
    tutor: { id: 't1', name: 'Tutora', reputation: null, ratingsCount: 0 },
    tutee: { id: 'e1', name: 'Tutee' },
    myRole: 'tutee',
    status: 'confirmada',
    createdAt: '2026-03-01T10:00:00.000Z',
    startsAt: '2026-03-10T15:00:00.000Z',
    endsAt: '2026-03-10T16:00:00.000Z',
    materials: [],
    events: [],
    ...over,
  };
}
const NOW = Date.parse('2026-03-09T10:00:00.000Z');
const setup = (opts) => {
  const notifier = fakeNotifier(opts);
  return { notifier, service: createNotificacionesService({ notifier, now: () => NOW }) };
};
const on = (sessions) => ({ sessions, enabled: true, ready: true });

describe('servicio de notificaciones', () => {
  it('programa el recordatorio y lo quita cuando la sesión deja de estar confirmada', async () => {
    const { notifier, service } = setup();
    await service.sync(on([session()]));
    assert.equal(notifier.scheduled.size, 1);
    await service.sync(on([session({ status: 'cancelada' })]));
    assert.equal(notifier.scheduled.size, 0);
  });

  it('la primera carga no genera avisos de cambio; los cambios posteriores sí', async () => {
    const { notifier, service } = setup();
    await service.sync(on([session({ status: 'pendiente' })]));
    assert.equal(notifier.shown.length, 0);
    await service.sync(on([session()]));
    assert.equal(notifier.shown.length, 1);
    assert.equal(notifier.shown[0].title, 'Tutoría confirmada');
  });

  it('no deja nada programado al desactivar la preferencia ni al cerrar sesión', async () => {
    const { notifier, service } = setup();
    await service.sync(on([session()]));
    await service.sync({ sessions: [session()], enabled: false, ready: true });
    assert.equal(notifier.scheduled.size, 0);
    await service.sync(on([session()]));
    assert.equal(notifier.scheduled.size, 1);
    await service.sync({ sessions: [], enabled: true, ready: false });
    assert.equal(notifier.scheduled.size, 0);
  });

  it('tras cerrar sesión, la siguiente carga vuelve a ser un punto de partida sin avisos', async () => {
    const { notifier, service } = setup();
    await service.sync({ sessions: [], enabled: true, ready: false });
    await service.sync(on([session({ status: 'pendiente', myRole: 'tutor' })]));
    assert.equal(notifier.shown.length, 0);
  });

  it('sin permiso del sistema no programa ni muestra nada', async () => {
    const { notifier, service } = setup({ granted: false });
    await service.sync(on([session()]));
    assert.equal(notifier.scheduled.size, 0);
  });

  it('un fallo del notificador no rompe las siguientes sincronizaciones', async () => {
    const notifier = fakeNotifier();
    let fail = true;
    const original = notifier.schedule;
    notifier.schedule = async (n) => {
      if (fail) throw new Error('boom');
      return original(n);
    };
    const service = createNotificacionesService({ notifier, now: () => NOW });
    await service.sync(on([session()]));
    fail = false;
    await service.sync(on([session()]));
    assert.equal(notifier.scheduled.size, 1);
  });
});

describe('avisos guardados por el servidor', () => {
  function setupServidor(avisos, { granted = true } = {}) {
    const notifier = fakeNotifier({ granted });
    const guardado = new Map();
    const service = createNotificacionesService({
      notifier,
      now: () => NOW,
      avisosServidor: { recientes: async () => avisos },
      ultimoAviso: { leer: async (u) => guardado.get(u) ?? null, guardar: async (u, id) => void guardado.set(u, id) },
    });
    return { notifier, service, guardado };
  }
  const aviso = (id, tipo = 'CONFLICTO_RESUELTO') => ({ id, tipo, mensaje: `Mensaje ${id}`, creadoEn: '2026-03-09T09:00:00.000Z' });

  it('la primera vez solo marca el punto de partida, sin mostrar el historial', async () => {
    const { notifier, service, guardado } = setupServidor([aviso('5'), aviso('3')]);
    await service.syncServidor({ userId: 'u1', enabled: true });
    assert.equal(notifier.shown.length, 0);
    assert.equal(guardado.get('u1'), '5');
  });

  it('muestra solo los avisos nuevos, del más antiguo al más nuevo, y no los repite', async () => {
    const avisos = [aviso('5')];
    const { notifier, service, guardado } = setupServidor(avisos);
    guardado.set('u1', '5');
    avisos.unshift(aviso('7', 'CONFLICTO_DETECTADO'), aviso('6'));
    await service.syncServidor({ userId: 'u1', enabled: true });
    assert.deepEqual(notifier.shown.map((n) => n.key), ['servidor:6', 'servidor:7']);
    assert.equal(notifier.shown[1].title, 'Sesión en revisión');
    await service.syncServidor({ userId: 'u1', enabled: true });
    assert.equal(notifier.shown.length, 2);
  });

  it('sin sesión o con la preferencia apagada no consulta nada', async () => {
    const { notifier, service, guardado } = setupServidor([aviso('9')]);
    await service.syncServidor({ userId: null, enabled: true });
    await service.syncServidor({ userId: 'u1', enabled: false });
    assert.equal(guardado.size, 0);
    assert.equal(notifier.shown.length, 0);
  });

  it('el aviso de prueba se programa en unos segundos y respeta el permiso', async () => {
    const { notifier, service } = setupServidor([]);
    assert.equal(await service.probar(), true);
    assert.equal(notifier.scheduled.get('prueba'), new Date(NOW + 5000).toISOString());
    assert.equal(await setupServidor([], { granted: false }).service.probar(), false);
  });
});

describe('avisos del administrador (syncAdmin)', () => {

  function crear() {
    const programados = [];
    const guardado = new Map();
    const service = createNotificacionesService({
      notifier: {
        hasPermission: async () => true,
        ensurePermission: async () => true,
        schedule: async (i) => void programados.push(i),
        listScheduled: async () => [],
        cancel: async () => undefined,
        onOpen: () => () => undefined,
      },
      pendientesAdmin: { leer: async (u) => guardado.get(u) ?? null, guardar: async (u, p) => void guardado.set(u, p) },
    });
    return { service, programados };
  }

  it('la primera revisión no avisa; la siguiente avisa lo nuevo', async () => {
    const { service, programados } = crear();
    let actual = { postulaciones: ['1'], reportes: [], conflictos: [] };
    const consultar = async () => actual;
    await service.syncAdmin({ userId: '1', enabled: true, consultar });
    assert.equal(programados.length, 0);
    actual = { postulaciones: ['1', '2'], reportes: ['9'], conflictos: [] };
    await service.syncAdmin({ userId: '1', enabled: true, consultar });
    assert.deepEqual(programados.map((p) => p.ruta), ['/admin/postulaciones', '/admin/reportes']);
  });

  it('con las notificaciones desactivadas no consulta ni avisa', async () => {
    const { service, programados } = crear();
    let consultas = 0;
    await service.syncAdmin({ userId: '1', enabled: false, consultar: async () => (consultas++, { postulaciones: [], reportes: [], conflictos: [] }) });
    assert.equal(consultas, 0);
    assert.equal(programados.length, 0);
  });
});
