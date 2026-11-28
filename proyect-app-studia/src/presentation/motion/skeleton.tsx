import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue } from 'react-native';

import { RADIUS } from '@/presentation/constants/ui';
import { useUI } from '@/presentation/hooks/use-ui';

import { MOTION } from './motion';
import { NATIVE_DRIVER, useReducedMotion } from './use-reduced-motion';

/** Bloque gris que late suavemente mientras llegan los datos. */
export function SkeletonBlock({ width = '100%', height = 14, radius = 6 }: { width?: DimensionValue; height?: number; radius?: number }) {
  const ui = useUI();
  const reduce = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: MOTION.SKELETON_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 0.55, duration: MOTION.SKELETON_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce]);

  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: ui.border, opacity: pulse }} />;
}

/** Tarjeta de relleno con la misma forma que una tarjeta de sesión o de tutor. */
export function SkeletonCard() {
  const ui = useUI();
  return (
    <View style={[styles.card, { backgroundColor: ui.surface, borderColor: ui.border }]}>
      <View style={styles.row}>
        <SkeletonBlock width={42} height={42} radius={21} />
        <View style={styles.lines}>
          <SkeletonBlock width="60%" height={16} />
          <SkeletonBlock width="40%" />
        </View>
      </View>
      <SkeletonBlock height={34} radius={10} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lines: { flex: 1, gap: 8 },
});
