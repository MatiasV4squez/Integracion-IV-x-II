import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

// La latencia simulada se lee al cargar el módulo: se apaga antes de importarlo.
process.env.EXPO_PUBLIC_MOCK_LATENCY_MS = '0';
const { createDemoModeracionRepository } = await import('../../infrastructure/demo/demo-repositories.ts');
const { createModeracionUseCases } = await import('./moderacion.ts');

function setup(personas = new Map()) {
  const moderacion = createDemoModeracionRepository({ getUserId: () => 'admin-1' });
  const usuarios = { datosPublicos: async () => personas };
  return { moderacion, useCases: createModeracionUseCases({ moderacion, usuarios }) };
}

describe('reportes', () => {
  it('lista los pendientes con los nombres de ambas partes', async () => {
    const { useCases } = setup();
    const lista = await useCases.reportes();
    assert.equal(lista.length, 2);
    assert.equal(lista[0].nombreReportado, 'Luis Pérez');
  });

  it('usa los nombres de usuarios-auth o un respaldo con el ID cuando el adaptador no los trae', async () => {
    const base = setup();
    const [r] = await base.moderacion.reportesPendientes();
    const sinNombres = { ...base.moderacion, reportesPendientes: async () => [{ ...r, nombreReportador: undefined, nombreReportado: undefined }] };
    const personas = new Map([[r.idReportador, { id: r.idReportador, nombre: 'Ana desde usuarios-auth' }]]);
    const [out] = await createModeracionUseCases({ moderacion: sinNombres, usuarios: { datosPublicos: async () => personas } }).reportes();
    assert.equal(out.nombreReportador, 'Ana desde usuarios-auth');
    assert.equal(out.nombreReportado, `Usuario #${r.idUsuarioReportado}`);
  });

  it('desestimar quita el reporte de la lista de pendientes', async () => {
    const { useCases } = setup();
    const [primero] = await useCases.reportes();
    const resuelto = await useCases.resolverReporte(primero, 'DESESTIMAR', '');
    assert.equal(resuelto.estado, 'DESESTIMADO');
    assert.equal(resuelto.idAdministrador, 'admin-1');
    assert.equal((await useCases.reportes()).length, 1);
  });

  it('suspender exige motivo y deja la cuenta en la lista de suspendidas (BR09)', async () => {
    const { useCases } = setup();
    const [primero] = await useCases.reportes();
    await assert.rejects(() => useCases.resolverReporte(primero, 'SUSPENDER', ''), /motivo/i);
    const antes = (await useCases.cuentasSuspendidas()).length;
    const resuelto = await useCases.resolverReporte(primero, 'SUSPENDER', 'Conducta abusiva comprobada');
    assert.equal(resuelto.estado, 'CUENTA_SUSPENDIDA');
    const cuentas = await useCases.cuentasSuspendidas();
    assert.equal(cuentas.length, antes + 1);
    assert.equal(cuentas[0].idUsuario, primero.idUsuarioReportado);
    assert.equal(cuentas[0].motivo, 'Conducta abusiva comprobada');
  });

  it('un reporte no se resuelve dos veces (BR10)', async () => {
    const { moderacion, useCases } = setup();
    const [primero] = await useCases.reportes();
    const resuelto = await useCases.resolverReporte(primero, 'DESESTIMAR', '');
    await assert.rejects(() => useCases.resolverReporte(resuelto, 'MARCAR', 'otra vez'), /ya fue resuelto/);
    // Aunque la pantalla tuviera el reporte viejo en memoria, el repositorio también lo impide.
    await assert.rejects(() => moderacion.resolverReporte(primero.idReporte, 'DESESTIMAR', ''), /ya fue resuelto/);
  });
});

describe('cuentas suspendidas y conflictos', () => {
  it('reactivar una cuenta la saca de la lista y no se repite (RF24)', async () => {
    const { useCases } = setup();
    const [cuenta] = await useCases.cuentasSuspendidas();
    await useCases.reactivarCuenta(cuenta.idUsuario);
    assert.equal((await useCases.cuentasSuspendidas()).some((c) => c.idUsuario === cuenta.idUsuario), false);
    await assert.rejects(() => useCases.reactivarCuenta(cuenta.idUsuario), /no está suspendida/);
  });

  it('resolver un conflicto lo saca de la lista (BR18)', async () => {
    const { useCases } = setup();
    const [conflicto] = await useCases.conflictos();
    assert.equal(conflicto.nombreTutor, 'Marta Vera');
    await useCases.resolverConflicto(conflicto.idSesion, 'completada');
    assert.equal((await useCases.conflictos()).length, 0);
    await assert.rejects(() => useCases.resolverConflicto(conflicto.idSesion, 'completada'), /ya no está en conflicto/);
  });
});
