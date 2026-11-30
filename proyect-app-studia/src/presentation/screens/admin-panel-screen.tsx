import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import { Card } from '@/presentation/components/card';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { StatTile } from '@/presentation/components/stat-tile';
import { ToneBadge } from '@/presentation/components/status-badge';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { ROUTES } from '@/presentation/navigation/access';

/** Inicio del administrador: cuántas cosas esperan su revisión y acceso a cada módulo de moderación. */
export default function AdminPanelScreen() {
  const router = useRouter();
  const postulaciones = useAsync('admin:postulaciones', useCases.postulaciones.pendientes);
  const reportes = useAsync('admin:reportes', useCases.moderacion.reportes);
  const conflictos = useAsync('admin:conflictos', useCases.moderacion.conflictos);
  const cuentas = useAsync('admin:cuentas', useCases.moderacion.cuentasSuspendidas);

  const nPostulaciones = postulaciones.data?.postulaciones.length;
  const nReportes = reportes.data?.length;
  const nConflictos = conflictos.data?.length;
  const nCuentas = cuentas.data?.length;
  const cuenta = (n: number | undefined) => (n === undefined ? '—' : String(n));

  const refrescar = () => {
    postulaciones.refresh();
    reportes.refresh();
    conflictos.refresh();
    cuentas.refresh();
  };

  const modulos = [
    { titulo: 'Postulaciones a tutor', detalle: 'Revisar certificados y habilitar tutores.', n: nPostulaciones, ruta: ROUTES.adminPostulaciones },
    { titulo: 'Reportes de conducta', detalle: 'Desestimar, marcar al usuario o suspender su cuenta.', n: nReportes, ruta: ROUTES.adminReportes },
    { titulo: 'Sesiones en conflicto', detalle: 'Decidir el resultado cuando las declaraciones no coinciden.', n: nConflictos, ruta: ROUTES.adminConflictos },
    { titulo: 'Cuentas suspendidas', detalle: 'Ver y reactivar cuentas bloqueadas.', n: nCuentas, ruta: ROUTES.adminCuentas },
  ];

  return (
    <ScreenContainer topInset={false} refreshing={postulaciones.isRefreshing || reportes.isRefreshing} onRefresh={refrescar}>
      <View style={styles.gap4}>
        <Txt variant="h1">Panel de administración</Txt>
        <Txt variant="small" color="muted">
          Supervisa la plataforma: valida postulaciones, atiende reportes y resuelve conflictos. Desliza hacia abajo para actualizar los conteos.
        </Txt>
      </View>

      <View style={styles.tiles}>
        <StatTile value={cuenta(nPostulaciones)} label="Postulaciones" />
        <StatTile value={cuenta(nReportes)} label="Reportes" />
        <StatTile value={cuenta(nConflictos)} label="Conflictos" />
      </View>

      <SectionHeader title="Módulos" />
      {modulos.map((m) => (
        <Card key={m.ruta} onPress={() => router.push(m.ruta)} accessibilityLabel={`${m.titulo}: ${cuenta(m.n)}`}>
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
  tiles: { flexDirection: 'row', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
});
