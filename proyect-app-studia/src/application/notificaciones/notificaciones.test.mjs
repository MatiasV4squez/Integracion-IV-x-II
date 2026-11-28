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
