import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Txt } from '@/presentation/components/txt';
import type { Tone } from '@/presentation/constants/tones';
import { RADIUS } from '@/presentation/constants/ui';
import { useTone } from '@/presentation/hooks/use-tone';
import { useUI } from '@/presentation/hooks/use-ui';
import { MOTION } from '@/presentation/motion/motion';
import { useReducedMotion } from '@/presentation/motion/use-reduced-motion';

export type Barra = { key: string; label: string; value: number; tone: Tone };

/**
 * Gráfico de barras horizontales (sin librerías nativas: funciona en Expo Go). Cada fila se lee como
 * "Etiqueta: valor de total" en el lector de pantalla y la barra solo es decorativa. Las barras crecen
 * al aparecer, salvo con "reducir movimiento".
 */
export function BarChart({ data, title }: { data: Barra[]; title: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <View style={styles.box} accessibilityLabel={title}>
      {data.map((d) => (
        <Fila key={d.key} barra={d} fraccion={d.value / max} total={total} />
      ))}
    </View>
  );
}

function Fila({ barra, fraccion, total }: { barra: Barra; fraccion: number; total: number }) {
  const ui = useUI();
  const colors = useTone(barra.tone);
  const reduce = useReducedMotion();
  const [width] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.timing(width, {
      toValue: fraccion,
      duration: reduce ? 0 : MOTION.ENTER_MS * 2,
      easing: Easing.out(Easing.cubic),
      // Anima el ancho (layout): no admite el driver nativo.
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [fraccion, reduce, width]);

  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={`${barra.label}: ${barra.value} de ${total}`}>
      <View style={styles.header}>
        <Txt variant="small">{barra.label}</Txt>
        <Txt variant="label">{barra.value}</Txt>
      </View>
      <View style={[styles.track, { backgroundColor: ui.surfaceAlt }]} importantForAccessibility="no-hide-descendants">
        <Animated.View
          style={[
            styles.bar,
            // fg cumple contraste AA sobre el fondo en ambos modos (constants/tones).
            { backgroundColor: colors.fg, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  row: { gap: 4 },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 10, borderRadius: RADIUS.sm, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: RADIUS.sm },
});
