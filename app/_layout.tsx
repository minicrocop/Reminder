import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import 'react-native-reanimated';

import { theme } from '@/constants/theme';
import { RemindersProvider } from '@/lib/reminders';
import { SessionProvider, useSession } from '@/lib/session';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: theme.bg,
    card: theme.bg,
    text: theme.text,
    border: theme.line,
    primary: theme.green,
  },
};

export default function RootLayout() {
  return (
    <SessionProvider>
      <RootLayoutNav />
    </SessionProvider>
  );
}

function RootLayoutNav() {
  const { isLoading, token } = useSession();

  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = `
      html, body, input, textarea, button, select {
        font-family: ${theme.fontFamily};
      }
    `;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, []);

  if (isLoading) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <RemindersProvider>
        <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: 430 }}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.bg },
              }}>
              <Stack.Protected guard={!token} redirectTo="(tabs)">
                <Stack.Screen name="sign-in" />
                <Stack.Screen name="sign-up" />
              </Stack.Protected>
              <Stack.Protected guard={!!token} redirectTo="sign-in">
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="create" options={{ presentation: 'modal' }} />
                <Stack.Screen name="group-form" options={{ presentation: 'modal' }} />
                <Stack.Screen name="history-item" options={{ presentation: 'modal' }} />
                <Stack.Screen name="habit-calendar" options={{ presentation: 'modal' }} />
                <Stack.Screen name="reminder-calendar" options={{ presentation: 'modal' }} />
                <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
              </Stack.Protected>
            </Stack>
          </View>
        </View>
      </RemindersProvider>
    </ThemeProvider>
  );
}
