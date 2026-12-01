import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createModeracionUseCases } from './moderacion.ts';

const base = {
  idSesion: '10',
  idReportador: '100',
  titulo: 'Trato',
  descripcion: 'x',
  fechaCreacion: '2026-11-01T10:00:00Z',
  fechaResolucion: null,
  idAdministrador: null,
  comentarioResolucion: null,
  fechaReactivacion: null,
};

/** Repositorio en memoria con las reglas de reportes-moderacion (paginación, 409 al re-resolver). */
function fakeRepo(reportes) {
  const llamadas = [];
  const ESTADO = { DESESTIMAR: 'DESESTIMADO', ADVERTIR: 'ADVERTIDO', SUSPENDER: 'SUSPENDIDO' };
  return {
    llamadas,
    async reportes({ estado, pagina = 1, limite = 20 }) {
      const lista = reportes.filter((r) => !estado || r.estado === estado);
      return { reportes: lista.slice((pagina - 1) * limite, pagina * limite), pagina, total: lista.length, totalPaginas: Math.ceil(lista.length / limite) };
    },
    async resolverReporte(id, accion, motivo) {
      llamadas.push(['resolver', id, accion, motivo]);
      const r = reportes.find((x) => x.idReporte === id);
      if (r.estado !== 'PENDIENTE') throw new Error('El reporte ya fue resuelto.');
      r.estado = ESTADO[accion];
      return { ...r };
    },
    async reactivarSuspension(id) {
      llamadas.push(['reactivar', id]);
      const r = reportes.find((x) => x.idReporte === id);
      r.fechaReactivacion = '2026-11-10T00:00:00Z';
      return { ...r };
    },
    async conflictos() {
      return [
        { idSesion: '50', idMateria: '1', materia: 'Cálculo', idTutor: '100', idTutee: '200', fechaConflicto: '2026-11-01T00:00:00Z', declaracionTutor: 'completada', declaracionTutee: 'inasistencia' },
      ];
    },
    async resolverConflicto(...args) {
      llamadas.push(['conflicto', ...args]);
    },
  };
}

const usuarios = { datosPublicos: async () => new Map([['100', { id: '100', nombre: 'Ana' }]]) };

describe('moderación contra el contrato real', () => {
  it('lista una página con nombres y respaldo por ID', async () => {
    const repo = fakeRepo([{ ...base, idReporte: '1', idUsuarioReportado: '200', estado: 'PENDIENTE' }]);
    const page = await createModeracionUseCases({ moderacion: repo, usuarios }).reportes('PENDIENTE', 1);
    assert.equal(page.items[0].nombreReportador, 'Ana');
    assert.equal(page.items[0].nombreReportado, 'Usuario #200');
    assert.equal(page.hasMore, false);
  });

  it('el resumen cuenta reportes por estado y conflictos', async () => {
    const repo = fakeRepo([
      { ...base, idReporte: '1', idUsuarioReportado: '200', estado: 'PENDIENTE' },
      { ...base, idReporte: '2', idUsuarioReportado: '200', estado: 'SUSPENDIDO' },
    ]);
    const r = await createModeracionUseCases({ moderacion: repo, usuarios }).resumen();
    assert.equal(r.reportesPorEstado.PENDIENTE, 1);
    assert.equal(r.reportesPorEstado.SUSPENDIDO, 1);
    assert.equal(r.totalReportes, 2);
    assert.equal(r.conflictos, 1);
  });

  it('suspender exige motivo y no se resuelve dos veces (BR10)', async () => {
    const repo = fakeRepo([{ ...base, idReporte: '1', idUsuarioReportado: '200', estado: 'PENDIENTE' }]);
    const uc = createModeracionUseCases({ moderacion: repo, usuarios });
    const [r] = (await uc.reportes('PENDIENTE', 1)).items;
    await assert.rejects(() => uc.resolverReporte(r, 'SUSPENDER', ''), /motivo/i);
    const resuelto = await uc.resolverReporte(r, 'SUSPENDER', 'Conducta abusiva');
    assert.equal(resuelto.estado, 'SUSPENDIDO');
    await assert.rejects(() => uc.resolverReporte(resuelto, 'ADVERTIR', 'otra vez'), /ya fue resuelto/);
  });

  it('las cuentas suspendidas se reactivan por el ID del reporte (RF24)', async () => {
    const repo = fakeRepo([{ ...base, idReporte: '7', idUsuarioReportado: '200', estado: 'SUSPENDIDO', fechaResolucion: '2026-11-02T00:00:00Z' }]);
    const uc = createModeracionUseCases({ moderacion: repo, usuarios });
    const [cuenta] = await uc.cuentasSuspendidas();
    assert.equal(cuenta.idReporte, '7');
    await uc.reactivarCuenta(cuenta);
    assert.deepEqual(repo.llamadas.at(-1), ['reactivar', '7']);
    assert.equal((await uc.cuentasSuspendidas()).length, 0);
  });

  it('resolver un conflicto envía resultado y motivo (BR18)', async () => {
    const repo = fakeRepo([]);
    const uc = createModeracionUseCases({ moderacion: repo, usuarios });
    await assert.rejects(() => uc.resolverConflicto('50', 'completada', ''), /motivo/);
    await uc.resolverConflicto('50', 'completada', '  Confirmado por ambos  ');
    assert.deepEqual(repo.llamadas.at(-1), ['conflicto', '50', 'completada', 'Confirmado por ambos']);
  });
});
