import { StyleSheet, View } from 'react-native';

import { capacityA11yLabel } from '@/presentation/a11y/labels';
import { DECORATIVE } from '@/presentation/a11y/props';
import { Txt } from '@/presentation/components/txt';
import { useTone } from '@/presentation/hooks/use-tone';
import { useUI } from '@/presentation/hooks/use-ui';

type Props = { enrolled: number; capacity: number };

/** Cupos del bloque: capacidad máxima y cuántos inscritos lleva. */
export function CapacityMeter({ enrolled, capacity }: Props) {
  const ui = useUI();
  const full = enrolled >= capacity;
  const tone = useTone(full ? 'danger' : enrolled / capacity >= 0.6 ? 'warning' : 'success');

  return (
    <View style={styles.wrap} accessible accessibilityRole="text" accessibilityLabel={capacityA11yLabel(enrolled, capacity)}>
      <View style={styles.bars} {...DECORATIVE}>
        {Array.from({ length: capacity }, (_, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: i < enrolled ? tone.fg : ui.border }]} />
        ))}
      </View>
      <Txt variant="caption" style={{ color: full ? tone.fg : ui.muted }}>
        {full ? 'Completo' : `Inscritos ${enrolled}/${capacity}`}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { flex: 1, height: 5, borderRadius: 3, maxWidth: 28 },
});
