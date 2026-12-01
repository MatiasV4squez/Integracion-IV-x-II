import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fieldA11yHint, fieldA11yLabel, passwordToggleA11yLabel } from '@/presentation/a11y/labels';
import { Txt } from '@/presentation/components/txt';
import { RADIUS } from '@/presentation/constants/ui';
import { useTone } from '@/presentation/hooks/use-tone';
import { useUI } from '@/presentation/hooks/use-ui';

type Props = TextInputProps & { label?: string; /** Mensaje de validación: pinta el borde de rojo y lo muestra debajo. */ error?: string };

/**
 * Campo de texto del rediseño. Si es de contraseña (`secureTextEntry`), muestra un botón con un ojo
 * para ver u ocultar lo escrito.
 */
export function TextField({ label, error, style, multiline, secureTextEntry, ...rest }: Props) {
  const ui = useUI();
  const danger = useTone('danger');
  const [visible, setVisible] = useState(false);
  const isPassword = !!secureTextEntry;

  return (
    <View style={styles.wrap}>
      {label ? (
        <Txt variant="label" color="muted">
          {label}
        </Txt>
      ) : null}
      <View>
        <TextInput
          accessibilityLabel={fieldA11yLabel(label, rest.placeholder)}
          accessibilityHint={fieldA11yHint(error)}
          placeholderTextColor={ui.muted}
          multiline={multiline}
          secureTextEntry={isPassword && !visible}
          style={[
            styles.input,
            multiline && styles.multiline,
            isPassword && styles.withToggle,
            { backgroundColor: ui.surface, borderColor: error ? danger.fg : ui.border, color: ui.text },
            style,
          ]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordToggleA11yLabel(visible)}
            accessibilityState={{ checked: visible }}
            hitSlop={6}
            onPress={() => setVisible((v) => !v)}
            style={styles.toggle}>
            <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={ui.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Txt variant="caption" style={{ color: danger.fg }} accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  input: { borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, minHeight: 46 },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  // Deja espacio a la derecha para el botón del ojo.
  withToggle: { paddingRight: 48 },
  // 44 x 44: zona táctil cómoda, centrada en la altura del campo.
  toggle: { position: 'absolute', right: 1, top: 1, bottom: 1, width: 44, alignItems: 'center', justifyContent: 'center' },
});
