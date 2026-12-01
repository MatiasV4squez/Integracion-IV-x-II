import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planAvisosAdmin, vistosAdmin } from './admin-planner.ts';

const vacio = { postulaciones: [], reportes: [], conflictos: [] };

describe('avisos del administrador', () => {
  it('la primera vez solo marca el punto de partida', () => {
    assert.deepEqual(planAvisosAdmin({ ...vacio, reportes: ['1', '2'] }, null), []);
  });

  it('avisa solo lo nuevo, una notificación por categoría, con la pantalla a abrir', () => {
    const avisos = planAvisosAdmin(
      { postulaciones: ['7'], reportes: ['1', '2', '3'], conflictos: [] },
      { postulaciones: [], reportes: ['1'], conflictos: ['40'] },
    );
    assert.equal(avisos.length, 2);
    const [post, rep] = avisos;
    assert.equal(post.ruta, '/admin/postulaciones');
    assert.match(post.body, /Un estudiante/);
    assert.equal(rep.ruta, '/admin/reportes');
    assert.match(rep.body, /2 reportes nuevos/);
  });

  it('sin cambios no avisa y la misma tanda nueva no se repite (misma clave)', () => {
    const actual = { ...vacio, conflictos: ['40'] };
    assert.deepEqual(planAvisosAdmin(actual, vistosAdmin(actual)), []);
    const a = planAvisosAdmin(actual, vacio)[0];
    const b = planAvisosAdmin(actual, vacio)[0];
    assert.equal(a.key, b.key);
  });

  it('lo resuelto sale de lo avisado: si vuelve a quedar pendiente, se avisa otra vez', () => {
    const vistos = vistosAdmin({ ...vacio });
    assert.equal(planAvisosAdmin({ ...vacio, conflictos: ['40'] }, vistos).length, 1);
  });
});
