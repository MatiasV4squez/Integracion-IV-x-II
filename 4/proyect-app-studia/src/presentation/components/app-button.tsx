import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AnimatedPressable } from '@/presentation/motion/animated-pressable';
import { usePressScale } from '@/presentation/motion/use-press-scale';

import { Txt } from '@/presentation/components/txt';
import { RADIUS } from '@/presentation/constants/ui';
import { useTone } from '@/presentation/hooks/use-tone';
import { useUI } from '@/presentation/hooks/use-ui';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function AppButton({ label, onPress, variant = 'primary', size = 'md', disabled = false, style }: Props) {
  const ui = useUI();
  const danger = useTone('danger');
  const press = usePressScale();

  const palette = {
    primary: { bg: ui.primary, fg: ui.onPrimary, border: ui.primary },
    // Como el botón secundario de la web: fondo blanco, borde y texto azul.
    secondary: { bg: ui.surface, fg: ui.primaryText, border: ui.border },
    danger: { bg: danger.bg, fg: danger.fg, border: danger.bg },
    ghost: { bg: 'transparent', fg: ui.primaryText, border: 'transparent' },
  }[variant];

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: disabled ? 0.45 : 1 },
        press.scaleStyle,
        style,
      ]}>
      <Txt variant="label" style={{ color: palette.fg }}>
        {label}
      </Txt>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: RADIUS.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  md: { minHeight: 44, paddingHorizontal: 18 },
  sm: { minHeight: 36, paddingHorizontal: 12 },
});
