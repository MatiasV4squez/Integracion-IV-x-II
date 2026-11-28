import type { ReactNode } from 'react';
import { Animated, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { RADIUS } from '@/presentation/constants/ui';
import { useUI } from '@/presentation/hooks/use-ui';
import { AnimatedPressable } from '@/presentation/motion/animated-pressable';
import { useEnterAnimation } from '@/presentation/motion/fade-in';
import { usePressScale } from '@/presentation/motion/use-press-scale';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Resalta la tarjeta con el color primario (elemento seleccionado). */
  selected?: boolean;
  accessibilityLabel?: string;
  /** Posición en una lista: la tarjeta entra después de las anteriores. */
  index?: number;
};

/** Tarjeta del rediseño. Aparece con una animación suave y, si es presionable, se hunde levemente al tocarla. */
export function Card({ children, style, onPress, selected = false, accessibilityLabel, index }: Props) {
  const ui = useUI();
  const enter = useEnterAnimation(index);
  const press = usePressScale();
  const base: ViewStyle = {
    backgroundColor: ui.surface,
    borderColor: selected ? ui.primary : ui.border,
    borderWidth: selected ? 2 : 1,
    boxShadow: ui.shadow,
  };

  if (!onPress) return <Animated.View style={[styles.card, base, style, enter]}>{children}</Animated.View>;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      // La escala y la entrada se combinan en una sola transformación.
      style={[styles.card, base, style, { opacity: enter.opacity, transform: [...enter.transform, ...press.scaleStyle.transform] }]}>
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.lg, padding: 16, gap: 10 },
});
