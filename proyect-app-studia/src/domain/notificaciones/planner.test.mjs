import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  expiryWarningKey,
  EXPIRY_WARNING_LEAD_HOURS,
  planReminders,
  planStatusChanges,
  reminderKey,
  REMINDER_LEAD_MINUTES,
  snapshotStatuses,
} from './planner.ts';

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
const at = (iso) => Date.parse(iso);

describe('recordatorios', () => {
  it('deja un recordatorio discreto antes de cada tutoría confirmada futura', () => {
    const [r] = planReminders([session()], at('2026-03-09T10:00:00.000Z'));
    assert.equal(r.key, reminderKey('s1'));
    assert.equal(r.soft, true);
    assert.equal(Date.parse(r.at), at('2026-03-10T15:00:00.000Z') - REMINDER_LEAD_MINUTES * 60_000);
    assert.equal(r.title, 'Recordatorio de tutoría');
    assert.match(r.body, /Cálculo con Tutora a las \d{2}:\d{2}/);
    assert.doesNotMatch(r.title + r.body, /minutos|faltan/i);
  });

  it('nombra a la contraparte según el rol', () => {
    const [r] = planReminders([session({ myRole: 'tutor' })], at('2026-03-09T10:00:00.000Z'));
    assert.match(r.body, /con Tutee/);
  });

  it('no programa si ya pasó la hora del recordatorio ni si no está confirmada', () => {
    assert.deepEqual(planReminders([session()], at('2026-03-10T14:30:00.000Z')), []);
    assert.deepEqual(planReminders([session({ status: 'pendiente' }), session({ id: 's2', status: 'cancelada' })], at('2026-03-09T10:00:00.000Z')), []);
  });
});

describe('solicitudes por vencer (RF18, BR03)', () => {
  // createdAt = 2026-03-01T10:00Z -> vence 2026-03-02T10:00Z (24 h) -> aviso 3 h antes: 07:00Z
  const pend = (over = {}) => session({ status: 'pendiente', myRole: 'tutor', ...over });

  it('programa un aviso al tutor antes de que venza la solicitud pendiente', () => {
    const [w] = planReminders([pend()], at('2026-03-01T12:00:00.000Z'));
    assert.equal(w.key, expiryWarningKey('s1'));
    assert.equal(Date.parse(w.at), at('2026-03-02T10:00:00.000Z') - EXPIRY_WARNING_LEAD_HOURS * 3_600_000);
    assert.equal(w.title, 'Solicitud por vencer');
    assert.match(w.body, /Tutee espera tu respuesta sobre Cálculo/);
    assert.notEqual(w.soft, true);
  });

  it('no avisa al tutee, ni si la hora del aviso ya pasó, ni si ya no está pendiente', () => {
    assert.deepEqual(planReminders([pend({ myRole: 'tutee' })], at('2026-03-01T12:00:00.000Z')), []);
    assert.deepEqual(planReminders([pend()], at('2026-03-02T08:00:00.000Z')), []);
    assert.deepEqual(planReminders([pend({ status: 'confirmada', startsAt: '2026-03-01T11:00:00.000Z' })], at('2026-03-01T12:00:00.000Z')), []);
  });

  it('usa la misma familia de claves que los recordatorios para poder cancelarlos al cerrar sesión', () => {
    assert.ok(expiryWarningKey('s1').startsWith(reminderKey('').slice(0, 'recordatorio:'.length)));
  });
});

describe('cambios de estado', () => {
  const changes = (before, after) => planStatusChanges(snapshotStatuses(before), after);

  it('el tutee se entera de que aceptaron o rechazaron su solicitud', () => {
    const pend = session({ status: 'pendiente' });
    const [ok] = changes([pend], [{ ...pend, status: 'confirmada' }]);
    assert.equal(ok.title, 'Tutoría confirmada');
    assert.match(ok.body, /para el .*\d{2}:\d{2}/);
    assert.match(changes([pend], [{ ...pend, status: 'rechazada' }])[0].title, /rechazada/);
  });

  it('el tutor se entera de una solicitud nueva, pero el tutee no de la suya', () => {
    const pend = session({ status: 'pendiente' });
    assert.equal(changes([], [{ ...pend, myRole: 'tutor' }]).length, 1);
    assert.equal(changes([], [pend]).length, 0);
  });

  it('avisa cuando hay que declarar el resultado y cuando hay conflicto', () => {
    const s = session();
    assert.match(changes([s], [{ ...s, status: 'pendiente_cierre' }])[0].title, /Declara/);
    const c = session({ status: 'pendiente_cierre' });
    assert.match(changes([c], [{ ...c, status: 'en_conflicto' }])[0].title, /revisión/);
  });

  it('al completarse invita a calificar solo si aún no calificó', () => {
    const c = session({ status: 'pendiente_cierre' });
    assert.match(changes([c], [{ ...c, status: 'completada' }])[0].body, /calificarla/);
    assert.doesNotMatch(changes([c], [{ ...c, status: 'completada', myRating: 5 }])[0].body, /calificarla/);
  });

  it('quien retira su solicitud pendiente no recibe aviso, pero el tutor sí', () => {
    const pend = session({ status: 'pendiente' });
    assert.equal(changes([pend], [{ ...pend, status: 'cancelada' }]).length, 0);
    const asTutor = { ...pend, myRole: 'tutor' };
    assert.equal(changes([asTutor], [{ ...asTutor, status: 'cancelada' }]).length, 1);
  });

  it('no avisa si el estado no cambió', () => {
    const s = session();
    assert.deepEqual(changes([s], [s]), []);
  });
});
