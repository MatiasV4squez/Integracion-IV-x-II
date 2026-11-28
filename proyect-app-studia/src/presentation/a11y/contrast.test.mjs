import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { contrastRatio, MIN_CONTRAST, relativeLuminance } from './contrast.ts';
import { AVATAR_PALETTE, UI } from '../constants/ui.ts';
import { TONES } from '../constants/tones.ts';
import { Colors } from '../constants/theme.ts';

const MODES = ['light', 'dark'];

describe('contraste WCAG: cálculo', () => {
  it('negro sobre blanco es 21:1 y un color consigo mismo es 1:1', () => {
    assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
    assert.equal(contrastRatio('#1467D5', '#1467D5'), 1);
  });

  it('no depende del orden y acepta minúsculas', () => {
    assert.equal(contrastRatio('#172a48', '#ffffff'), contrastRatio('#FFFFFF', '#172A48'));
  });

  it('la luminancia va de 0 (negro) a 1 (blanco)', () => {
    assert.equal(relativeLuminance('#000000'), 0);
    assert.equal(relativeLuminance('#FFFFFF'), 1);
  });

  it('rechaza colores que no son #RRGGBB', () => {
    for (const bad of ['#FFF', 'FFFFFF', 'rgba(0,0,0,1)', '#GGGGGG']) {
      assert.throws(() => relativeLuminance(bad), /Color inválido/, bad);
    }
  });
});

/** Revisa una lista de pares [texto, fondo] y muestra todos los que fallan juntos. */
function assertPairs(pairs, min) {
  const failing = pairs
    .map(([name, fg, bg]) => ({ name, ratio: contrastRatio(fg, bg) }))
    .filter((p) => p.ratio < min)
    .map((p) => `${p.name}: ${p.ratio.toFixed(2)}:1`);
  assert.deepEqual(failing, [], `Por debajo de ${min}:1`);
}

describe('contraste WCAG AA de la paleta (texto 4.5:1)', () => {
  for (const mode of MODES) {
    const ui = UI[mode];

    it(`${mode}: texto y texto secundario sobre fondos`, () => {
      const pairs = [];
      for (const fg of ['text', 'muted', 'primaryText']) {
        for (const bg of ['bg', 'surface', 'surfaceAlt']) pairs.push([`${fg}/${bg}`, ui[fg], ui[bg]]);
      }
      assertPairs(pairs, MIN_CONTRAST.TEXT);
    });

    it(`${mode}: texto de botones primarios y chips seleccionados (onPrimary sobre primary)`, () => {
      assertPairs([['onPrimary/primary', ui.onPrimary, ui.primary]], MIN_CONTRAST.TEXT);
    });

    it(`${mode}: subtítulo de la cabecera del ticket (navyMuted sobre navy)`, () => {
      assertPairs([['navyMuted/navy', ui.navyMuted, ui.navy]], MIN_CONTRAST.TEXT);
    });

    it(`${mode}: avisos e insignias (cada tono sobre su fondo)`, () => {
      assertPairs(Object.entries(TONES[mode]).map(([tone, { fg, bg }]) => [tone, fg, bg]), MIN_CONTRAST.TEXT);
    });

    it(`${mode}: indicadores de carga e íconos primarios (no texto, 3:1)`, () => {
      assertPairs([['primary/bg', ui.primary, ui.bg], ['primary/surface', ui.primary, ui.surface]], MIN_CONTRAST.NON_TEXT);
    });
  }

  it('la píldora de estado (siempre blanca) usa colores de tono legibles', () => {
    assertPairs(Object.entries(TONES.light).map(([tone, { fg }]) => [tone, fg, '#FFFFFF']), MIN_CONTRAST.TEXT);
  });

  it('las iniciales de los avatares se leen sobre su fondo', () => {
    assertPairs(AVATAR_PALETTE.map(({ fg, bg }, i) => [`avatar ${i}`, fg, bg]), MIN_CONTRAST.TEXT);
  });

  for (const mode of MODES) {
    it(`${mode}: paleta de las pantallas de tutorías (theme.ts)`, () => {
      const c = Colors[mode];
      assertPairs(
        [
          ['text/surface', c.text, c.surface],
          ['textMuted/surface', c.textMuted, c.surface],
          ['textMuted/background', c.textMuted, c.background],
          ['primaryText/iconSoft (iniciales)', c.primaryText, c.iconSoft],
          ['onPrimary/primary', c.onPrimary, c.primary],
          ['successText/successBg', c.successText, c.successBg],
          ['warningText/warningBg', c.warningText, c.warningBg],
          ['dangerText/dangerBg', c.dangerText, c.dangerBg],
        ],
        MIN_CONTRAST.TEXT,
      );
    });

    it(`${mode}: barra de pestañas (etiquetas, 4.5:1)`, () => {
      const c = Colors[mode];
      assertPairs(
        [
          ['tabActive/surface', c.tabActive, c.surface],
          ['tabInactive/surface', c.tabInactive, c.surface],
        ],
        MIN_CONTRAST.TEXT,
      );
    });
  }
});
