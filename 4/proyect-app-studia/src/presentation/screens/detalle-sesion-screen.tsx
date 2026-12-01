import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { isApiEnabled, useCases } from '@/di/container';
import { AppButton } from '@/presentation/components/app-button';
import { AttendanceCard, type ScanOutcome } from '@/presentation/components/attendance-card';
import { Avatar } from '@/presentation/components/avatar';
import { Card } from '@/presentation/components/card';
import { DeclareResultSection } from '@/presentation/components/detalle-sesion/declare-result-section';
import { DemoPanel } from '@/presentation/components/detalle-sesion/demo-panel';
import { MaterialsSection } from '@/presentation/components/detalle-sesion/materials-section';
import { RateSessionCard } from '@/presentation/components/detalle-sesion/rate-session-card';
import { ReportSection } from '@/presentation/components/detalle-sesion/report-section';
import { EmptyState } from '@/presentation/components/empty-state';
import { MATERIAL_KINDS } from '@/presentation/components/material-item';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SessionTimerCard } from '@/presentation/components/session-timer-card';
import { TicketCard } from '@/presentation/components/ticket-card';
import { TicketHeader } from '@/presentation/components/ticket-header';
import { Txt } from '@/presentation/components/txt';
import { STATUS_META } from '@/presentation/constants/session-status';
import { useAsync } from '@/presentation/hooks/use-async';
import { useAuth } from '@/presentation/hooks/use-auth';
import { useUI } from '@/presentation/hooks/use-ui';
import { useSessions } from '@/presentation/hooks/use-sessions';
import { ROUTES } from '@/presentation/navigation/access';
import type { RemoteResult } from '@/presentation/state/sessions-store';
import { scanCounterpartQr } from '@/domain/sesiones/attendance-qr';
import type { ClosureResult, MaterialKind, Session } from '@/domain/sesiones/session';
import { formatDateTime, formatDayLong, formatTime, plural } from '@/shared/format';
import {
  addMaterial,
  cancelSession,
  checkIn,
  CLOSURE_TIMEOUT_HOURS,
  declareResult,
  getAvailableActions,
  getCheckInPhase,
  hasReachedConfirmed,
  rateSession,
  reportSession,
  requestExpiresAt,
  respondToRequest,
  type FlowResult,
  type SessionAction,
} from '@/domain/sesiones/session-machine';

type Props = { sessionId?: string };

/** CU-09 / CU-10 / CU-11: detalle de sesión con contenido, materiales, acciones por estado y panel de demo. */
export default function DetalleSesionScreen({ sessionId }: Props) {
  const router = useRouter();
  const ui = useUI();
  const { sessions, now, run, lastViewedId, setLastViewed, remote } = useSessions();
  const { user } = useAuth();
  const api = isApiEnabled();
  const [busy, setBusy] = useState(false);

  const listed =
    sessions.find((s) => s.id === sessionId) ?? sessions.find((s) => s.id === lastViewedId) ?? sessions.find((s) => s.status === 'confirmada') ?? sessions[0];

  // Con backend se pide el detalle (GET /sessions/:id): lugar o enlace, declaraciones y las acciones que
  // el servidor permite. La clave cambia cuando la lista se recarga tras una acción, así se vuelve a pedir.
  const detailKey = api && listed ? `detalle:${listed.id}:${listed.status}:${listed.events.length}:${listed.myRating ?? ''}` : null;
  const detail = useAsync(detailKey, (signal) => useCases.sesiones.detalle(listed!.id, signal));
  const remoteDetail = detail.data?.session.id === listed?.id ? detail.data : undefined;
  const session = listed && remoteDetail ? { ...listed, ...remoteDetail.session, report: listed.report } : listed;

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const viewedId = listed?.id;
  useEffect(() => {
    if (viewedId) setLastViewed(viewedId);
  }, [viewedId, setLastViewed]);

  // Al cambiar de sesión se limpia el aviso (sincronizado durante el render, no en un efecto, siguiendo el
  // patrón de React para "adjusting state when a prop changes"). Los formularios de los componentes hijos
  // se reinician solos porque reciben `key={session.id}`.
  const [feedbackSessionId, setFeedbackSessionId] = useState(session?.id);
  if (session?.id !== feedbackSessionId) {
    setFeedbackSessionId(session?.id);
    setFeedback(null);
  }

  if (!session) {
    return (
      <ScreenContainer>
        <EmptyState icon="📄" title="No hay sesiones para mostrar" message="Reserva una tutoría y aparecerá aquí." />
        <AppButton label="Buscar tutorías disponibles" onPress={() => router.navigate(ROUTES.buscar)} />
      </ScreenContainer>
    );
  }

  const id = session.id;
  const iAmTutee = session.myRole === 'tutee';
  const actions: SessionAction[] = remoteDetail
    ? [...remoteDetail.actions, ...(hasReachedConfirmed(session.status) && !session.report ? (['reportar'] as const) : [])]
    : getAvailableActions({
        status: session.status,
        role: session.myRole,
        startsAt: session.startsAt,
        now,
        alreadyRated: session.myRating !== undefined,
        alreadyDeclared: !!session.declaration?.mine,
        alreadyReported: !!session.report,
      });
  const has = (a: (typeof actions)[number]) => actions.includes(a);

  const act = (op: Parameters<typeof run>[0], okText: string) => {
    const res: FlowResult = run(op);
    setFeedback({ ok: res.ok, text: res.ok ? okText : res.error });
    return res.ok;
  };

  /**
   * Acción con contraparte en el backend: con API se aplica en el micro (y se recarga);
   * en modo demo se aplica sobre session-machine.
   */
  const perform = async (op: Parameters<typeof run>[0], remoteCall: () => Promise<RemoteResult>, okText: string) => {
    if (!api) return act(op, okText);
    if (busy) return false;
    setBusy(true);
    const res = await remoteCall();
    setBusy(false);
    setFeedback({ ok: res.ok, text: res.ok ? okText : res.error });
    return res.ok;
  };

  const submitRating = (rating: number, comment: string) =>
    perform(
      (st) => rateSession(st, id, rating, comment),
      () => remote.rate(id, rating),
      '¡Gracias! Tu calificación quedó registrada y no se puede editar.',
    );

  const submitReport = (reason: string, description: string) =>
    perform(
      (st) => reportSession(st, id, reason, description),
      () => remote.report(session, reason, description),
      'Reporte enviado. Quedó Pendiente de revisión por un administrador.',
    );

  const submitMaterial = (kind: MaterialKind, title: string) => {
    const kindLabel = MATERIAL_KINDS.find((k) => k.key === kind)?.label ?? 'Material';
    return act(
      (st) =>
        addMaterial(st, id, {
          id: `${id}-m${session.materials.length + 1}`,
          title: title || `${kindLabel} ${session.materials.length + 1}`,
          kind,
          meta: 'PDF · demo',
          uploadedBy: user?.name ?? '',
        }),
      'Material subido a la sesión.',
    );
  };

  /** El usuario escaneó el QR de la contraparte: se registra la asistencia de ambos. */
  const scanQr = (raw: string): ScanOutcome => {
    const res = run((st) => scanCounterpartQr(st, id, raw));
    return res.ok
      ? { ok: true, text: 'QR leído: la asistencia de ambos quedó registrada.' }
      : { ok: false, text: res.error };
  };

  const canUpload = ['confirmada', 'pendiente_cierre', 'completada'].includes(session.status);
  const openTutorProfile = () => router.push({ pathname: ROUTES.tutorPerfil, params: { id: session.tutor.id, subject: session.subject.code } });

  const { mine, theirs } = session.declaration ?? {};
  const notice = getNotice(session, mine, theirs);
  const phase = getCheckInPhase(session.startsAt, session.endsAt, now);
  const showQr = ['confirmada', 'pendiente_cierre', 'completada'].includes(session.status);
  // Confirmada: el reloj aparece recién cuando la sesión empieza (antes basta el horario y el recordatorio).
  const showTimer = session.status === 'pendiente' || (session.status === 'confirmada' && Date.parse(now) >= Date.parse(session.startsAt));
  const goBack = () => (router.canGoBack() ? router.back() : router.navigate(ROUTES.historial));

  return (
    <View style={[styles.flex, { backgroundColor: ui.bg }]}>
      <TicketHeader title="Detalle de sesión" subtitle={`Tutoría · ${session.subject.code}`} status={session.status} onBack={goBack} />
      <ScreenContainer topInset={false}>
        {/* Ticket: materia, rol, lugar y horario */}
        <TicketCard
          overline={`UCT Tutorías · ${session.subject.code}`}
          title={session.subject.name}
          subtitle={formatDayLong(session.startsAt)}
          chipLabel="Tu rol"
          chipValue={iAmTutee ? 'Tutee' : 'Tutor'}
          columns={[
            { label: 'Lugar', value: session.place ?? 'Por definir', flex: 1.9 },
            { label: 'Inicio', value: formatTime(session.startsAt) },
            { label: 'Término', value: formatTime(session.endsAt) },
          ]}
        />

        {notice ? <NoticeBanner tone={notice.tone} message={notice.message} /> : null}
        {session.report ? (
          <NoticeBanner tone="warning" title="Reporte enviado" message={`Motivo: ${session.report.reason}. Pendiente de revisión por un administrador.`} />
        ) : null}
        {feedback ? <NoticeBanner tone={feedback.ok ? 'success' : 'danger'} message={feedback.text} /> : null}

        {showTimer ? <SessionTimerCard session={session} now={now} /> : null}
        {showQr ? (
          <AttendanceCard
            session={session}
            phase={phase}
            onCheckIn={() => act((st) => checkIn(st, id), '¡Asistencia registrada! Quedó respaldada con el QR de la sesión.')}
            onScan={scanQr}
          />
        ) : null}

        {/* Acciones */}
        {actions.some((a) => a !== 'reportar') || has('reportar') ? (
          <Card>
            <Txt variant="h3">Acciones</Txt>
            {has('aceptar') ? (
              <AppButton
                label="Aceptar solicitud"
                disabled={busy}
                onPress={() => perform((s) => respondToRequest(s, id, true), () => remote.respond(id, true), 'Solicitud aceptada: la sesión quedó Confirmada.')}
              />
            ) : null}
            {has('rechazar') ? (
              <AppButton
                label="Rechazar solicitud"
                variant="secondary"
                disabled={busy}
                onPress={() => perform((s) => respondToRequest(s, id, false), () => remote.respond(id, false), 'Solicitud rechazada.')}
              />
            ) : null}
            {has('cancelar') ? (
              <AppButton
                label={session.status === 'pendiente' ? 'Retirar solicitud' : 'Cancelar sesión'}
                variant="danger"
                disabled={busy}
                onPress={() =>
                  perform(
                    (s) => cancelSession(s, id),
                    () => remote.cancel(id),
                    session.status === 'pendiente' ? 'Solicitud retirada. El horario quedó libre.' : 'Sesión cancelada. El cupo quedó liberado.',
                  )
                }
              />
            ) : null}
            {has('declarar_resultado') ? (
              <DeclareResultSection
                busy={busy}
                onDeclare={(result: ClosureResult) =>
                  perform((st) => declareResult(st, id, result), () => remote.declare(session, result), `Declaraste: ${STATUS_META[result].label}.`)
                }
              />
            ) : null}
            {has('reportar') ? <ReportSection key={id} busy={busy} onSubmit={submitReport} /> : null}
          </Card>
        ) : null}

        {/* Participantes */}
        <Card>
          <Txt variant="h3">Participantes</Txt>
          <Person
            name={session.tutor.name}
            role="Tutor"
            extra={
              session.tutor.reputation !== null
                ? `★ ${session.tutor.reputation.toFixed(1)} · ${plural(session.tutor.ratingsCount, 'reseña', 'reseñas')}`
                : 'Sin reseñas aún'
            }
            action={iAmTutee ? <AppButton label="Ver perfil" size="sm" variant="secondary" onPress={openTutorProfile} /> : undefined}
          />
          <Person name={session.tutee.name} role="Tutee" />
          <Info label="Solicitada" value={formatDateTime(session.createdAt)} />
          {session.topic ? <Info label="Unidad" value={session.topic} /> : null}
          {session.meetingLink ? <Info label="Enlace" value={session.meetingLink} /> : null}
        </Card>

        {/* Contenido */}
        <Card>
          <Txt variant="h3">Contenido de la tutoría</Txt>
          {session.requestNote ? (
            <View style={styles.gap2}>
              <Txt variant="caption" color="muted">
                {iAmTutee ? 'LO QUE PEDISTE REFORZAR' : 'LO QUE PIDIÓ REFORZAR'}
              </Txt>
              <Txt variant="body">“{session.requestNote}”</Txt>
            </View>
          ) : null}
          {session.notes ? (
            <View style={styles.gap2}>
              <Txt variant="caption" color="muted">
                RESUMEN DE LA SESIÓN
              </Txt>
              <Txt variant="body">{session.notes}</Txt>
            </View>
          ) : null}
          {!session.requestNote && !session.notes ? (
            <Txt variant="small" color="muted">
              Aún no hay resumen. Se agregará cuando se realice la tutoría.
            </Txt>
          ) : null}

          <MaterialsSection
            key={id}
            materials={session.materials}
            canUpload={canUpload}
            onUpload={submitMaterial}
            onOpen={(m) => setFeedback({ ok: true, text: `Abriendo “${m.title}” (demo, sin archivo real).` })}
          />
        </Card>

        {/* Calificación */}
        <RateSessionCard key={id} session={session} canRate={has('calificar')} busy={busy} onSubmit={submitRating} />

        {/* Historial de estados */}
        <Card>
          <Txt variant="h3">Historial de estados</Txt>
          {session.events.map((event, index) => {
            const last = index === session.events.length - 1;
            return (
              <View key={`${event.status}-${event.at}`} style={styles.timelineRow}>
                <View style={styles.rail}>
                  <View style={[styles.dot, { backgroundColor: last ? ui.primary : ui.border }]} />
                  {!last ? <View style={[styles.line, { backgroundColor: ui.border }]} /> : null}
                </View>
                <View style={styles.timelineText}>
                  <Txt variant="label">{STATUS_META[event.status].label}</Txt>
                  <Txt variant="caption" color="muted">
                    {formatDateTime(event.at)}
                  </Txt>
                </View>
              </View>
            );
          })}
        </Card>

        {/* Siguiente paso */}
        {iAmTutee ? (
          <Card>
            <Txt variant="h3">¿Qué sigue?</Txt>
            <AppButton
              label={`Reservar otra hora con ${session.tutor.name.split(' ')[0]}`}
              onPress={() => router.navigate({ pathname: ROUTES.buscar, params: { tutor: session.tutor.id, subject: session.subject.code } })}
            />
            <AppButton
              label={`Buscar otro tutor de ${session.subject.name}`}
              variant="secondary"
              onPress={() => router.navigate({ pathname: ROUTES.buscar, params: { subject: session.subject.code } })}
            />
            <AppButton label="Volver al historial" variant="ghost" onPress={() => router.navigate(ROUTES.historial)} />
          </Card>
        ) : (
          <AppButton label="Volver al historial" variant="secondary" onPress={() => router.navigate(ROUTES.historial)} />
        )}

        {/* Panel de demostración: simula lo que haría el backend / la contraparte (solo sin API) */}
        {api ? null : <DemoPanel key={id} session={session} act={act} />}
      </ScreenContainer>
    </View>
  );
}

function getNotice(session: Session, mine?: ClosureResult, theirs?: ClosureResult) {
  const isTutor = session.myRole === 'tutor';
  switch (session.status) {
    case 'pendiente': {
      const deadline = formatDateTime(requestExpiresAt(session.createdAt));
      return {
        tone: 'warning' as const,
        message: isTutor
          ? `Tienes hasta el ${deadline} para responder esta solicitud.`
          : `Esperando respuesta del tutor. Si no responde antes del ${deadline}, la solicitud expira.`,
      };
    }
    case 'confirmada':
      return {
        tone: 'info' as const,
        message: `Tutoría confirmada para el ${formatDateTime(session.startsAt)}. Te enviaremos un recordatorio antes de que empiece. Puedes cancelar hasta la hora de inicio.`,
      };
    case 'pendiente_cierre':
      if (mine) {
        return {
          tone: 'alert' as const,
          message: `Declaraste “${STATUS_META[mine].label}”. Esperando a la contraparte: si no responde en ${CLOSURE_TIMEOUT_HOURS} h, se acepta tu declaración.`,
        };
      }
      if (theirs) {
        return { tone: 'alert' as const, message: `La contraparte declaró “${STATUS_META[theirs].label}”. Declara tu resultado para cerrar la sesión.` };
      }
      return {
        tone: 'alert' as const,
        message:
          `La sesión ya terminó: ambas partes deben declarar el resultado. Si la otra parte no responde en ${CLOSURE_TIMEOUT_HOURS} h, se acepta la primera declaración.` +
          (session.attendance?.mine && session.attendance?.theirs
            ? ' Ambos registraron asistencia con el QR: lo esperable es declarar “La sesión se realizó”.'
            : ''),
      };
    case 'en_conflicto':
      return { tone: 'danger' as const, message: 'Las declaraciones no coinciden. La sesión queda bloqueada hasta la revisión de un administrador.' };
    case 'rechazada':
    case 'expirada':
      return { tone: 'neutral' as const, message: 'Esta solicitud no se concretó, por lo que no hubo sesión.' };
    default:
      return null;
  }
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Txt variant="small" color="muted" style={styles.infoLabel}>
        {label}
      </Txt>
      <Txt variant="small" style={styles.flex}>
        {value}
      </Txt>
    </View>
  );
}

function Person({ name, role, extra, action }: { name: string; role: string; extra?: string; action?: ReactNode }) {
  return (
    <View style={styles.personRow}>
      <Avatar name={name} size={40} />
      <View style={styles.flex}>
        <Txt variant="label">{name}</Txt>
        <Txt variant="caption" color="muted">
          {role}
          {extra ? ` · ${extra}` : ''}
        </Txt>
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  infoRow: { flexDirection: 'row', gap: 12 },
  infoLabel: { width: 76 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  gap2: { gap: 2 },
  timelineRow: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  line: { width: 2, flex: 1, marginVertical: 2 },
  timelineText: { flex: 1, paddingBottom: 12 },
});
