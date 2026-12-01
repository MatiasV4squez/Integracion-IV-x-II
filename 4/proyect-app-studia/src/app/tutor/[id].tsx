import { useLocalSearchParams } from 'expo-router';

import PerfilPublicoTutorScreen from '@/presentation/screens/perfil-publico-tutor-screen';

export default function TutorRoute() {
  const { id, subject } = useLocalSearchParams<{ id: string; subject?: string }>();
  return <PerfilPublicoTutorScreen tutorId={id} subjectCode={subject} />;
}
