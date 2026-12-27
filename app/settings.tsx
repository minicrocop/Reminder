import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/components/AppText';
import { theme } from '@/constants/theme';
import { notificationPermissionStatus, prepareNotifications } from '@/lib/notifications';
import { useReminders } from '@/lib/reminders';
import { useSession } from '@/lib/session';

export default function SettingsScreen() {
  const { user, signOut, deleteAccount } = useSession();
  const { snapshot, clearCompletedHistory } = useReminders();
  const historyCount = snapshot.completions.filter((item) => item.kind === 'once').length;
  const [permission, setPermission] = useState<string>('Checking…');
  const [password, setPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    notificationPermissionStatus().then((status) => {
      if (status === 'unavailable') setPermission('Available in the phone app');
      else if (status === 'granted') setPermission('On');
      else if (status === 'denied') setPermission('Off');
      else setPermission('Not requested yet');
    });
  }, []);

  async function onEnableNotifications() {
    const allowed = await prepareNotifications();
    setPermission(allowed ? 'On' : Platform.OS === 'web' ? 'Available in the phone app' : 'Off');
  }

  async function onClearHistory() {
    setBusy(true);
    setError(null);
    try {
      await clearCompletedHistory();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not clear history');
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteAccount() {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      router.replace('/sign-in');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.close}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>Account</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{user?.email ?? 'Signed in'}</Text>
        </View>

        <Text style={styles.section}>Notifications</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Reminder alerts</Text>
          <Text style={styles.value}>{permission}</Text>
          {Platform.OS !== 'web' && permission !== 'On' ? (
            <Pressable accessibilityRole="button" onPress={onEnableNotifications} style={styles.secondary}>
              <Text style={styles.secondaryText}>Turn on notifications</Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.section}>Privacy</Text>
        <View style={styles.card}>
          <Text style={styles.copy}>
            Your reminders and history are saved to your account so you can open them on another device. This phone also
            keeps a local copy for offline viewing and notification scheduling.
          </Text>
          <Text style={styles.copy}>
            The sign-in session stays on this device. Signing out removes that session and the local copy.
          </Text>
        </View>

        <Text style={styles.section}>History</Text>
        <View style={styles.card}>
          <Text style={styles.value}>{historyCount} completed items</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onClearHistory}
            disabled={busy || historyCount === 0}
            style={styles.secondary}>
            <Text style={styles.secondaryText}>Clear history</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Version</Text>
          <Text style={styles.value}>{Constants.expoConfig?.version ?? '1.0.0'}</Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable accessibilityRole="button" onPress={() => signOut()} style={styles.signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>

        {confirmDelete ? (
          <View style={styles.card}>
            <Text style={styles.copy}>
              {user?.hasPassword === false
                ? 'Delete this account and its reminders permanently.'
                : 'Enter your password to permanently delete this account and its reminders.'}
            </Text>
            {user?.hasPassword === false ? null : (
              <TextInput
                placeholder="Password"
                placeholderTextColor={theme.faint}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />
            )}
            <Pressable accessibilityRole="button" onPress={onDeleteAccount} disabled={busy} style={styles.delete}>
              <Text style={styles.deleteText}>{busy ? 'Deleting…' : 'Delete account'}</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setConfirmDelete(true)} style={styles.deleteLink}>
            <Text style={styles.deleteText}>Delete account</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  close: {
    borderWidth: 1.5,
    borderColor: '#D5DDD8',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 76,
    alignItems: 'center',
  },
  closeText: {
    color: theme.green,
    fontSize: 17,
    fontWeight: '700',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: theme.text,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSpacer: {
    minWidth: 76,
  },
  content: {
    padding: 20,
    gap: 10,
    paddingBottom: 40,
  },
  section: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 8,
  },
  card: {
    backgroundColor: theme.cardRaised,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 16,
    gap: 8,
  },
  label: {
    color: theme.muted,
    fontSize: 13,
  },
  value: {
    color: theme.text,
    fontSize: 17,
    fontWeight: '600',
  },
  copy: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 21,
  },
  secondary: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  secondaryText: {
    color: theme.green,
    fontSize: 16,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    color: theme.text,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 16,
  },
  signOut: {
    marginTop: 8,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: theme.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    color: theme.greenInk,
    fontSize: 17,
    fontWeight: '700',
  },
  delete: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.dangerBg,
  },
  deleteLink: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: theme.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  error: {
    color: theme.danger,
  },
});
