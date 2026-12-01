import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLookupCache } from './lookup-cache.ts';

function fakeSource() {
  const calls = [];
  const fetchMissing = async (ids) => {
    calls.push([...ids]);
    return new Map(ids.filter((id) => id !== 'x').map((id) => [id, `nombre-${id}`]));
  };
  return { calls, fetchMissing };
}

describe('caché de consultas por id', () => {
  it('pide solo los ids que no tiene', async () => {
    const src = fakeSource();
    const cache = createLookupCache(src.fetchMissing, { ttlMs: 1000 });
    assert.deepEqual([...(await cache.get(['1', '2']))], [['1', 'nombre-1'], ['2', 'nombre-2']]);
    await cache.get(['2', '3']);
    assert.deepEqual(src.calls, [['1', '2'], ['3']]);
  });

  it('no repite la petición si ya está todo y no llama al servidor con una lista vacía', async () => {
    const src = fakeSource();
    const cache = createLookupCache(src.fetchMissing, { ttlMs: 1000 });
    await cache.get(['1', '1', '']);
    await cache.get(['1']);
    await cache.get([]);
    assert.deepEqual(src.calls, [['1']]);
  });

  it('vuelve a pedir lo vencido', async () => {
    let t = 0;
    const src = fakeSource();
    const cache = createLookupCache(src.fetchMissing, { ttlMs: 100, now: () => t });
    await cache.get(['1']);
    t = 150;
    await cache.get(['1']);
    assert.deepEqual(src.calls, [['1'], ['1']]);
  });

  it('recuerda los ids sin resultado para no pedirlos de nuevo', async () => {
    const src = fakeSource();
    const cache = createLookupCache(src.fetchMissing, { ttlMs: 1000 });
    assert.equal((await cache.get(['x'])).size, 0);
    await cache.get(['x']);
    assert.deepEqual(src.calls, [['x']]);
  });

  it('junta en una sola petición los pedidos simultáneos del mismo id', async () => {
    const src = fakeSource();
    const cache = createLookupCache(src.fetchMissing, { ttlMs: 1000 });
    const [a, b] = await Promise.all([cache.get(['1']), cache.get(['1'])]);
    assert.equal(a.get('1'), 'nombre-1');
    assert.equal(b.get('1'), 'nombre-1');
    assert.deepEqual(src.calls, [['1']]);
  });

  it('si el servidor falla, propaga el error y permite reintentar', async () => {
    let fail = true;
    const cache = createLookupCache(async (ids) => {
      if (fail) throw new Error('caído');
      return new Map(ids.map((id) => [id, id]));
    }, { ttlMs: 1000 });
    await assert.rejects(cache.get(['1']), /caído/);
    fail = false;
    assert.equal((await cache.get(['1'])).get('1'), '1');
  });

  it('clear olvida todo', async () => {
    const src = fakeSource();
    const cache = createLookupCache(src.fetchMissing, { ttlMs: 1000 });
    await cache.get(['1']);
    cache.clear();
    await cache.get(['1']);
    assert.equal(src.calls.length, 2);
  });
});
