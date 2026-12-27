import { SymbolView } from 'expo-symbols';
import { Link, Tabs } from 'expo-router';
import { Pressable, Text } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { useSession } from '@/lib/session';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { signOut } = useSession();
  const tint = Colors[colorScheme].tint;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: tint,
        headerShown: useClientOnlyValue(false, true),
        headerRight: () => (
          <Pressable onPress={() => signOut()} style={{ marginRight: 16 }} accessibilityRole="button">
            <Text style={{ color: tint, fontSize: 16, fontWeight: '600' }}>Sign out</Text>
          </Pressable>
        ),
      }}>
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: 'clock', android: 'history', web: 'history' }} tintColor={color} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Reminders',
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: 'checklist', android: 'list', web: 'list' }} tintColor={color} size={26} />
          ),
          headerRight: () => (
            <HeaderActions tint={tint} showAdd onSignOut={signOut} />
          ),
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Habits',
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: 'repeat', android: 'replay', web: 'replay' }} tintColor={color} size={26} />
          ),
          headerRight: () => (
            <HeaderActions tint={tint} showAdd onSignOut={signOut} />
          ),
        }}
      />
    </Tabs>
  );
}

function HeaderActions({
  tint,
  showAdd,
  onSignOut,
}: {
  tint: string;
  showAdd?: boolean;
  onSignOut: () => void;
}) {
  return (
    <>
      {showAdd ? (
        <Link href="/create" asChild>
          <Pressable style={{ marginRight: 16 }} accessibilityRole="button">
            <Text style={{ color: tint, fontSize: 16, fontWeight: '600' }}>Add</Text>
          </Pressable>
        </Link>
      ) : null}
      <Pressable onPress={onSignOut} style={{ marginRight: 16 }} accessibilityRole="button">
        <Text style={{ color: tint, fontSize: 16, fontWeight: '600' }}>Sign out</Text>
      </Pressable>
    </>
  );
}
