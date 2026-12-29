import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/components/AppText';
import { DateTimeField } from '@/components/DateTimeField';
import { DayChips } from '@/components/DayChips';
import { GroupPicker } from '@/components/GroupPicker';
import { theme } from '@/constants/theme';
import { useReminders } from '@/lib/reminders';
import { dateWithMinutes, minutesFromDate } from '@/lib/schedule';
import type { Reminder } from '@/lib/types';

export default function CreateScreen() {
  const { id, habit } = useLocalSearchParams<{ id?: string; habit?: string }>();
  const { snapshot, loading } = useReminders();
  const existing = useMemo(
    () => snapshot.reminders.find((reminder) => reminder.id === id),
    [id, snapshot.reminders]
  );

  if (id && !existing) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.missing}>{loading ? 'Loading reminder…' : 'That reminder is no longer available.'}</Text>
      </SafeAreaView>
    );
  }

  return <ReminderForm key={existing?.id ?? `new-${habit ?? 'once'}`} existing={existing} startAsHabit={habit === '1'} />;
}

function ReminderForm({ existing, startAsHabit }: { existing?: Reminder; startAsHabit: boolean }) {
  const { snapshot, createdGroupId, clearCreatedGroupId, saveReminder, removeReminder } = useReminders();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [daily, setDaily] = useState(existing?.kind === 'daily' || (!existing && startAsHabit));
  const [days, setDays] = useState(existing?.days ?? 0);
  const [groupId, setGroupId] = useState(existing?.groupId ?? null);
  const selectedGroupId = createdGroupId ?? groupId;
  const [when, setWhen] = useState(() =>
    existing?.scheduledAt
      ? new Date(existing.scheduledAt)
      : dateWithMinutes(new Date(), existing?.minutes ?? minutesFromDate(new Date()) + 60)
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function chooseGroup(id: string | null) {
    if (createdGroupId) clearCreatedGroupId();
    setGroupId(id);
  }

  async function onSave() {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a title');
      return;
    }
    if (daily && days === 0) {
      setError('Choose at least one day');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const saved = await saveReminder(
        {
          title: trimmed,
          kind: daily ? 'daily' : 'once',
          minutes: minutesFromDate(when),
          days: daily ? days : 0,
          scheduledAt: daily ? null : when.getTime(),
          groupId: selectedGroupId,
        },
        existing?.id
      );
      if (createdGroupId) clearCreatedGroupId();
      router.replace(saved.kind === 'daily' ? '/habits' : '/');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!existing) return;
    setBusy(true);
    try {
      await removeReminder(existing.id);
      if (createdGroupId) clearCreatedGroupId();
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => {
            if (createdGroupId) clearCreatedGroupId();
            router.back();
          }}
          style={styles.close}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
        <Text style={styles.headerTitle}>
          {existing ? (daily ? 'Edit habit' : 'Edit reminder') : daily ? 'New habit' : 'New reminder'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.container} style={styles.scroll} nestedScrollEnabled>
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="What should I remind you about?"
          placeholderTextColor={theme.faint}
          style={styles.input}
        />

        <DateTimeField label="Time" mode="time" value={when} onChange={setWhen} />
        {!daily ? <DateTimeField label="Date" mode="date" value={when} onChange={setWhen} /> : null}

        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Daily habit</Text>
          <Switch
            value={daily}
            onValueChange={setDaily}
            trackColor={{ false: theme.line, true: theme.greenDeep }}
            thumbColor={theme.text}
          />
        </View>

        {daily ? (
          <View style={styles.days}>
            <Text style={styles.label}>Repeat on</Text>
            <DayChips days={days} onChange={setDays} />
          </View>
        ) : null}

        <GroupPicker groups={snapshot.groups} selectedId={selectedGroupId} onSelect={chooseGroup} />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable accessibilityRole="button" accessibilityLabel="Save" onPress={onSave} disabled={busy} style={styles.button}>
          <Text style={styles.buttonText}>{busy ? 'Saving…' : 'Save'}</Text>
        </Pressable>
      </ScrollView>
      {existing ? (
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
  scroll: {
    flex: 1,
  },
  container: {
    padding: 20,
    gap: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  label: {
    fontSize: 14,
    color: theme.muted,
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
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  toggleLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.text,
  },
  days: {
    gap: 8,
  },
  button: {
    backgroundColor: theme.green,
    borderRadius: 16,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: theme.greenInk,
    fontSize: 17,
    fontWeight: '700',
  },
  delete: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.dangerBg,
    borderWidth: 1,
    borderColor: '#5A332E',
  },
  deleteText: {
    color: theme.danger,
    fontSize: 16,
    fontWeight: '600',
  },
  error: {
    color: theme.danger,
  },
  missing: {
    color: theme.muted,
    padding: 24,
  },
});
