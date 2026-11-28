import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildAttendancePayload, parseAttendancePayload, scanCounterpartQr, sessionCode } from './attendance-qr.ts';

const START = '2026-03-10T15:00:00.000Z';
const END = '2026-03-10T16:00:00.000Z';

function session(over = {}) {
  return {
    id: 's1',
    subject: { code: 'MAT1', name: 'Cálculo' },
    tutor: { id: 't1', name: 'Tutora', reputation: null, ratingsCount: 0 },
    tutee: { id: 'e1', name: 'Tutee' },
    myRole: 'tutee',
    status: 'confirmada',
    createdAt: '2026-03-01T10:00:00.000Z',
    startsAt: START,
    endsAt: END,
    materials: [],
    events: [{ status: 'confirmada', at: '2026-03-02T10:00:00.000Z' }],
    ...over,
  };
}
const state = (s, clock = '2026-03-10T14:50:00.000Z') => ({ sessions: [s], clock, reserved: {} });

describe('QR de asistencia: contenido', () => {
  it('lo que se genera se puede leer de vuelta', () => {
    const raw = buildAttendancePayload('s1', 'tutor');
    assert.deepEqual(parseAttendancePayload(raw), { sessionId: 's1', role: 'tutor' });
  });

  it('ids con caracteres especiales sobreviven al ida y vuelta', () => {
    const raw = buildAttendancePayload('a|b:c d', 'tutee');
    assert.deepEqual(parseAttendancePayload(raw), { sessionId: 'a|b:c d', role: 'tutee' });
  });

  it('rechaza textos ajenos, manipulados o incompletos', () => {
    const raw = buildAttendancePayload('s1', 'tutor');
    assert.equal(parseAttendancePayload('https://ejemplo.cl'), null);
    assert.equal(parseAttendancePayload(''), null);
    assert.equal(parseAttendancePayload(raw.replace('s1', 's2')), null);
    assert.equal(parseAttendancePayload(raw.replace('|tutor|', '|tutee|')), null);
    assert.equal(parseAttendancePayload(raw.replace('|1|', '|2|')), null);
  });

  it('el código visible es estable por sesión', () => {
    assert.equal(sessionCode('s1'), sessionCode('s1'));
    assert.notEqual(sessionCode('s1'), sessionCode('s2'));
  });
});

describe('QR de asistencia: escaneo de la contraparte', () => {
  const theirQr = buildAttendancePayload('s1', 'tutor');

  it('registra la asistencia de ambos', () => {
    const res = scanCounterpartQr(state(session()), 's1', theirQr);
    assert.equal(res.ok, true);
    assert.ok(res.session.attendance.mine);
    assert.ok(res.session.attendance.theirs);
  });

  it('solo completa lo que falta si ya había una asistencia registrada', () => {
    const mine = '2026-03-10T14:55:00.000Z';
    const res = scanCounterpartQr(state(session({ attendance: { mine } })), 's1', theirQr);
    assert.equal(res.ok, true);
    assert.equal(res.session.attendance.mine, mine);
    assert.ok(res.session.attendance.theirs);
  });

  it('no acepta tu propio QR', () => {
    const res = scanCounterpartQr(state(session()), 's1', buildAttendancePayload('s1', 'tutee'));
    assert.equal(res.ok, false);
    assert.match(res.error, /propio QR/);
  });

  it('no acepta el QR de otra sesión ni textos que no son QR de Studia', () => {
    assert.match(scanCounterpartQr(state(session()), 's1', buildAttendancePayload('s2', 'tutor')).error, /otra sesión/);
    assert.match(scanCounterpartQr(state(session()), 's1', 'hola').error, /no es un QR de asistencia/);
  });

  it('respeta la ventana de check-in y el estado de la sesión', () => {
    assert.match(scanCounterpartQr(state(session(), '2026-03-10T10:00:00.000Z'), 's1', theirQr).error, /check-in/);
    assert.match(scanCounterpartQr(state(session({ status: 'pendiente' })), 's1', theirQr).error, /confirmadas/);
  });

  it('avisa si ya estaba todo registrado', () => {
    const attendance = { mine: '2026-03-10T14:55:00.000Z', theirs: '2026-03-10T14:56:00.000Z' };
    assert.match(scanCounterpartQr(state(session({ attendance })), 's1', theirQr).error, /ya estaba/);
  });
});
