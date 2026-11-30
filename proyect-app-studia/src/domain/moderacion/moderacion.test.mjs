import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ACCIONES_REPORTE, COMENTARIO, estaPendiente, validarResolucion } from './moderacion.ts';

describe('resolución de reportes (RF23, BR10)', () => {
  it('desestimar no exige comentario', () => {
    assert.equal(validarResolucion('DESESTIMAR', ''), null);
    assert.equal(validarResolucion('DESESTIMAR', '   '), null);
  });

  it('marcar y suspender exigen un motivo de 3 a 500 caracteres', () => {
    for (const accion of ['MARCAR', 'SUSPENDER']) {
      assert.match(validarResolucion(accion, ''), /motivo/i);
      assert.match(validarResolucion(accion, 'ab'), /motivo/i);
      assert.equal(validarResolucion(accion, 'Conducta abusiva comprobada'), null);
      assert.match(validarResolucion(accion, 'x'.repeat(COMENTARIO.MAX + 1)), /máximo/);
    }
  });

  it('un comentario opcional demasiado corto se rechaza', () => {
    assert.match(validarResolucion('DESESTIMAR', 'ok'), /al menos/);
  });

  it('cada acción lleva a un estado distinto y solo "pendiente" admite resolver', () => {
    assert.deepEqual(
      Object.values(ACCIONES_REPORTE).map((a) => a.resultado),
      ['DESESTIMADO', 'USUARIO_MARCADO', 'CUENTA_SUSPENDIDA'],
    );
    assert.equal(estaPendiente({ estado: 'PENDIENTE_REVISION' }), true);
    assert.equal(estaPendiente({ estado: 'DESESTIMADO' }), false);
  });
});
