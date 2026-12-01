import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import { ACCIONES_REPORTE, COMENTARIO, ESTADOS_REPORTE, estaPendiente, type AccionReporte, type EstadoReporte, type Reporte } from '@/domain/moderacion/moderacion';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { EmptyState } from '@/presentation/components/empty-state';
import { ErrorState } from '@/presentation/components/error-state';
import { LoadMore } from '@/presentation/components/load-more';
import { LoadingState } from '@/presentation/components/loading-state';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { SegmentedTabs } from '@/presentation/components/segmented-tabs';
import { ToneBadge } from '@/presentation/components/status-badge';
import { TextField } from '@/presentation/components/text-field';
import { Txt } from '@/presentation/components/txt';
import { usePaginated } from '@/presentation/hooks/use-paginated';
import { errorMessage } from '@/shared/errors';
import { formatDateTime } from '@/shared/format';

type Filtro = EstadoReporte | 'TODOS';

const FILTROS: { key: Filtro; label: string }[] = [
  { key: 'PENDIENTE', label: 'Pendientes' },
  { key: 'ADVERTIDO', label: 'Advertidos' },
  { key: 'SUSPENDIDO', label: 'Suspend.' },
  { key: 'TODOS', label: 'Todos' },
];

/** Administración: reportes de conducta (RF23). Desestimar, advertir o suspender; un reporte se resuelve una sola vez (BR10). */
export default function AdminReportesScreen() {
  const [filtro, setFiltro] = useState<Filtro>('PENDIENTE');
  const estado = filtro === 'TODOS' ? undefined : filtro;
  const consulta = usePaginated(`moderacion:reportes:${filtro}`, (pagina, signal) => useCases.moderacion.reportes(estado, pagina, signal));
  const reportes = consulta.items ?? [];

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

  const cambiarFiltro = (f: Filtro) => {
    setFiltro(f);
    setAbierto(null);
  };

  const resolver = async (reporte: Reporte, accion: AccionReporte) => {
    // Suspender bloquea la cuenta y revoca sus sesiones (BR09): se pide un segundo toque para confirmar.
    if (accion === 'SUSPENDER' && !confirmaSuspension) {
      setConfirmaSuspension(true);
      return;
    }
    if (ocupado) return;
    setOcupado(true);
    setResultado(null);
    try {
      await useCases.moderacion.resolverReporte(reporte, accion, comentario);
      setResultado({ ok: true, text: `Reporte resuelto como "${ESTADOS_REPORTE[ACCIONES_REPORTE[accion].resultado].etiqueta.toLowerCase()}" (${reporte.nombreReportado}).` });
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
          Revisa lo ocurrido y decide. Advertir o suspender requiere indicar el motivo.
        </Txt>
      </View>

      <SegmentedTabs options={FILTROS} value={filtro} onChange={cambiarFiltro} />

      {resultado ? <NoticeBanner tone={resultado.ok ? 'success' : 'danger'} message={resultado.text} /> : null}

      <SectionHeader title={`${FILTROS.find((f) => f.key === filtro)?.label} (${consulta.total})`} actionLabel="Actualizar" onAction={consulta.refresh} />
      {consulta.isLoading ? <LoadingState message="Cargando reportes…" /> : null}
      {consulta.error && !consulta.items ? <ErrorState message={consulta.error.message} onRetry={consulta.refresh} /> : null}
      {consulta.items && reportes.length === 0 ? (
        <EmptyState icon="✅" title="Sin reportes" message={filtro === 'PENDIENTE' ? 'No hay reportes esperando revisión.' : 'No hay reportes con este estado.'} />
      ) : null}

      {reportes.map((r) => {
        const activo = r.idReporte === abierto;
        const estadoInfo = ESTADOS_REPORTE[r.estado];
        const pendiente = estaPendiente(r);
        return (
          <Card
            key={r.idReporte}
            onPress={activo ? undefined : () => abrir(r.idReporte)}
            accessibilityLabel={`Reporte "${r.titulo}" contra ${r.nombreReportado}, ${estadoInfo.etiqueta}${activo ? '' : '. Toca para ver el detalle'}`}>
            <View style={styles.between}>
              <View style={styles.flex}>
                <Txt variant="label">{r.titulo}</Txt>
                <Txt variant="caption" color="muted">
                  {r.nombreReportador} reportó a {r.nombreReportado} · {formatDateTime(r.fechaCreacion)}
                </Txt>
              </View>
              <ToneBadge tone={estadoInfo.tono} label={estadoInfo.etiqueta} />
            </View>

            {activo ? (
              <View style={styles.gap8}>
                <Txt variant="small">{r.descripcion}</Txt>
                <Txt variant="caption" color="muted">
                  Sesión #{r.idSesion} · Reporte #{r.idReporte}
                </Txt>
                {pendiente ? (
                  <>
                    <TextField
                      label="Motivo o comentario"
                      placeholder="Ej: Se comprobó trato irrespetuoso"
                      value={comentario}
                      onChangeText={setComentario}
                      maxLength={COMENTARIO.MAX}
                      multiline
                    />
                    <AppButton label="Desestimar reporte" variant="secondary" disabled={ocupado} onPress={() => resolver(r, 'DESESTIMAR')} />
                    <AppButton label="Advertir al usuario" variant="secondary" disabled={ocupado} onPress={() => resolver(r, 'ADVERTIR')} />
                    <AppButton
                      label={confirmaSuspension ? `Confirmar: suspender a ${r.nombreReportado}` : 'Suspender cuenta'}
                      variant="danger"
                      disabled={ocupado}
                      onPress={() => resolver(r, 'SUSPENDER')}
                    />
                  </>
                ) : (
                  <Txt variant="small">
                    Resuelto{r.fechaResolucion ? ` el ${formatDateTime(r.fechaResolucion)}` : ''}
                    {r.comentarioResolucion ? ` · Motivo: ${r.comentarioResolucion}` : ''}
                    {r.fechaReactivacion ? ` · Cuenta reactivada el ${formatDateTime(r.fechaReactivacion)}` : ''}
                  </Txt>
                )}
                <AppButton label="Cerrar" variant="ghost" size="sm" onPress={() => abrir(r.idReporte)} />
              </View>
            ) : null}
          </Card>
        );
      })}

      {consulta.items ? (
        <LoadMore hasMore={consulta.hasMore} isLoadingMore={consulta.isLoadingMore} onLoadMore={consulta.loadMore} error={consulta.items ? consulta.error : undefined} />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gap4: { gap: 4 },
  gap8: { gap: 8, marginTop: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
});
