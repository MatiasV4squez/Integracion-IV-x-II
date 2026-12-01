import { useAuth } from '@/presentation/hooks/use-auth';
import { isAdmin } from '@/presentation/navigation/access';
import AdminPanelScreen from '@/presentation/screens/admin-panel-screen';
import HomeScreen from '@/presentation/screens/home-screen';

/** Inicio: el administrador ve su panel; el resto, la agenda de Tutee o Tutor. */
export default function InicioScreen() {
  const { roles } = useAuth();
  return isAdmin(roles) ? <AdminPanelScreen inTabs /> : <HomeScreen />;
}
