import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Txt } from '@/presentation/components/txt';
import { RADIUS } from '@/presentation/constants/ui';
import { useUI } from '@/presentation/hooks/use-ui';
import { MOTION } from '@/presentation/motion/motion';
import { NATIVE_DRIVER, useReducedMotion } from '@/presentation/motion/use-reduced-motion';

type Props<T extends string> = { options: { key: T; label: string }[]; value: T; onChange: (key: T) => void };

const PAD = 4;
const GAP = 4;

/** Pestañas segmentadas: el fondo de la opción elegida se desliza hasta la nueva al cambiar. */
export function SegmentedTabs<T extends string>({ options, value, onChange }: Props<T>) {
  const ui = useUI();
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));

  const count = Math.max(1, options.length);
  const tabWidth = width > 0 ? (width - PAD * 2 - GAP * (count - 1)) / count : 0;
  const active = Math.max(0, options.findIndex((o) => o.key === value));

  useEffect(() => {
    if (tabWidth <= 0) return;
    const to = active * (tabWidth + GAP);
    const anim = Animated.timing(offset, {
      toValue: to,
      duration: reduce ? 0 : MOTION.TAB_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
  }, [active, tabWidth, offset, reduce]);

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.row, { backgroundColor: ui.surfaceAlt }]}>
      {tabWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { width: tabWidth, backgroundColor: ui.surface, boxShadow: ui.shadow, transform: [{ translateX: offset }] },
          ]}
        />
      ) : null}
      {options.map((opt) => {
        const selected = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.key)}
            // Hasta medir el ancho, la opción elegida pinta su propio fondo (sin animación).
            style={[styles.tab, selected && tabWidth === 0 && { backgroundColor: ui.surface }]}>
            <Txt variant="label" style={{ color: selected ? ui.primaryText : ui.muted }}>
              {opt.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: PAD, borderRadius: RADIUS.md, gap: GAP },
  indicator: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: RADIUS.sm },
  tab: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.sm },
});
