/**
 * Contraste de color según WCAG 2.1 (sin React, para poder probarlo con `npm test`).
 * Texto normal: 4.5:1 (AA). Texto grande (≥ 18 pt, o ≥ 14 pt en negrita) y elementos que no son texto: 3:1.
 */
export const MIN_CONTRAST = { TEXT: 4.5, LARGE_TEXT: 3, NON_TEXT: 3 } as const;

/** Luminancia relativa de un color `#RRGGBB`. */
export function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Color inválido: ${hex} (se espera #RRGGBB)`);
  const n = parseInt(match[1], 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 0xff, n & 0xff].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste entre dos colores (de 1 a 21; el orden no importa). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
