import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ACCIONES_REPORTE, COMENTARIO, cuentasDesdeReportes, estaPendiente, validarMotivoConflicto, validarResolucion } from './moderacion.ts';

const reporte = (over = {}) => ({
  idReporte: '1',
  idSesion: '10',
  idReportador: '100',
  idUsuarioReportado: '200',
  titulo: 'Trato',
  descripcion: 'x',
  estado: 'SUSPENDIDO',
  fechaCreacion: '2026-11-01T10:00:00Z',
  fechaResolucion: '2026-11-02T10:00:00Z',
  idAdministrador: '9',
  comentarioResolucion: 'Abuso',
  fechaReactivacion: null,
  nombreReportado: 'Luis',
  ...over,
});

describe('resolución de reportes (RF23, BR10)', () => {
  it('desestimar no exige comentario', () => {
    assert.equal(validarResolucion('DESESTIMAR', ''), null);
    assert.equal(validarResolucion('DESESTIMAR', '   '), null);
  });

  it('advertir y suspender exigen un motivo de 3 a 500 caracteres', () => {
    for (const accion of ['ADVERTIR', 'SUSPENDER']) {
      assert.match(validarResolucion(accion, ''), /motivo/i);
      assert.match(validarResolucion(accion, 'ab'), /motivo/i);
      assert.equal(validarResolucion(accion, 'Conducta abusiva comprobada'), null);
      assert.match(validarResolucion(accion, 'x'.repeat(COMENTARIO.MAX + 1)), /máximo/);
    }
  });

  it('cada acción envía el estado que acepta reportes-moderacion', () => {
    assert.deepEqual(
      Object.values(ACCIONES_REPORTE).map((a) => a.resultado),
      ['DESESTIMADO', 'ADVERTIDO', 'SUSPENDIDO'],
    );
    assert.equal(estaPendiente({ estado: 'PENDIENTE' }), true);
    assert.equal(estaPendiente({ estado: 'DESESTIMADO' }), false);
  });
});

describe('cuentas suspendidas (BR09, RF24) y conflictos (BR18)', () => {
  it('una fila por usuario con el reporte más reciente, sin las ya reactivadas', () => {
    const cuentas = cuentasDesdeReportes([
      reporte({ idReporte: '1' }),
      reporte({ idReporte: '2', fechaResolucion: '2026-11-05T10:00:00Z' }),
      reporte({ idReporte: '3', idUsuarioReportado: '300', fechaReactivacion: '2026-11-06T10:00:00Z' }),
      reporte({ idReporte: '4', idUsuarioReportado: '400', estado: 'ADVERTIDO' }),
    ]);
    assert.equal(cuentas.length, 1);
    assert.equal(cuentas[0].idReporte, '2');
    assert.equal(cuentas[0].nombre, 'Luis');
  });

  it('resolver un conflicto exige motivo', () => {
    assert.match(validarMotivoConflicto(' '), /motivo/);
    assert.equal(validarMotivoConflicto('Ambos confirmaron por correo'), null);
  });
});
