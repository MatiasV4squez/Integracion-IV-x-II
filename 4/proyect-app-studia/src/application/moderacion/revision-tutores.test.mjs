import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createRevisionTutoresUseCases } from './revision-tutores.ts';

const materias = [
  { id: '1', code: 'MAT1188', name: 'Cálculo' },
  { id: '2', code: 'INFO1126', name: 'Programación' },
];
const porMateria = { 1: ['5', '7'], 2: ['7', '9'] };
const reputaciones = {
  5: { idTutor: '5', cantidadCalificaciones: 0, promedio: null, estado: 'ACTIVO' },
  7: { idTutor: '7', cantidadCalificaciones: 3, promedio: 7 / 3, estado: 'EN_REVISION' },
  9: { idTutor: '9', cantidadCalificaciones: 4, promedio: 1.5, estado: 'EN_REVISION' },
};

function crear() {
  const consultadas = [];
  const uc = createRevisionTutoresUseCases({
    catalogo: { listar: async () => materias },
    reputacion: {
      tutoresDeMateria: async (id) => porMateria[id],
      reputacion: async (id) => {
        consultadas.push(id);
        return reputaciones[id];
      },
    },
    usuarios: { datosPublicos: async (ids) => new Map(ids.filter((id) => id === '7').map((id) => [id, { id, nombre: 'Rodrigo' }])) },
  });
  return { uc, consultadas };
}

describe('tutores en revisión', () => {
  it('reúne los tutores de todas las materias sin repetir y deja solo los EN_REVISION', async () => {
    const { uc, consultadas } = crear();
    const res = await uc.tutoresEnRevision();
    assert.equal(res.revisados, 3);
    assert.deepEqual([...consultadas].sort(), ['5', '7', '9'], 'cada tutor se consulta una sola vez');
    assert.deepEqual(res.tutores.map((t) => t.idTutor), ['9', '7'], 'primero el peor promedio');
  });

  it('agrega el nombre (o el ID si no se conoce) y las materias del tutor', async () => {
    const { uc } = crear();
    const [nueve, siete] = (await uc.tutoresEnRevision()).tutores;
    assert.equal(siete.nombre, 'Rodrigo');
    assert.deepEqual(siete.materias, ['Cálculo', 'Programación']);
    assert.equal(nueve.nombre, 'Usuario #9');
  });
});
