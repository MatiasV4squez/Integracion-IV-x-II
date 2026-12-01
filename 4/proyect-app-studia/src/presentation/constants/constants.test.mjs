import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STATUS_META } from './session-status.ts';
import { TONES } from './tones.ts';
import { UI } from './ui.ts';
import { Colors } from './theme.ts';
import { statusBadge, statusLabel } from './tutorias.ts';
import { TRANSITIONS } from '../../domain/sesiones/session-machine.ts';

describe('constantes de presentación', () => {
  it('cada estado de sesión del dominio tiene texto y tono', () => {
    assert.deepEqual(Object.keys(STATUS_META).sort(), Object.keys(TRANSITIONS).sort());
    for (const [status, meta] of Object.entries(STATUS_META)) {
      assert.ok(meta.label.trim(), status);
      assert.ok(meta.tone in TONES.light, `${status}: tono ${meta.tone} inexistente`);
    }
  });

  it('los textos de estado no se repiten (se distinguen sin depender del color)', () => {
    const labels = Object.values(STATUS_META).map((m) => m.label);
    assert.equal(new Set(labels).size, labels.length);
  });

  it('modo claro y oscuro definen los mismos colores', () => {
    assert.deepEqual(Object.keys(UI.dark).sort(), Object.keys(UI.light).sort());
    assert.deepEqual(Object.keys(TONES.dark).sort(), Object.keys(TONES.light).sort());
    assert.deepEqual(Object.keys(Colors.dark).sort(), Object.keys(Colors.light).sort());
  });

  it('tutorías: cada estado tiene texto e insignia', () => {
    for (const status of ['confirmada', 'pendiente', 'completada', 'cancelada']) {
      assert.ok(statusLabel(status), status);
      const badge = statusBadge(status, Colors.light);
      assert.ok(badge.bg && badge.text, status);
    }
  });
});
