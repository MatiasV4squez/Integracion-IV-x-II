import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import { formatoPromedio, REVISION } from '@/domain/moderacion/revision-tutores';
import { Card } from '@/presentation/components/card';
import { EmptyState } from '@/presentation/components/empty-state';
import { ErrorState } from '@/presentation/components/error-state';
import { LoadingState } from '@/presentation/components/loading-state';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { ToneBadge } from '@/presentation/components/status-badge';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { plural } from '@/shared/format';

/** Administración: tutores cuya reputación quedó marcada EN_REVISION (RF25, BR07, BR08). Solo lectura. */
export default function AdminTutoresRevisionScreen() {
  const consulta = useAsync('admin:tutores-revision', useCases.revisionTutores.tutoresEnRevision);
  const tutores = consulta.data?.tutores ?? [];
  const umbral = String(REVISION.UMBRAL_PROMEDIO).replace('.', ',');

  return (
    <ScreenContainer topInset={false} refreshing={consulta.isRefreshing} onRefresh={consulta.refresh}>
      <View style={styles.gap4}>
        <Txt variant="h1">Tutores en revisión</Txt>
        <Txt variant="small" color="muted">
          Desde {REVISION.MIN_CALIFICACIONES} calificaciones, un promedio bajo {umbral} deja al tutor en revisión. La marca se mantiene
          aunque el promedio suba, hasta que la administración lo evalúe.
        </Txt>
      </View>

      <SectionHeader title={`Marcados (${tutores.length})`} actionLabel="Actualizar" onAction={consulta.refresh} />
      {consulta.isLoading ? <LoadingState message="Revisando la reputación de los tutores…" /> : null}
      {consulta.error && !consulta.data ? <ErrorState message={consulta.error.message} onRetry={consulta.refresh} /> : null}
      {consulta.data && tutores.length === 0 ? (
        <EmptyState
          icon="✅"
          title="No hay tutores en revisión"
          message={`Se revisó la reputación de ${plural(consulta.data.revisados, 'tutor habilitado', 'tutores habilitados')}.`}
        />
      ) : null}

      {tutores.map((t) => (
        <Card key={t.idTutor} accessibilityLabel={`${t.nombre}: promedio ${formatoPromedio(t.promedio)}, ${t.cantidadCalificaciones} calificaciones`}>
          <View style={styles.between}>
            <View style={styles.flex}>
              <Txt variant="label">{t.nombre}</Txt>
              {t.materias.length > 0 ? (
                <Txt variant="caption" color="muted">
                  {t.materias.join(' · ')}
                </Txt>
              ) : null}
            </View>
            <ToneBadge tone="danger" label="En revisión" />
          </View>
          <View style={styles.datos}>
            <Dato etiqueta="Promedio" valor={formatoPromedio(t.promedio)} />
            <Dato etiqueta="Calificaciones" valor={String(t.cantidadCalificaciones)} />
          </View>
        </Card>
      ))}

      {consulta.data && tutores.length > 0 ? (
        <Txt variant="caption" color="muted">
          {tutores.length} de {plural(consulta.data.revisados, 'tutor habilitado', 'tutores habilitados')} en revisión.
        </Txt>
      ) : null}
    </ScreenContainer>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.flex}>
      <Txt variant="caption" color="muted">
        {etiqueta}
      </Txt>
      <Txt variant="label">{valor}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  gap4: { gap: 4 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
  datos: { flexDirection: 'row', gap: 12, marginTop: 10 },
});
