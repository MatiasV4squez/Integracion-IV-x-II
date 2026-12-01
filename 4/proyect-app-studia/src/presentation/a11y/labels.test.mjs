import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  capacityA11yLabel,
  fieldA11yHint,
  fieldA11yLabel,
  materialA11yLabel,
  noticeA11yLabel,
  passwordToggleA11yLabel,
  ratingA11yLabel,
  sessionCardA11yLabel,
  starA11yLabel,
  statusA11yLabel,
  tutoriaCardA11yLabel,
} from './labels.ts';
import { STATUS_META } from '../constants/session-status.ts';
import { formatDate, formatTimeRange } from '../../shared/format.ts';

const session = (over = {}) => ({
  id: 's1',
  subject: { code: 'INF1210', name: 'Programación III' },
  tutor: { id: 't1', name: 'Ana Rojas', reputation: 4.5, ratingsCount: 3 },
  tutee: { id: 'e1', name: 'Luis Pérez' },
  myRole: 'tutee',
  status: 'pendiente_cierre',
  createdAt: '2026-11-20T12:00:00.000Z',
  startsAt: '2026-11-30T13:00:00.000Z',
  endsAt: '2026-11-30T14:00:00.000Z',
  materials: [],
  events: [],
  ...over,
});

describe('etiquetas accesibles: tarjeta de sesión', () => {
  it('anuncia materia, contraparte, fecha, horario y el estado legible (no el código interno)', () => {
    const s = session();
    const label = sessionCardA11yLabel(s);
    assert.equal(
      label,
      `Sesión de Programación III, tutor Ana Rojas, ${formatDate(s.startsAt)}, ${formatTimeRange(s.startsAt, s.endsAt)}, Estado: Pendiente de cierre`,
    );
    assert.doesNotMatch(label, /pendiente_cierre/);
  });

  it('desde el rol tutor, la contraparte es el estudiante', () => {
    assert.match(sessionCardA11yLabel(session({ myRole: 'tutor' })), /tutee Luis Pérez/);
  });

  it('completada: dice la calificación propia o que falta calificar', () => {
    assert.match(sessionCardA11yLabel(session({ status: 'completada', myRating: 4 })), /tu calificación 4 de 5 estrellas$/);
    assert.match(sessionCardA11yLabel(session({ status: 'completada' })), /sin calificar$/);
  });

  it('menciona los materiales adjuntos', () => {
    const material = { id: 'm1', title: 'Guía 1', kind: 'guia', meta: 'PDF', uploadedBy: 'Ana' };
    assert.match(sessionCardA11yLabel(session({ materials: [material, { ...material, id: 'm2' }] })), /2 materiales$/);
  });

  it('todos los estados tienen un texto legible', () => {
    for (const status of Object.keys(STATUS_META)) {
      assert.match(sessionCardA11yLabel(session({ status })), new RegExp(`Estado: ${STATUS_META[status].label}`), status);
    }
  });
});

describe('etiquetas accesibles: otros componentes', () => {
  it('tarjeta de tutoría', () => {
    const t = { id: '1', studentName: 'Luis', subject: 'Cálculo', date: 'Lun 30', time: '10:00', modality: 'Presencial', location: 'Sala 1', status: 'confirmada', notes: '' };
    assert.equal(tutoriaCardA11yLabel(t), 'Tutoría con Luis, Cálculo, Lun 30, 10:00, Presencial, Estado: Confirmada');
  });

  it('material: tipo y título, sin el emoji del ícono', () => {
    const label = materialA11yLabel({ id: 'm', title: 'Derivadas', kind: 'ejercicios', meta: 'PDF · 2 MB', uploadedBy: 'Ana' });
    assert.equal(label, 'Ejercicios: Derivadas, PDF · 2 MB, subido por Ana');
  });

  it('calificación: valor de 1 a 5, y "Sin calificación" si no es válido', () => {
    assert.equal(ratingA11yLabel(3), '3 de 5 estrellas');
    for (const bad of [0, 6, 2.5, Number.NaN]) assert.equal(ratingA11yLabel(bad), 'Sin calificación', String(bad));
  });

  it('cada estrella seleccionable dice qué nota pone', () => {
    assert.equal(starA11yLabel(1), 'Calificar con 1 estrella');
    assert.equal(starA11yLabel(4), 'Calificar con 4 estrellas');
  });

  it('cupos: ocupados o completos', () => {
    assert.equal(capacityA11yLabel(1, 4), '1 de 4 cupos ocupados');
    assert.equal(capacityA11yLabel(4, 4), 'Cupos completos, 4 de 4');
  });

  it('estado', () => assert.equal(statusA11yLabel('Confirmada'), 'Estado: Confirmada'));

  it('campo de texto: usa la etiqueta y, si no hay, el placeholder; el error va como indicación', () => {
    assert.equal(fieldA11yLabel('Correo', 'nombre@alu.uct.cl'), 'Correo');
    assert.equal(fieldA11yLabel(undefined, 'Describe lo ocurrido'), 'Describe lo ocurrido');
    assert.equal(fieldA11yHint('Debe ser un correo válido'), 'Error: Debe ser un correo válido');
    assert.equal(fieldA11yHint(undefined), undefined);
  });

  it('botón de ver contraseña: dice lo que hará al tocarlo', () => {
    assert.equal(passwordToggleA11yLabel(false), 'Mostrar contraseña');
    assert.equal(passwordToggleA11yLabel(true), 'Ocultar contraseña');
  });

  it('aviso: el tipo se dice en palabras (en pantalla solo es color y emoji)', () => {
    assert.equal(noticeA11yLabel('danger', 'No se pudo guardar.'), 'Error, No se pudo guardar.');
    assert.equal(noticeA11yLabel('success', 'Ya puedes entrar.', 'Correo verificado'), 'Listo, Correo verificado, Ya puedes entrar.');
    assert.equal(noticeA11yLabel('neutral', 'Sin cambios.'), 'Sin cambios.');
  });
});
