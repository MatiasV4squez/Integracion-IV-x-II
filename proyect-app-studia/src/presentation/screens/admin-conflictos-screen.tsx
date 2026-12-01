import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import { COMENTARIO, ETIQUETA_RESULTADO, RESULTADOS_CONFLICTO, type SesionEnConflicto } from '@/domain/moderacion/moderacion';
import type { ClosureResult } from '@/domain/sesiones/session';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { EmptyState } from '@/presentation/components/empty-state';
import { ErrorState } from '@/presentation/components/error-state';
import { LoadingState } from '@/presentation/components/loading-state';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { TextField } from '@/presentation/components/text-field';
import { ToneBadge } from '@/presentation/components/status-badge';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { errorMessage } from '@/shared/errors';
import { formatDateTime } from '@/shared/format';

const declaro = (r: ClosureResult | null) => (r ? ETIQUETA_RESULTADO[r] : 'Sin declarar');

/** Administración: sesiones cuyas declaraciones de cierre no coinciden (BR18). El administrador fija el resultado final. */
export default function AdminConflictosScreen() {
  const consulta = useAsync('moderacion:conflictos', useCases.moderacion.conflictos);
  const conflictos = consulta.data ?? [];
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ ok: boolean; text: string } | null>(null);
  // Motivo por sesión: agendamiento-sesiones exige `motivo_resolucion`.
  const [motivos, setMotivos] = useState<Record<string, string>>({});

  const resolver = async (s: SesionEnConflicto, final: ClosureResult) => {
    if (ocupado) return;
    setOcupado(s.idSesion);
    setResultado(null);
    try {
      await useCases.moderacion.resolverConflicto(s.idSesion, final, motivos[s.idSesion] ?? '');
      setMotivos((m) => ({ ...m, [s.idSesion]: '' }));
      setResultado({ ok: true, text: `Sesión de ${s.materia} cerrada como "${ETIQUETA_RESULTADO[final].toLowerCase()}".` });
      consulta.refresh();
    } catch (e) {
      setResultado({ ok: false, text: errorMessage(e, 'No se pudo resolver el conflicto.') });
    } finally {
      setOcupado(null);
    }
  };

  return (
    <ScreenContainer topInset={false} refreshing={consulta.isRefreshing} onRefresh={consulta.refresh}>
      <View style={styles.gap4}>
        <Txt variant="h1">Sesiones en conflicto</Txt>
        <Txt variant="small" color="muted">
          Tutor y tutee declararon resultados distintos. Revisa lo ocurrido, escribe el motivo y fija el resultado final de la sesión.
        </Txt>
      </View>

      {resultado ? <NoticeBanner tone={resultado.ok ? 'success' : 'danger'} message={resultado.text} /> : null}

      <SectionHeader title={`En conflicto (${conflictos.length})`} actionLabel="Actualizar" onAction={consulta.refresh} />
      {consulta.isLoading ? <LoadingState message="Cargando sesiones…" /> : null}
      {consulta.error && !consulta.data ? <ErrorState message={consulta.error.message} onRetry={consulta.refresh} /> : null}
      {consulta.data && conflictos.length === 0 ? <EmptyState icon="✅" title="Sin conflictos" message="No hay sesiones esperando tu decisión." /> : null}

      {conflictos.map((s) => (
        <Card key={s.idSesion} accessibilityLabel={`Conflicto en la sesión de ${s.materia}`}>
          <View style={styles.between}>
            <View style={styles.flex}>
              <Txt variant="label">{s.materia}</Txt>
              <Txt variant="caption" color="muted">
                {s.nombreTutor} (tutor) y {s.nombreTutee} (tutee) · conflicto del {formatDateTime(s.fechaConflicto)}
              </Txt>
            </View>
            <ToneBadge tone="danger" label="En conflicto" />
          </View>
          <Txt variant="small">
            {s.nombreTutor} declaró: {declaro(s.declaracionTutor)}
          </Txt>
          <Txt variant="small">
            {s.nombreTutee} declaró: {declaro(s.declaracionTutee)}
          </Txt>
          <View style={styles.gap8}>
            <TextField
              label="Motivo de la decisión"
              placeholder="Ej: El tutee confirmó por correo que asistió"
              value={motivos[s.idSesion] ?? ''}
              onChangeText={(t) => setMotivos((m) => ({ ...m, [s.idSesion]: t }))}
              maxLength={COMENTARIO.MAX}
              multiline
            />
            {RESULTADOS_CONFLICTO.map((o) => (
              <AppButton key={o.valor} label={`Cerrar como ${o.etiqueta.toLowerCase()}`} variant="secondary" disabled={ocupado !== null} onPress={() => resolver(s, o.valor)} />
            ))}
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gap4: { gap: 4 },
  gap8: { gap: 8, marginTop: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flex: { flex: 1 },
});
