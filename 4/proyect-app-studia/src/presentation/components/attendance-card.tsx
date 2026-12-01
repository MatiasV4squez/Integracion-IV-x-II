import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { QrCode } from '@/presentation/components/qr-code';
import { QrScannerModal } from '@/presentation/components/qr-scanner-modal';
import { Txt } from '@/presentation/components/txt';
import { useUI } from '@/presentation/hooks/use-ui';
import { buildAttendancePayload, sessionCode } from '@/domain/sesiones/attendance-qr';
import type { Session } from '@/domain/sesiones/session';
import { formatTime } from '@/shared/format';
import { CHECKIN_WINDOW_MINUTES, type CheckInPhase } from '@/domain/sesiones/session-machine';

export type ScanOutcome = { ok: boolean; text: string };

type Props = {
  session: Session;
  phase: CheckInPhase;
  onCheckIn: () => void;
  /** Recibe el texto del QR escaneado y devuelve el resultado para mostrarlo bajo el botón. */
  onScan: (raw: string) => ScanOutcome;
};

/** QR de la sesión + registro de asistencia de ambos participantes (respalda la declaración de cierre). */
export function AttendanceCard({ session, phase, onCheckIn, onScan }: Props) {
  const ui = useUI();
  const [scanning, setScanning] = useState(false);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const active = session.status === 'confirmada';
  const mine = session.attendance?.mine;
  const theirs = session.attendance?.theirs;
  const otherRole = session.myRole === 'tutee' ? 'Tutor' : 'Tutee';
  const bothDone = !!mine && !!theirs;

  const hint =
    phase === 'early'
      ? `El check-in se habilita ${CHECKIN_WINDOW_MINUTES} min antes del inicio.`
      : phase === 'open'
        ? 'Muestra tu QR o escanea el de la otra persona para registrar la asistencia.'
        : 'El horario de la sesión ya terminó.';

  const handleScanned = (raw: string) => {
    setScanning(false);
    setOutcome(onScan(raw));
  };

  return (
    <Card style={styles.card}>
      <Txt variant="caption" color="muted" style={styles.title}>
        {active ? 'CÓDIGO QR DE ASISTENCIA' : 'COMPROBANTE DE ASISTENCIA'}
      </Txt>

      <View style={styles.tile}>
        <QrCode value={buildAttendancePayload(session.id, session.myRole)} color={ui.qr} />
      </View>
      <Txt variant="caption" color="muted" style={styles.code}>
        {sessionCode(session.id)}
      </Txt>

      <View style={[styles.box, { backgroundColor: ui.surfaceAlt }]}>
        <Row label="Tu asistencia" value={mine ? `✓ Registrada ${formatTime(mine)}` : 'Pendiente'} done={!!mine} />
        <Row label={`Asistencia del ${otherRole}`} value={theirs ? `✓ Registrada ${formatTime(theirs)}` : 'Pendiente'} done={!!theirs} />
      </View>

      {active ? (
        <>
          <AppButton label={mine ? '✓ Asistencia registrada' : 'Registrar mi asistencia'} disabled={!!mine || phase !== 'open'} onPress={onCheckIn} />
          <AppButton
            label={`Escanear el QR del ${otherRole}`}
            variant="secondary"
            disabled={bothDone || phase !== 'open'}
            onPress={() => {
              setOutcome(null);
              setScanning(true);
            }}
          />
          {outcome ? <NoticeBanner tone={outcome.ok ? 'success' : 'danger'} message={outcome.text} /> : null}
          {!mine ? (
            <Txt variant="caption" color="muted" style={styles.center}>
              {hint}
            </Txt>
          ) : null}
          <QrScannerModal visible={scanning} onClose={() => setScanning(false)} onScanned={handleScanned} />
        </>
      ) : null}
    </Card>
  );
}

function Row({ label, value, done }: { label: string; value: string; done: boolean }) {
  return (
    <View style={styles.row}>
      <Txt variant="small" color="muted">
        {label}
      </Txt>
      <Txt variant="label" color={done ? 'primary' : 'muted'}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'stretch', gap: 12 },
  title: { textAlign: 'center', letterSpacing: 1.4, fontWeight: '700' },
  tile: { alignSelf: 'center', padding: 14, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E8F0' },
  code: { textAlign: 'center', letterSpacing: 1.6 },
  center: { textAlign: 'center' },
  box: { padding: 12, borderRadius: 14, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
});
