import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Notifier } from '@/application/ports/notifier';

const CHANNEL_AVISOS = 'sesiones';
const CHANNEL_RECORDATORIOS = 'recordatorios';

// Con la app abierta los avisos también se muestran; los recordatorios discretos no suenan.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => ({
    shouldPlaySound: notification.request.content.data?.soft !== true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let channels: Promise<unknown> | null = null;
/** Android 8+: toda notificación necesita un canal. El de recordatorios es de importancia normal (sin pop-up). */
function ensureChannels() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channels ??= Promise.all([
    Notifications.setNotificationChannelAsync(CHANNEL_AVISOS, {
      name: 'Sesiones',
      // eslint-disable-next-line import/namespace -- falso positivo: el enum sí se exporta (export * de NotificationChannelManager.types)
      importance: Notifications.AndroidImportance.HIGH,
    }),
    Notifications.setNotificationChannelAsync(CHANNEL_RECORDATORIOS, {
      name: 'Recordatorios de tutorías',
      // eslint-disable-next-line import/namespace -- falso positivo: el enum sí se exporta (export * de NotificationChannelManager.types)
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0],
    }),
  ]);
  return channels;
}

let lastHandledResponse: string | null = null;

export const expoNotifier: Notifier = {
  async hasPermission() {
    return (await Notifications.getPermissionsAsync()).granted;
  },

  async ensurePermission() {
    // Android 13+: si no existe ningún canal, el sistema NO muestra el diálogo de permiso y la respuesta es "denegado".
    await ensureChannels();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  },

  async schedule({ key, sessionId, ruta, title, body, at, soft }) {
    await ensureChannels();
    const channelId = soft ? CHANNEL_RECORDATORIOS : CHANNEL_AVISOS;
    await Notifications.scheduleNotificationAsync({
      identifier: key,
      content: {
        title,
        body,
        data: { sessionId, ruta: ruta ?? '', soft: soft === true },
        sound: !soft,
        // iOS: "pasivo" llega a la lista sin encender la pantalla ni sonar.
        interruptionLevel: soft ? 'passive' : 'active',
      },
      trigger: at ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId } : { channelId },
    });
  },

  async listScheduled(prefix) {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.map((n) => n.identifier).filter((id) => id.startsWith(prefix));
  },

  async cancel(key) {
    await Notifications.cancelScheduledNotificationAsync(key);
  },

  onOpen(handler) {
    const open = (response: Notifications.NotificationResponse) => {
      const id = `${response.notification.request.identifier}:${response.notification.date}`;
      if (id === lastHandledResponse) return;
      lastHandledResponse = id;
      // La respuesta guardada persiste entre aperturas: se limpia para no volver a abrir la misma sesión.
      Notifications.clearLastNotificationResponse();
      const data = response.notification.request.content.data;
      const sessionId = typeof data?.sessionId === 'string' && data.sessionId ? data.sessionId : undefined;
      const ruta = typeof data?.ruta === 'string' && data.ruta ? data.ruta : undefined;
      // Los avisos del servidor y el de prueba no traen sesión ni pantalla: solo abren la app.
      if (sessionId || ruta) handler({ sessionId, ruta });
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    // App abierta desde cero al tocar el aviso: la respuesta ya llegó antes de escuchar.
    const initial = Notifications.getLastNotificationResponse();
    if (initial) open(initial);
    return () => subscription.remove();
  },
};
