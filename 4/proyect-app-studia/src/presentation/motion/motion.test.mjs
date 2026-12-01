import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { enterFrom, MOTION, pressScale, staggerDelay } from './motion.ts';

describe('animaciones', () => {
  it('escalona la entrada de una lista y la topa para no hacer esperar', () => {
    assert.equal(staggerDelay(0), 0);
    assert.equal(staggerDelay(2), 2 * MOTION.STAGGER_MS);
    assert.equal(staggerDelay(50), MOTION.STAGGER_MAX_ITEMS * MOTION.STAGGER_MS);
  });

  it('sin índice o con un índice inválido entra sin retraso', () => {
    for (const i of [undefined, -1, Number.NaN, Infinity]) assert.equal(staggerDelay(i), 0, String(i));
  });

  it('respeta "reducir movimiento": sin desplazamiento ni escala', () => {
    assert.deepEqual(enterFrom(true), { opacity: 1, translateY: 0 });
    assert.deepEqual(enterFrom(false), { opacity: 0, translateY: MOTION.ENTER_OFFSET });
    assert.equal(pressScale(true), 1);
    assert.ok(pressScale(false) < 1);
  });

  it('las animaciones son cortas (no frenan el uso)', () => {
    const worst = staggerDelay(MOTION.STAGGER_MAX_ITEMS) + MOTION.ENTER_MS;
    assert.ok(worst <= 600, `la última tarjeta termina de entrar a los ${worst} ms`);
  });
});
