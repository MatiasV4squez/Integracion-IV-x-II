import { useLocalSearchParams } from 'expo-router';

import RecuperarPasswordScreen from '@/presentation/screens/recuperar-password-screen';

export default function RecuperarPasswordRoute() {
  // Opcional: /recuperar-password?correo=...&codigo=... deja el formulario precargado en el paso 2.
  const { correo, codigo } = useLocalSearchParams<{ correo?: string; codigo?: string }>();
  return <RecuperarPasswordScreen correo={correo} codigo={codigo} />;
}
