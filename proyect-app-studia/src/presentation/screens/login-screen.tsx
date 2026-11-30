import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/di/container';
import { AccessLayout } from '@/presentation/components/access-layout';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { FormTextField } from '@/presentation/components/form-fields';
import { NoticeBanner } from '@/presentation/components/notice-banner';
import { Txt } from '@/presentation/components/txt';
import { useAuth } from '@/presentation/hooks/use-auth';
import { ROUTES } from '@/presentation/navigation/access';
import { loginSchema, type LoginForm } from '@/presentation/schemas/auth-schemas';

/** Inicio de sesión: valida el formulario (zod) y autentica con el servicio de sesión. */
export default function LoginScreen() {
  const router = useRouter();
  const { login, error, errorCode, notice, resendVerification, verifiesByEmailLink } = useAuth();
  const [linkNotice, setLinkNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [sendingLink, setSendingLink] = useState(false);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    // Con backend se parte vacío; en la demo, con una cuenta de ejemplo.
    defaultValues: isApiEnabled() ? { email: '', password: '' } : { email: 'alumno.demo@uct.cl', password: 'demo1234' },
    reValidateMode: 'onChange',
  });

  const onSubmit = handleSubmit(async (values) => {
    setLinkNotice(null);
    const ok = await login(values);
    if (ok) router.replace(ROUTES.home);
  });

  // usuarios-auth no deja entrar sin verificar el correo: se ofrece pedir un enlace nuevo.
  const sendLink = async () => {
    const email = getValues('email').trim();
    setSendingLink(true);
    const result = await resendVerification(email);
    setSendingLink(false);
    setLinkNotice(
      result.ok
        ? { ok: true, text: `Te enviamos un nuevo enlace a ${email}. Ábrelo y vuelve a iniciar sesión.` }
        : { ok: false, text: `No pudimos enviar el enlace: ${result.message}` },
    );
  };

  return (
    <AccessLayout title="Bienvenido de vuelta" description="Ingresa con tu correo institucional para continuar." activeTab="login">
      <View style={styles.form}>
        {notice ? <NoticeBanner tone="warning" message={notice} /> : null}

        <FormTextField control={control} name="email" label="Correo institucional" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="nombre.apellido@alu.uct.cl" />
        <FormTextField control={control} name="password" label="Contraseña" secureTextEntry placeholder="••••••••" />

        {error ? <NoticeBanner tone="danger" message={error} /> : null}
        {errorCode === 'ACCOUNT_INACTIVE' && verifiesByEmailLink ? (
          <AppButton label={sendingLink ? 'Enviando…' : 'Reenviar enlace de verificación'} variant="secondary" disabled={sendingLink} onPress={sendLink} />
        ) : null}
        {linkNotice ? <NoticeBanner tone={linkNotice.ok ? 'info' : 'warning'} message={linkNotice.text} /> : null}

        <AppButton label={isSubmitting ? 'Ingresando…' : 'Iniciar sesión'} disabled={isSubmitting} onPress={onSubmit} />
        <AppButton label="¿Olvidaste tu contraseña?" variant="ghost" size="sm" onPress={() => router.push(ROUTES.recuperarPassword)} />
      </View>

      {isApiEnabled() ? null : (
        <Card>
          <Txt variant="label">Cuentas de demostración</Txt>
          <Txt variant="caption" color="muted">
            alumno.demo@uct.cl / demo1234 (Tutee y Tutor){'\n'}nuevo.alumno@alu.uct.cl / nuevo1234 (solo Tutee){'\n'}suspendida@alu.uct.cl / susp1234 (cuenta suspendida){'\n'}admin.demo@uct.cl / admin1234 (Administrador)
          </Txt>
        </Card>
      )}
    </AccessLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
});
