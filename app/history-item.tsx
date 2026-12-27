import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/AppText';
import { theme } from '@/constants/theme';
import { useReminders } from '@/lib/reminders';
import { formatHistoryStamp } from '@/lib/schedule';

export default function HistoryItemScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { snapshot, removeHistory } = useReminders();
  const item = snapshot.completions.find((completion) => completion.id === id);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (!item) return;
    setBusy(true);
    setError(null);
    try {
      await removeHistory(item.id);
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete');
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
        <Text style={styles.headerTitle}>History</Text>
        <View style={styles.headerSpacer} />
      </View>

      {item ? (
        <View style={styles.body}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.kind}>{item.kind === 'daily' ? 'Habit' : 'Reminder'}</Text>
          {item.groupName ? (
            <Text style={[styles.kind, item.groupColor ? { color: item.groupColor } : null]}>{item.groupName}</Text>
          ) : null}
          <Text style={styles.meta}>Scheduled: {formatHistoryStamp(item.scheduledFor)}</Text>
          <Text style={styles.meta}>
            {item.status === 'skipped' ? 'Skipped' : 'Done'}: {formatHistoryStamp(item.completedAt)}
          </Text>
        </View>
      ) : (
        <Text style={styles.missing}>That history item is no longer available.</Text>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {item ? (
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" accessibilityLabel="Delete" onPress={onDelete} disabled={busy} style={styles.delete}>
            <Text style={styles.deleteText}>{busy ? 'Deleting…' : 'Delete'}</Text>
          </Pressable>
        </View>
      ) : null}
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
  body: {
    padding: 20,
    gap: 10,
  },
  title: {
    color: theme.text,
    fontSize: 28,
    fontWeight: '800',
  },
  kind: {
    color: theme.orange,
    fontSize: 16,
    fontWeight: '600',
  },
  meta: {
    color: theme.muted,
    fontSize: 16,
  },
  missing: {
    color: theme.muted,
    padding: 24,
  },
  error: {
    color: theme.danger,
    paddingHorizontal: 20,
  },
  footer: {
    marginTop: 'auto',
    padding: 20,
  },
  delete: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: theme.dangerBg,
    borderWidth: 1,
    borderColor: '#5A332E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: theme.danger,
    fontSize: 17,
    fontWeight: '700',
  },
});
