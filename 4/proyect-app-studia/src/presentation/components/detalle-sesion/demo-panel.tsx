import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Session } from '@/domain/sesiones/session';
import {
  adminResolve,
  closureTimeout,
  CLOSURE_TIMEOUT_HOURS,
  counterpartCheckIn,
  counterpartDeclares,
  endSession,
  expireRequest,
  REQUEST_EXPIRY_HOURS,
  respondToRequest,
  startSessionNow,
  type FlowResult,
  type FlowState,
} from '@/domain/sesiones/session-machine';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { Txt } from '@/presentation/components/txt';

type Props = {
  session: Session;
  /** Aplica una operación de session-machine y muestra el resultado (devuelve true si fue válida). */
  act: (op: (state: FlowState) => FlowResult, okText: string) => boolean;
};

const FINAL_STATUSES = ['completada', 'cancelada', 'rechazada', 'expirada', 'no_realizada', 'inasistencia'];

/** Panel de demostración: simula lo que haría el backend / la contraparte (solo se muestra sin API). */
export function DemoPanel({ session, act }: Props) {
  const [open, setOpen] = useState(false);
  const id = session.id;
  const iAmTutee = session.myRole === 'tutee';
  const { mine, theirs } = session.declaration ?? {};

  return (
    <Card>
      <View style={styles.between}>
        <View style={styles.flex}>
          <Txt variant="h3">🧪 Panel de demostración</Txt>
          <Txt variant="caption" color="muted">
            Simula eventos del backend para probar el flujo completo. Se quita al conectar la API.
          </Txt>
        </View>
        <AppButton label={open ? 'Ocultar' : 'Mostrar'} size="sm" variant="secondary" onPress={() => setOpen((v) => !v)} />
      </View>
      {open ? (
        <View style={styles.gap8}>
          {session.status === 'pendiente' ? (
            <>
              {iAmTutee ? (
                <>
                  <AppButton label="El tutor acepta la solicitud" variant="secondary" onPress={() => act((s) => respondToRequest(s, id, true), 'Simulado: el tutor aceptó.')} />
                  <AppButton label="El tutor rechaza la solicitud" variant="secondary" onPress={() => act((s) => respondToRequest(s, id, false), 'Simulado: el tutor rechazó.')} />
                </>
              ) : null}
              <AppButton
                label={`Pasan ${REQUEST_EXPIRY_HOURS} h sin respuesta (expira)`}
                variant="secondary"
                onPress={() => act((s) => expireRequest(s, id), 'Simulado: la solicitud expiró y el cupo se liberó.')}
              />
            </>
          ) : null}
          {session.status === 'confirmada' ? (
            <>
              <AppButton
                label="Inicia el horario de la sesión (habilita el check-in)"
                variant="secondary"
                onPress={() => act((s) => startSessionNow(s, id), 'Simulado: la sesión comenzó. Ya puedes registrar tu asistencia.')}
              />
              <AppButton
                label="La contraparte escanea el QR"
                variant="secondary"
                onPress={() => act((s) => counterpartCheckIn(s, id), 'Simulado: la contraparte registró su asistencia.')}
              />
              <AppButton label="Termina el horario de la sesión" variant="secondary" onPress={() => act((s) => endSession(s, id), 'Simulado: la sesión pasó a Pendiente de cierre.')} />
            </>
          ) : null}
          {session.status === 'pendiente_cierre' ? (
            <>
              {!theirs ? (
                mine ? (
                  <>
                    <AppButton
                      label="La contraparte declara lo mismo"
                      variant="secondary"
                      onPress={() => act((s) => counterpartDeclares(s, id, mine), 'Simulado: coinciden las declaraciones.')}
                    />
                    <AppButton
                      label="La contraparte declara algo distinto"
                      variant="secondary"
                      onPress={() => act((s) => counterpartDeclares(s, id, mine === 'completada' ? 'inasistencia' : 'completada'), 'Simulado: declaraciones contradictorias.')}
                    />
                  </>
                ) : (
                  <AppButton
                    label="La contraparte declara “Completada”"
                    variant="secondary"
                    onPress={() => act((s) => counterpartDeclares(s, id, 'completada'), 'Simulado: la contraparte declaró Completada.')}
                  />
                )
              ) : null}
              {mine || theirs ? (
                <AppButton
                  label={`Pasan ${CLOSURE_TIMEOUT_HOURS} h sin respuesta`}
                  variant="secondary"
                  onPress={() => act((s) => closureTimeout(s, id), 'Simulado: se aceptó provisionalmente la primera declaración.')}
                />
              ) : null}
            </>
          ) : null}
          {session.status === 'en_conflicto' ? (
            <AppButton
              label="El administrador resuelve: Completada"
              variant="secondary"
              onPress={() => act((s) => adminResolve(s, id, 'completada'), 'Simulado: el administrador resolvió el conflicto.')}
            />
          ) : null}
          {FINAL_STATUSES.includes(session.status) ? (
            <Txt variant="small" color="muted">
              Este es un estado final: no admite más transiciones (BR02).
            </Txt>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  gap8: { gap: 8 },
});
