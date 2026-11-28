import { Animated, StyleSheet, View } from 'react-native';

import { noticeA11yLabel } from '@/presentation/a11y/labels';
import { DECORATIVE } from '@/presentation/a11y/props';
import { Txt } from '@/presentation/components/txt';
import type { Tone } from '@/presentation/constants/tones';
import { RADIUS } from '@/presentation/constants/ui';
import { useTone } from '@/presentation/hooks/use-tone';
import { useEnterAnimation } from '@/presentation/motion/fade-in';

const ICONS: Record<Tone, string> = {
  info: 'ℹ️',
  warning: '⚠️',
  danger: '🚫',
  success: '✅',
  alert: '🔔',
  neutral: '•',
};

type Props = { tone?: Tone; title?: string; message: string };

export function NoticeBanner({ tone = 'info', title, message }: Props) {
  const colors = useTone(tone);
  const enter = useEnterAnimation();

  return (
    <Animated.View
      style={[styles.box, { backgroundColor: colors.bg }, enter]}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={noticeA11yLabel(tone, message, title)}>
      <Txt variant="body" style={styles.icon} {...DECORATIVE}>
        {ICONS[tone]}
      </Txt>
      <View style={styles.text}>
        {title ? (
          <Txt variant="label" style={{ color: colors.fg }}>
            {title}
          </Txt>
        ) : null}
        <Txt variant="small" style={{ color: colors.fg }}>
          {message}
        </Txt>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: RADIUS.md, alignItems: 'flex-start' },
  icon: { fontSize: 15, lineHeight: 20 },
  text: { flex: 1, gap: 2 },
});
