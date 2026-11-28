import { StyleSheet, View } from 'react-native';

import { DECORATIVE } from '@/presentation/a11y/props';
import { SkeletonCard } from '@/presentation/motion/skeleton';

type Props = { message?: string; /** Tarjetas de relleno a mostrar. */ cards?: number };

/**
 * Estado de carga inicial: tarjetas "esqueleto" con la forma del contenido que viene, en vez de un
 * spinner. Se siente más rápido porque la pantalla ya tiene su estructura. El lector de pantalla
 * anuncia `message`.
 */
export function LoadingState({ message = 'Cargando…', cards = 3 }: Props) {
  return (
    <View style={styles.box} accessible accessibilityRole="progressbar" accessibilityLabel={message}>
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} {...DECORATIVE}>
          <SkeletonCard />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12, paddingVertical: 4 },
});
