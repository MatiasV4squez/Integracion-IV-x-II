import { create as createQr } from 'qrcode';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

type Props = {
  /** Texto a codificar. */
  value: string;
  /** Lado máximo en px (el real es múltiplo del tamaño de módulo). */
  size?: number;
  color: string;
  accessibilityLabel?: string;
};

type Run = { start: number; len: number };

/** Módulos del QR agrupados en tramos horizontales contiguos por fila (menos vistas que una por módulo). */
function buildRuns(value: string): { count: number; rows: Run[][] } {
  const { modules } = createQr(value, { errorCorrectionLevel: 'M' });
  const matrix = modules as unknown as { size: number; data: ArrayLike<number | boolean> };
  const count = matrix.size;
  const rows: Run[][] = [];
  for (let r = 0; r < count; r++) {
    const runs: Run[] = [];
    let c = 0;
    while (c < count) {
      if (!matrix.data[r * count + c]) {
        c++;
        continue;
      }
      let end = c;
      while (end + 1 < count && matrix.data[r * count + end + 1]) end++;
      runs.push({ start: c, len: end - c + 1 });
      c = end + 1;
    }
    rows.push(runs);
  }
  return { count, rows };
}

/**
 * QR real y escaneable. Se dibuja con vistas (sin react-native-svg) y funciona igual en iOS, Android y web.
 * Debe ir sobre fondo claro con margen alrededor (la tarjeta que lo contiene ya lo da).
 */
export function QrCode({ value, size = 190, color, accessibilityLabel = 'Código QR de asistencia' }: Props) {
  const { count, rows } = useMemo(() => buildRuns(value), [value]);
  const cell = Math.max(1, Math.floor(size / count));
  const side = cell * count;

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={{ width: side, height: side }}>
      {rows.map((runs, r) => (
        <View key={r} style={{ height: cell, width: side }}>
          {runs.map((run) => (
            <View key={run.start} style={[styles.run, { left: run.start * cell, width: run.len * cell, height: cell, backgroundColor: color }]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ run: { position: 'absolute', top: 0 } });
