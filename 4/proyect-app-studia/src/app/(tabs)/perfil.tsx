import { useTutorMode } from '@/presentation/hooks/use-tutor-mode';
import MiPerfilTuteeScreen from '@/presentation/screens/mi-perfil-tutee-screen';
import MiPerfilTutorScreen from '@/presentation/screens/mi-perfil-tutor-screen';

export default function PerfilScreen() {
  const { isTutor } = useTutorMode();
  return isTutor ? <MiPerfilTutorScreen /> : <MiPerfilTuteeScreen />;
}
