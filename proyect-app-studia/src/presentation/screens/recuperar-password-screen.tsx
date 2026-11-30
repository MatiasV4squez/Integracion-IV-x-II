import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/di/container';
import type { AuthErrorCode } from '@/domain/auth/auth';
import { AccessLayout } from '@/presentation/components/access-layout';
import { AppButton } from '@/presentation/components/app-button';
import { FormTextField } from '@/presentation/components/form-fields';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { useAuth } from '@/presentation/hooks/use-auth';
import { ROUTES } from '@/presentation/navigation/access';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordForm,
  type ResetPasswordForm,
} from '@/presentation/schemas/auth-schemas';

type Paso = 'solicitar' | 'restablecer';
type Resultado = { ok: boolean; title?: string; text: string };

/** Mensajes según el resultado de cambiar la contraseña. */
function resultadoDeError(error: AuthErrorCode, message: string): Resultado {
  if (error === 'TOKEN_INVALID') return { ok: false, title: 'Código no válido', text: 'El código no es válido. Revisa que esté completo o pide uno nuevo.' };
  if (error === 'TOKEN_USED') return { ok: false, title: 'Código ya utilizado', text: 'Este código ya se usó. Si necesitas otro cambio, pide un código nuevo.' };
  if (error === 'TOKEN_EXPIRED') return { ok: false, title: 'Código vencido', text: 'El código expiró. Pide uno nuevo con tu correo.' };
  return { ok: false, text: message };
}

/**
 * Recuperar contraseña en dos pasos: (1) pedir el código al correo institucional y (2) ingresarlo con la nueva
 * contraseña. Si se abre desde el enlace del correo (`?token=`), parte directo en el paso 2. El mensaje del paso 1
 * es el mismo exista o no la cuenta, para no revelar qué correos están registrados.
 */
export default function RecuperarPasswordScreen({ token: tokenInicial }: { token?: string }) {
  const router = useRouter();
  const { isAuthenticated, requestPasswordReset, resetPassword } = useAuth();
  const [paso, setPaso] = useState<Paso>(tokenInicial ? 'restablecer' : 'solicitar');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [terminado, setTerminado] = useState(false);

  const solicitar = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    reValidateMode: 'onChange',
  });
  const restablecer = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: tokenInicial ?? '', password: '', confirmPassword: '' },
    reValidateMode: 'onChange',
  });

  const onSolicitar = solicitar.handleSubmit(async ({ email }) => {
    setResultado(null);
    const res = await requestPasswordReset(email);
    if (!res.ok) {
      setResultado({ ok: false, text: res.message });
      return;
    }
    setResultado({ ok: true, title: 'Revisa tu correo', text: 'Si la cuenta existe, te enviamos un código para restablecer tu contraseña. Ingrésalo a continuación.' });
    setPaso('restablecer');
  });

  const onRestablecer = restablecer.handleSubmit(async ({ token, password }) => {
    setResultado(null);
    const res = await resetPassword(token, password);
    if (!res.ok) {
      setResultado(resultadoDeError(res.error, res.message));
      return;
    }
    setResultado({ ok: true, title: 'Contraseña actualizada', text: 'Ya puedes iniciar sesión con tu nueva contraseña.' });
    setTerminado(true);
  });

  const irAlLogin = () => router.replace(isAuthenticated ? ROUTES.home : ROUTES.login);

  return (
    <AccessLayout title="Recuperar contraseña" description="Te enviamos un código a tu correo institucional para crear una nueva contraseña.">
      {!isApiEnabled() ? <NoticeBanner tone="info" message="La recuperación de contraseña solo existe con el backend conectado." /> : null}
      {resultado ? <NoticeBanner tone={resultado.ok ? 'success' : 'danger'} title={resultado.title} message={resultado.text} /> : null}

      {terminado ? (
        <AppButton label="Ir a iniciar sesión" onPress={irAlLogin} />
      ) : paso === 'solicitar' ? (
        <View style={styles.form}>
          <FormTextField control={solicitar.control} name="email" label="Correo institucional" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="nombre.apellido@alu.uct.cl" />
          <AppButton label={solicitar.formState.isSubmitting ? 'Enviando…' : 'Enviar código'} disabled={solicitar.formState.isSubmitting} onPress={onSolicitar} />
          <AppButton label="Ya tengo un código" variant="ghost" onPress={() => { setResultado(null); setPaso('restablecer'); }} />
        </View>
      ) : (
        <View style={styles.form}>
          <FormTextField control={restablecer.control} name="token" label="Código recibido" autoCapitalize="none" autoCorrect={false} placeholder="Se completa solo al abrir el enlace" />
          <FormTextField control={restablecer.control} name="password" label="Nueva contraseña" secureTextEntry placeholder="••••••••" />
          <FormTextField control={restablecer.control} name="confirmPassword" label="Repite la contraseña" secureTextEntry placeholder="••••••••" />
          <AppButton label={restablecer.formState.isSubmitting ? 'Guardando…' : 'Cambiar contraseña'} disabled={restablecer.formState.isSubmitting} onPress={onRestablecer} />
          <AppButton label="Pedir un código nuevo" variant="ghost" onPress={() => { setResultado(null); setPaso('solicitar'); }} />
        </View>
      )}

      {terminado ? null : <AppButton label={isAuthenticated ? 'Volver al inicio' : 'Volver a iniciar sesión'} variant="ghost" onPress={irAlLogin} />}
    </AccessLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
});
