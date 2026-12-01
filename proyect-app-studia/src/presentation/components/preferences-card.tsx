import { Alert, Platform, StyleSheet, Switch, View } from 'react-native';

import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { SegmentedTabs } from '@/presentation/components/segmented-tabs';
import { Txt } from '@/presentation/components/txt';
import { useAuthStore } from '@/presentation/hooks/use-auth';
import { usePreferences } from '@/presentation/hooks/use-preferences';
import { useUI } from '@/presentation/hooks/use-ui';
import { notificaciones, preferencesStore } from '@/di/container';
import { PRUEBA_SEGUNDOS } from '@/application/notificaciones/notificaciones';
import type { ThemePreference } from '@/presentation/state/preferences-store';

const THEME_OPTIONS: { key: ThemePreference; label: string }[] = [
  { key: 'system', label: 'Sistema' },
  { key: 'light', label: 'Claro' },
  { key: 'dark', label: 'Oscuro' },
];

/** Al activarlas se pide el permiso del sistema; si no se concede, la preferencia queda desactivada. */
async function toggleNotifications(value: boolean) {
  if (value && !(await notificaciones.enable())) {
    preferencesStore.getState().setNotificationsEnabled(false);
    if (Platform.OS !== 'web') {
      Alert.alert('Permiso de notificaciones', 'Para recibir avisos, permite las notificaciones de Studia en los ajustes del dispositivo.');
    }
    return;
  }
  preferencesStore.getState().setNotificationsEnabled(value);
}

/** Programa un aviso en unos segundos para comprobar que las notificaciones llegan (también con la app cerrada). */
async function probarNotificacion() {
  if (await notificaciones.probar()) {
    Alert.alert('Aviso de prueba', `Llegará en ${PRUEBA_SEGUNDOS} segundos. Puedes salir de la app para verlo como notificación.`);
  } else {
    preferencesStore.getState().setNotificationsEnabled(false);
    Alert.alert('Permiso de notificaciones', 'Para recibir avisos, permite las notificaciones de Studia en los ajustes del dispositivo.');
  }
}

/** Datos de la cuenta y preferencias guardadas en el dispositivo (AsyncStorage). */
export function PreferencesCard() {
  const ui = useUI();
  const user = useAuthStore((state) => state.user);
  const theme = usePreferences((state) => state.theme);
  const notificationsEnabled = usePreferences((state) => state.notificationsEnabled);

  return (
    <Card>
      <Txt variant="h3">Cuenta y preferencias</Txt>
      {user ? (
        <View>
          <Txt variant="label">{user.name}</Txt>
          <Txt variant="caption" color="muted">
            {user.email} · {user.roles.map((role) => (role === 'tutee' ? 'Tutee' : role === 'tutor' ? 'Tutor' : 'Administrador')).join(' y ')}
          </Txt>
        </View>
      ) : null}

      <View style={styles.block}>
        <Txt variant="label" color="muted">
          Tema
        </Txt>
        <SegmentedTabs options={THEME_OPTIONS} value={theme} onChange={(key) => preferencesStore.getState().setTheme(key)} />
      </View>

      <View style={styles.row}>
        <View style={styles.flex}>
          <Txt variant="label">Notificaciones</Txt>
          <Txt variant="caption" color="muted">
            {Platform.OS === 'web' ? 'No disponibles en la versión web' : 'Solicitudes, confirmaciones y un recordatorio antes de cada tutoría'}
          </Txt>
        </View>
        <Switch
          value={notificationsEnabled}
          onValueChange={(value) => void toggleNotifications(value)}
          trackColor={{ false: ui.border, true: ui.primary }}
          thumbColor="#FFFFFF"
          accessibilityLabel="Activar notificaciones en la app"
        />
      </View>
      {notificationsEnabled && Platform.OS !== 'web' ? (
        <AppButton label="Enviar aviso de prueba" variant="ghost" size="sm" onPress={() => void probarNotificacion()} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
});
