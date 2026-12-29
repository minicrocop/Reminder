import { SymbolView } from 'expo-symbols';
import { Link } from 'expo-router';
import { TopTabs, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';

import { SwipeLockProvider, useSwipeLock } from '@/components/SwipeRow';
import { theme } from '@/constants/theme';

export const unstable_settings = {
  anchor: 'index',
};

const TAB_META = {
  history: { label: 'History', icon: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' } },
  index: { label: 'Reminders', icon: { ios: 'checklist', android: 'list', web: 'list' } },
  habits: { label: 'Habits', icon: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' } },
} as const;

function RememberTabBar({ state, navigateToTab, insets }: MaterialTopTabBarProps) {
  const routeName = state.routes[state.index]?.name;
  const habit = routeName === 'habits';
  const showCreate = routeName !== 'history';
  return (
    <View style={[styles.barWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {showCreate ? (
        <Link href={habit ? { pathname: '/create', params: { habit: '1' } } : '/create'} asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={habit ? 'New habit' : 'New reminder'}
            style={styles.create}>
            <Text style={styles.createText}>{habit ? '+ New habit' : '+ New reminder'}</Text>
          </Pressable>
        </Link>
      ) : null}
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name as keyof typeof TAB_META];
          const focused = state.index === index;
          const color = focused ? theme.green : theme.muted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta?.label ?? route.name}
              onPress={() => navigateToTab(route.key)}
              style={styles.tab}>
              {meta ? <SymbolView name={meta.icon} tintColor={color} size={22} /> : null}
              <Text style={[styles.tabLabel, { color }]}>{meta?.label ?? route.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SwipeTabs() {
  const { locked } = useSwipeLock();
  return (
    <TopTabs
      tabBarPosition="bottom"
      tabBar={(props) => <RememberTabBar {...props} />}
      screenOptions={{
        swipeEnabled: !locked,
        sceneStyle: { backgroundColor: theme.bg },
      }}>
      <TopTabs.Screen name="history" options={{ title: 'History' }} />
      <TopTabs.Screen name="index" options={{ title: 'Reminders' }} />
      <TopTabs.Screen name="habits" options={{ title: 'Habits' }} />
    </TopTabs>
  );
}

export default function TabLayout() {
  return (
    <SwipeLockProvider>
      <SwipeTabs />
    </SwipeLockProvider>
  );
}

const styles = StyleSheet.create({
  barWrap: {
    backgroundColor: theme.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.line,
    paddingTop: 8,
  },
  create: {
    position: 'absolute',
    right: 16,
    bottom: '100%',
    marginBottom: 12,
    backgroundColor: theme.green,
    borderRadius: 18,
    paddingHorizontal: 16,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    color: theme.greenInk,
    fontSize: 16,
    fontWeight: '700',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 52,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
});
