import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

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
type Resultado = { tone: 'success' | 'danger' | 'warning'; title?: string; text: string };

/** Mensajes según el resultado de pedir o usar el código. */
function resultadoDeError(error: AuthErrorCode, message: string): Resultado {
  if (error === 'TOKEN_INVALID') return { tone: 'danger', title: 'Código incorrecto', text: 'El código no coincide. Revisa el último correo que te enviamos o pide uno nuevo.' };
  if (error === 'TOKEN_USED') return { tone: 'danger', title: 'Código ya utilizado', text: 'Este código ya se usó. Si necesitas otro cambio, pide un código nuevo.' };
  if (error === 'TOKEN_EXPIRED') return { tone: 'danger', title: 'Código vencido', text: 'El código expiró. Pide uno nuevo con tu correo.' };
  if (error === 'RATE_LIMITED') return { tone: 'warning', title: 'Código bloqueado', text: message };
  if (error === 'FEATURE_UNAVAILABLE') return { tone: 'warning', title: 'Función no disponible', text: message };
  if (error === 'NETWORK_ERROR') return { tone: 'danger', title: 'Sin conexión', text: message };
  return { tone: 'danger', text: message };
}

/**
 * Recuperar contraseña en dos pasos: (1) pedir un código de 6 dígitos al correo institucional y (2) ingresarlo con la
 * nueva contraseña. El mensaje del paso 1 es el mismo exista o no la cuenta, para no revelar qué correos están
 * registrados. Al cambiarla, usuarios-auth cierra todas las sesiones abiertas de la cuenta.
 */
export default function RecuperarPasswordScreen({ correo: correoInicial, codigo: codigoInicial }: { correo?: string; codigo?: string }) {
  const router = useRouter();
  const { isAuthenticated, requestPasswordReset, resetPassword } = useAuth();
  const [paso, setPaso] = useState<Paso>(codigoInicial ? 'restablecer' : 'solicitar');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [terminado, setTerminado] = useState(false);

  const solicitar = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: correoInicial ?? '' },
    reValidateMode: 'onChange',
  });
  const restablecer = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: correoInicial ?? '', codigo: codigoInicial ?? '', password: '', confirmPassword: '' },
    reValidateMode: 'onChange',
  });

  const irARestablecer = (email: string) => {
    if (email) restablecer.setValue('email', email);
    setPaso('restablecer');
  };

  const onSolicitar = solicitar.handleSubmit(async ({ email }) => {
    setResultado(null);
    const res = await requestPasswordReset(email);
    if (!res.ok) {
      setResultado(resultadoDeError(res.error, res.message));
      return;
    }
    setResultado({
      tone: 'success',
      title: 'Revisa tu correo',
      text: 'Si la cuenta existe, te enviamos un código de 6 dígitos (revisa también el spam). Ingrésalo a continuación.',
    });
    irARestablecer(email);
  });

  const onRestablecer = restablecer.handleSubmit(async ({ email, codigo, password }) => {
    setResultado(null);
    const res = await resetPassword(email, codigo, password);
    if (!res.ok) {
      setResultado(resultadoDeError(res.error, res.message));
      return;
    }
    setResultado({ tone: 'success', title: 'Contraseña actualizada', text: 'Ya puedes iniciar sesión con tu nueva contraseña.' });
    setTerminado(true);
  });

  const irAlLogin = () => router.replace(isAuthenticated ? ROUTES.home : ROUTES.login);

  return (
    <AccessLayout title="Recuperar contraseña" description="Te enviamos un código de 6 dígitos a tu correo institucional para crear una nueva contraseña.">
      {resultado ? <NoticeBanner tone={resultado.tone} title={resultado.title} message={resultado.text} /> : null}

      {terminado ? (
        <AppButton label="Ir a iniciar sesión" onPress={irAlLogin} />
      ) : paso === 'solicitar' ? (
        <View style={styles.form}>
          <FormTextField control={solicitar.control} name="email" label="Correo institucional" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" placeholder="nombre.apellido@alu.uct.cl" />
          <AppButton label={solicitar.formState.isSubmitting ? 'Enviando…' : 'Enviar código'} disabled={solicitar.formState.isSubmitting} onPress={onSolicitar} />
          <AppButton
            label="Ya tengo un código"
            variant="ghost"
            onPress={() => {
              setResultado(null);
              irARestablecer(solicitar.getValues('email').trim());
            }}
          />
        </View>
      ) : (
        <View style={styles.form}>
          <FormTextField control={restablecer.control} name="email" label="Correo institucional" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" placeholder="nombre.apellido@alu.uct.cl" />
          <FormTextField
            control={restablecer.control}
            name="codigo"
            label="Código de 6 dígitos"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={7}
            placeholder="123456"
          />
          <FormTextField control={restablecer.control} name="password" label="Nueva contraseña" secureTextEntry autoComplete="new-password" placeholder="••••••••" />
          <FormTextField control={restablecer.control} name="confirmPassword" label="Repite la contraseña" secureTextEntry autoComplete="new-password" placeholder="••••••••" />
          <AppButton label={restablecer.formState.isSubmitting ? 'Guardando…' : 'Cambiar contraseña'} disabled={restablecer.formState.isSubmitting} onPress={onRestablecer} />
          <AppButton
            label="Pedir un código nuevo"
            variant="ghost"
            onPress={() => {
              setResultado(null);
              solicitar.setValue('email', restablecer.getValues('email'));
              setPaso('solicitar');
            }}
          />
        </View>
      )}

      {terminado ? null : <AppButton label={isAuthenticated ? 'Volver al inicio' : 'Volver a iniciar sesión'} variant="ghost" onPress={irAlLogin} />}
    </AccessLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
});
