import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { estaEnRevision, formatoPromedio, ordenarRevision } from './revision-tutores.ts';

describe('reputación de tutores', () => {
  it('solo EN_REVISION está en revisión', () => {
    assert.equal(estaEnRevision({ estado: 'EN_REVISION' }), true);
    assert.equal(estaEnRevision({ estado: 'ACTIVO' }), false);
  });

  it('ordena del peor promedio al mejor y deja sin calificaciones al final', () => {
    const r = (idTutor, promedio, cantidadCalificaciones) => ({ idTutor, promedio, cantidadCalificaciones, estado: 'EN_REVISION' });
    const orden = ordenarRevision([r('a', 2.4, 3), r('b', null, 0), r('c', 1.5, 4), r('d', 2.4, 9)]).map((t) => t.idTutor);
    assert.deepEqual(orden, ['c', 'd', 'a', 'b']);
  });

  it('muestra el promedio con coma decimal', () => {
    assert.equal(formatoPromedio(7 / 3), '2,3 de 5');
    assert.equal(formatoPromedio(null), 'Sin calificaciones');
  });
});
