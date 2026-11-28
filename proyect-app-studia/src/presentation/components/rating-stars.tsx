import { Pressable, StyleSheet, View } from 'react-native';

import { ratingA11yLabel, starA11yLabel } from '@/presentation/a11y/labels';
import { Txt } from '@/presentation/components/txt';
import { useUI } from '@/presentation/hooks/use-ui';
import { RATING } from '@/shared/app-config';

const STEPS = Array.from({ length: RATING.MAX - RATING.MIN + 1 }, (_, i) => RATING.MIN + i);

type Props = {
  /** Valor entero de 1 a 5 (BR19). */
  value: number;
  /** Si se entrega, las estrellas son seleccionables. */
  onChange?: (value: number) => void;
  size?: number;
};

export function RatingStars({ value, onChange, size = 20 }: Props) {
  const ui = useUI();

  return (
    <View
      style={styles.row}
      // Solo lectura: una imagen con su valor. Seleccionable: un grupo de opciones (radio).
      accessible={!onChange}
      accessibilityRole={onChange ? 'radiogroup' : 'image'}
      accessibilityLabel={onChange ? `Calificación, ${value ? ratingA11yLabel(value) : 'sin elegir'}` : ratingA11yLabel(value)}>
      {STEPS.map((n) => {
        const filled = n <= value;
        const star = (
          <Txt style={{ fontSize: size, lineHeight: size + 6, color: filled ? ui.star : ui.border }}>★</Txt>
        );
        return onChange ? (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={starA11yLabel(n)}
            accessibilityState={{ checked: n === value }}
            hitSlop={6}
            onPress={() => onChange(n)}>
            {star}
          </Pressable>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 2 } });
