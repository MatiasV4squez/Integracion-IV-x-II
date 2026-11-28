import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useEffect, useRef } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';

import { AppButton } from '@/presentation/components/app-button';
import { Txt } from '@/presentation/components/txt';
import { useUI } from '@/presentation/hooks/use-ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Texto del primer QR leído (la cámara se cierra sola al entregarlo). */
  onScanned: (data: string) => void;
};

/** Escáner de QR a pantalla completa con expo-camera. Pide el permiso de cámara la primera vez. */
export function QrScannerModal({ visible, onClose, onScanned }: Props) {
  const ui = useUI();
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  useEffect(() => {
    if (visible) handled.current = false;
  }, [visible]);

  // La cámara puede emitir varias lecturas del mismo QR antes de cerrarse: solo se entrega la primera.
  const onBarcodeScanned = ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    handled.current = true;
    onScanned(data);
  };

  const granted = permission?.granted === true;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.flex, { backgroundColor: '#000000' }]}>
        {granted ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onBarcodeScanned}
              accessibilityLabel="Cámara para escanear el QR de asistencia"
            />
            <View pointerEvents="none" style={styles.overlay}>
              <View style={[styles.frame, { borderColor: '#FFFFFF' }]} />
              <Txt variant="small" style={styles.hint}>
                Apunta al QR de la otra persona
              </Txt>
            </View>
          </>
        ) : (
          <View style={[styles.center, { backgroundColor: ui.bg }]}>
            <Txt variant="h3" style={styles.text}>
              Permiso de cámara
            </Txt>
            <Txt variant="body" color="muted" style={styles.text}>
              {permission === null
                ? 'Comprobando el permiso…'
                : 'Studia necesita la cámara solo para leer el QR de asistencia de la otra persona. No guarda fotos ni video.'}
            </Txt>
            {permission && !permission.granted && permission.canAskAgain ? <AppButton label="Permitir cámara" onPress={() => void requestPermission()} /> : null}
            {permission && !permission.granted && !permission.canAskAgain && Platform.OS !== 'web' ? (
              <AppButton label="Abrir ajustes" onPress={() => void Linking.openSettings()} />
            ) : null}
          </View>
        )}
        <View style={styles.close}>
          <AppButton label="Cerrar" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'stretch', justifyContent: 'center', padding: 24, gap: 14 },
  text: { textAlign: 'center' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 16 },
  frame: { width: 240, height: 240, borderWidth: 3, borderRadius: 24 },
  hint: { color: '#FFFFFF', textAlign: 'center' },
  close: { position: 'absolute', left: 24, right: 24, bottom: 36 },
});
