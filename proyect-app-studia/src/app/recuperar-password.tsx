import { useLocalSearchParams } from 'expo-router';

import RecuperarPasswordScreen from '@/presentation/screens/recuperar-password-screen';

export default function RecuperarPasswordRoute() {
  // El enlace del correo puede llegar como /recuperar-password?token=...
  const { token } = useLocalSearchParams<{ token?: string }>();
  return <RecuperarPasswordScreen token={token} />;
}
