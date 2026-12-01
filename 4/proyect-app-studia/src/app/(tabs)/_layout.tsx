import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius } from '@/presentation/constants/theme';
import { useTheme } from '@/presentation/hooks/use-theme';
import { useAuth } from '@/presentation/hooks/use-auth';
import { useTutorMode } from '@/presentation/hooks/use-tutor-mode';
import { getActiveRole, getVisibleTabs, type TabName } from '@/presentation/navigation/access';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(active: IconName, inactive: IconName) {
  function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    // RN 0.88: ColorValue también admite null; la barra siempre entrega un color en texto.
    return <Ionicons name={focused ? active : inactive} size={26} color={typeof color === 'string' ? color : undefined} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { roles } = useAuth();
  const { isTutor } = useTutorMode();
  const activeRole = getActiveRole(roles, isTutor);
  const visibleTabs = getVisibleTabs(activeRole);
  const admin = activeRole === 'admin';
  const hrefFor = (tab: TabName) => (visibleTabs.includes(tab) ? undefined : null);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // La barra de pestañas se esconde mientras el teclado está abierto, para no tapar lo que se escribe.
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 68 + insets.bottom,
          paddingTop: 8,
        },
        tabBarLabel: ({ focused, color, children }) => (
          <View style={styles.labelContainer}>
            <Text style={[styles.label, { color }]}>{children}</Text>
            <View
              style={[
                styles.dot,
                { backgroundColor: focused ? colors.primary : 'transparent' },
              ]}
            />
          </View>
        ),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: admin ? 'Panel' : 'Inicio',
          tabBarIcon: admin ? tabIcon('shield-checkmark', 'shield-checkmark-outline') : tabIcon('home', 'home-outline'),
          href: hrefFor('index'),
        }}
      />
      <Tabs.Screen
        name="buscar"
        options={{
          title: 'Buscar',
          tabBarIcon: tabIcon('search', 'search-outline'),
          href: hrefFor('buscar'),
        }}
      />
      <Tabs.Screen
        name="historial"
        options={{ title: 'Historial', tabBarIcon: tabIcon('calendar', 'calendar-outline'), href: hrefFor('historial') }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: tabIcon('person', 'person-outline'), href: hrefFor('perfil') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  labelContainer: { alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '600' },
  dot: { width: 5, height: 5, borderRadius: Radius.full, marginTop: 3 },
});
