import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCases } from '@/di/container';
import type { CuentaSuspendida } from '@/domain/moderacion/moderacion';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { EmptyState } from '@/presentation/components/empty-state';
import { ErrorState } from '@/presentation/components/error-state';
import { LoadingState } from '@/presentation/components/loading-state';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SectionHeader } from '@/presentation/components/section-header';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { errorMessage } from '@/shared/errors';
import { formatDateTime } from '@/shared/format';

/**
 * Administración: cuentas suspendidas (BR09) y su reactivación (RF24). reportes-moderacion no lista cuentas: salen de
 * los reportes resueltos como SUSPENDIDO sin reactivar, y se reactivan con `PATCH /reportes/:id/reactivacion`.
 */
export default function AdminCuentasScreen() {
  const consulta = useAsync('moderacion:cuentas', useCases.moderacion.cuentasSuspendidas);
  const cuentas = consulta.data ?? [];
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ ok: boolean; text: string } | null>(null);

  const reactivar = async (cuenta: CuentaSuspendida) => {
    if (ocupado) return;
    setOcupado(cuenta.idUsuario);
    setResultado(null);
    try {
      await useCases.moderacion.reactivarCuenta(cuenta);
      setResultado({ ok: true, text: `La cuenta de ${cuenta.nombre} fue reactivada: ya puede iniciar sesión.` });
      consulta.refresh();
    } catch (e) {
      setResultado({ ok: false, text: errorMessage(e, 'No se pudo reactivar la cuenta.') });
    } finally {
      setOcupado(null);
    }
  };

  return (
    <ScreenContainer topInset={false} refreshing={consulta.isRefreshing} onRefresh={consulta.refresh}>
      <View style={styles.gap4}>
        <Txt variant="h1">Cuentas suspendidas</Txt>
        <Txt variant="small" color="muted">
          Una cuenta suspendida no puede iniciar sesión ni operar hasta que la reactives.
        </Txt>
      </View>

      {resultado ? <NoticeBanner tone={resultado.ok ? 'success' : 'danger'} message={resultado.text} /> : null}

      <SectionHeader title={`Suspendidas (${cuentas.length})`} actionLabel="Actualizar" onAction={consulta.refresh} />
      {consulta.isLoading ? <LoadingState message="Cargando cuentas…" /> : null}
      {consulta.error && !consulta.data ? <ErrorState message={consulta.error.message} onRetry={consulta.refresh} /> : null}
      {consulta.data && cuentas.length === 0 ? <EmptyState icon="✅" title="Sin cuentas suspendidas" message="Todas las cuentas están activas." /> : null}

      {cuentas.map((c) => (
        <Card key={c.idUsuario} accessibilityLabel={`Cuenta suspendida de ${c.nombre}`}>
          <Txt variant="label">{c.nombre}</Txt>
          <Txt variant="caption" color="muted">
            Reporte #{c.idReporte}: {c.tituloReporte}
            {c.fechaSuspension ? ` · suspendida el ${formatDateTime(c.fechaSuspension)}` : ''}
          </Txt>
          {c.motivo ? <Txt variant="small">Motivo: {c.motivo}</Txt> : null}
          <AppButton label={ocupado === c.idUsuario ? 'Reactivando…' : 'Reactivar cuenta'} variant="secondary" disabled={ocupado !== null} onPress={() => reactivar(c)} />
        </Card>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  gap4: { gap: 4 },
});
