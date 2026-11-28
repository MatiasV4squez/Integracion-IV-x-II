import { StyleSheet, View } from 'react-native';

import { DECORATIVE } from '@/presentation/a11y/props';
import { Txt } from '@/presentation/components/txt';
import { AVATAR_PALETTE } from '@/presentation/constants/ui';
import { initials } from '@/shared/format';

function pick(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const { bg, fg } = pick(name);
  return (
    <View
      // Decorativo: el nombre siempre aparece al lado; leer las iniciales solo agrega ruido.
      {...DECORATIVE}
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Txt variant="label" style={{ color: fg, fontSize: Math.round(size * 0.36) }}>
        {initials(name)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({ circle: { alignItems: 'center', justifyContent: 'center' } });
