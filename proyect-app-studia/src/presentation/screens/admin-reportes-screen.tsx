import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import { ACCIONES_REPORTE, ESTADOS_REPORTE, type AccionReporte, type Reporte } from '@/domain/moderacion/moderacion';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { EmptyState } from '@/presentation/components/empty-state';
import { ErrorState } from '@/presentation/components/error-state';
import { LoadingState } from '@/presentation/components/loading-state';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { ToneBadge } from '@/presentation/components/status-badge';
import { TextField } from '@/presentation/components/text-field';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { errorMessage } from '@/shared/errors';
import { formatDateTime } from '@/shared/format';

/** Administración: reportes de conducta pendientes (RF23). Desestimar, marcar al usuario o suspender su cuenta; un reporte se resuelve una sola vez (BR10). */
export default function AdminReportesScreen() {
  const consulta = useAsync('moderacion:reportes', useCases.moderacion.reportes);
  const reportes = consulta.data ?? [];

  const [abierto, setAbierto] = useState<string | null>(null);
  const [comentario, setComentario] = useState('');
  const [confirmaSuspension, setConfirmaSuspension] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; text: string } | null>(null);

  const abrir = (id: string) => {
    setAbierto((actual) => (actual === id ? null : id));
    setComentario('');
    setConfirmaSuspension(false);
    setResultado(null);
  };

  const resolver = async (reporte: Reporte, accion: AccionReporte) => {
    // Suspender bloquea la cuenta (BR09): se pide un segundo toque para confirmar.
    if (accion === 'SUSPENDER' && !confirmaSuspension) {
      setConfirmaSuspension(true);
      return;
    }
    if (ocupado) return;
    setOcupado(true);
    setResultado(null);
    try {
      await useCases.moderacion.resolverReporte(reporte, accion, comentario);
      setResultado({ ok: true, text: `Reporte resuelto: ${ESTADOS_REPORTE[ACCIONES_REPORTE[accion].resultado].etiqueta.toLowerCase()} (${reporte.nombreReportado}).` });
      setAbierto(null);
      setComentario('');
      setConfirmaSuspension(false);
      consulta.refresh();
    } catch (e) {
      setResultado({ ok: false, text: errorMessage(e, 'No se pudo resolver el reporte.') });
      setConfirmaSuspension(false);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <ScreenContainer topInset={false} refreshing={consulta.isRefreshing} onRefresh={consulta.refresh}>
      <View style={styles.gap4}>
        <Txt variant="h1">Reportes de conducta</Txt>
        <Txt variant="small" color="muted">
          Revisa lo ocurrido y decide. Marcar o suspender requiere indicar el motivo.
        </Txt>
      </View>

      {resultado ? <NoticeBanner tone={resultado.ok ? 'success' : 'danger'} message={resultado.text} /> : null}

      <SectionHeader title={`Pendientes (${reportes.length})`} actionLabel="Actualizar" onAction={consulta.refresh} />
      {consulta.isLoading ? <LoadingState message="Cargando reportes…" /> : null}
      {consulta.error && !consulta.data ? <ErrorState message={consulta.error.message} onRetry={consulta.refresh} /> : null}
      {consulta.data && reportes.length === 0 ? <EmptyState icon="✅" title="Sin reportes pendientes" message="No hay reportes esperando revisión." /> : null}

      {reportes.map((r) => {
        const activo = r.idReporte === abierto;
        const estado = ESTADOS_REPORTE[r.estado];
        return (
          <Card key={r.idReporte} onPress={activo ? undefined : () => abrir(r.idReporte)} accessibilityLabel={`Reporte contra ${r.nombreReportado}`}>
            <View style={styles.between}>
              <View style={styles.flex}>
                <Txt variant="label">{r.titulo}</Txt>
                <Txt variant="caption" color="muted">
                  {r.nombreReportador} reportó a {r.nombreReportado} · {formatDateTime(r.fechaCreacion)}
                </Txt>
              </View>
              <ToneBadge tone={estado.tono} label={estado.etiqueta} />
            </View>

            {activo ? (
              <View style={styles.gap8}>
                <Txt variant="small">{r.descripcion}</Txt>
                <Txt variant="caption" color="muted">
                  Sesión #{r.idSesion}
                </Txt>
                <TextField label="Motivo o comentario" placeholder="Ej: Se comprobó trato irrespetuoso" value={comentario} onChangeText={setComentario} multiline />
                <AppButton label="Desestimar reporte" variant="secondary" disabled={ocupado} onPress={() => resolver(r, 'DESESTIMAR')} />
                <AppButton label="Marcar al usuario" variant="secondary" disabled={ocupado} onPress={() => resolver(r, 'MARCAR')} />
                <AppButton
                  label={confirmaSuspension ? `Confirmar: suspender a ${r.nombreReportado}` : 'Suspender cuenta'}
                  variant="danger"
                  disabled={ocupado}
                  onPress={() => resolver(r, 'SUSPENDER')}
                />
                <AppButton label="Cerrar" variant="ghost" size="sm" onPress={() => abrir(r.idReporte)} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gap4: { gap: 4 },
  gap8: { gap: 8, marginTop: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
});
