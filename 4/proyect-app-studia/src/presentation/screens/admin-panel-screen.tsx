import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import { ESTADOS_REPORTE, ESTADOS_REPORTE_LISTA } from '@/domain/moderacion/moderacion';
import { BarChart } from '@/presentation/components/bar-chart';
import { Card } from '@/presentation/components/card';
import { ErrorState } from '@/presentation/components/error-state';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { StatTile } from '@/presentation/components/stat-tile';
import { ToneBadge } from '@/presentation/components/status-badge';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { SkeletonBlock } from '@/presentation/motion/skeleton';
import { ROUTES } from '@/presentation/navigation/access';

/** Inicio del administrador: métricas de moderación, qué espera su revisión y acceso a cada módulo. */
export default function AdminPanelScreen({ inTabs = false }: { inTabs?: boolean }) {
  const router = useRouter();
  const postulaciones = useAsync('admin:postulaciones', useCases.postulaciones.pendientes);
  const resumen = useAsync('admin:resumen', useCases.moderacion.resumen);
  const cuentas = useAsync('admin:cuentas', useCases.moderacion.cuentasSuspendidas);
  const revision = useAsync('admin:tutores-revision', useCases.revisionTutores.tutoresEnRevision);

  const nPostulaciones = postulaciones.data?.postulaciones.length;
  const nPendientes = resumen.data?.reportesPorEstado.PENDIENTE;
  const nConflictos = resumen.data?.conflictos;
  const nCuentas = cuentas.data?.length;
  const nRevision = revision.data?.tutores.length;
  const cuenta = (n: number | undefined) => (n === undefined ? '—' : String(n));

  const refrescar = () => {
    postulaciones.refresh();
    resumen.refresh();
    cuentas.refresh();
    revision.refresh();
  };

  const modulos = [
    { titulo: 'Postulaciones a tutor', detalle: 'Revisar certificados y habilitar tutores.', n: nPostulaciones, ruta: ROUTES.adminPostulaciones },
    { titulo: 'Reportes de conducta', detalle: 'Desestimar, advertir al usuario o suspender su cuenta.', n: nPendientes, ruta: ROUTES.adminReportes },
    { titulo: 'Sesiones en conflicto', detalle: 'Decidir el resultado cuando las declaraciones no coinciden.', n: nConflictos, ruta: ROUTES.adminConflictos },
    { titulo: 'Cuentas suspendidas', detalle: 'Ver y reactivar cuentas bloqueadas.', n: nCuentas, ruta: ROUTES.adminCuentas },
    { titulo: 'Tutores en revisión', detalle: 'Tutores con promedio bajo 2,5 que esperan evaluación.', n: nRevision, ruta: ROUTES.adminTutoresRevision },
  ];

  const errores = [postulaciones.error, resumen.error, cuentas.error, revision.error].filter((e) => e !== undefined);

  return (
    <ScreenContainer
      topInset={inTabs}
      refreshing={postulaciones.isRefreshing || resumen.isRefreshing || cuentas.isRefreshing || revision.isRefreshing}
      onRefresh={refrescar}>
      <View style={styles.gap4}>
        <Txt variant="h1">Panel de administración</Txt>
        <Txt variant="small" color="muted">
          Supervisa la plataforma: valida postulaciones, atiende reportes y resuelve conflictos. Desliza hacia abajo para actualizar.
        </Txt>
      </View>

      {errores.length > 0 ? <ErrorState message={errores[0].message} onRetry={refrescar} /> : null}

      <View style={styles.tiles}>
        <StatTile value={cuenta(nPostulaciones)} label="Postulaciones" />
        <StatTile value={cuenta(nPendientes)} label="Reportes" />
        <StatTile value={cuenta(nConflictos)} label="Conflictos" />
      </View>

      <SectionHeader title="Reportes por estado" />
      <Card>
        {resumen.data ? (
          <>
            <BarChart
              title="Reportes por estado"
              data={ESTADOS_REPORTE_LISTA.map((e) => ({
                key: e,
                label: ESTADOS_REPORTE[e].etiqueta,
                value: resumen.data?.reportesPorEstado[e] ?? 0,
                tone: ESTADOS_REPORTE[e].tono,
              }))}
            />
            <Txt variant="caption" color="muted">
              {resumen.data.totalReportes} reportes en total · {nCuentas ?? '—'} cuentas suspendidas vigentes
            </Txt>
          </>
        ) : (
          <View style={styles.gap8} accessibilityLabel="Cargando métricas">
            {ESTADOS_REPORTE_LISTA.map((e) => (
              <SkeletonBlock key={e} height={22} />
            ))}
          </View>
        )}
      </Card>

      <SectionHeader title="Módulos" />
      {modulos.map((m) => (
        <Card key={m.ruta} onPress={() => router.push(m.ruta)} accessibilityLabel={`${m.titulo}: ${cuenta(m.n)} pendientes`}>
          <View style={styles.between}>
            <View style={styles.flex}>
              <Txt variant="label">{m.titulo}</Txt>
              <Txt variant="caption" color="muted">
                {m.detalle}
              </Txt>
            </View>
            <ToneBadge tone={m.n ? 'warning' : 'neutral'} label={cuenta(m.n)} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gap4: { gap: 4 },
  gap8: { gap: 8 },
  tiles: { flexDirection: 'row', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
});
