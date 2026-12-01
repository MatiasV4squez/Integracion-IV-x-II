import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { authStore, preferencesStore, useCases } from '@/di/container';
import { rolTutorPorActivar } from '@/domain/postulaciones/postulacion';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { TextField } from '@/presentation/components/text-field';
import { Txt } from '@/presentation/components/txt';
import { useAsync } from '@/presentation/hooks/use-async';
import { useAuth } from '@/presentation/hooks/use-auth';
import { canBeTutor, ROUTES } from '@/presentation/navigation/access';

/**
 * Aparece cuando la administración aprobó una postulación pero la sesión aún no tiene el rol Tutor (el rol viaja en
 * el JWT). El usuario confirma su contraseña, la app pide un token nuevo con el rol y lo deja en modo Tutor.
 */
export function ActivarTutorCard() {
  const router = useRouter();
  const { user } = useAuth();
  const yaEsTutor = user ? canBeTutor(user.roles) : true;
  const consulta = useAsync(user && !yaEsTutor ? `postulaciones:mias:${user.id}` : null, useCases.postulaciones.mias);
  const [password, setPassword] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user || !rolTutorPorActivar(consulta.data ?? [], yaEsTutor)) return null;

  const activar = async () => {
    if (ocupado || !password) return;
    setOcupado(true);
    setError(null);
    const ok = await authStore.getState().login({ email: user.email, password });
    const nuevo = authStore.getState().user;
    if (!ok) {
      setError(authStore.getState().error ?? 'No se pudo confirmar tu contraseña.');
      authStore.getState().clearMessages();
    } else if (nuevo && canBeTutor(nuevo.roles)) {
      preferencesStore.getState().setTutorMode(true);
      router.replace(ROUTES.home);
    } else {
      setError('Tu postulación está aprobada, pero el rol Tutor todavía no se asigna. Inténtalo de nuevo en unos minutos.');
    }
    setPassword('');
    setOcupado(false);
  };

  return (
    <Card>
      <View style={styles.gap}>
        <Txt variant="h3">¡Ya eres tutor! 🎉</Txt>
        <Txt variant="small" color="muted">
          La administración aprobó tu postulación. Confirma tu contraseña para activar el modo Tutor en esta sesión.
        </Txt>
        {error ? <NoticeBanner tone="danger" message={error} /> : null}
        <TextField
          label="Contraseña"
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={activar}
        />
        <AppButton label={ocupado ? 'Activando…' : 'Activar modo Tutor'} disabled={ocupado || !password} onPress={activar} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: 8 } });
