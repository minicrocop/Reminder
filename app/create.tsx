import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { DateTimeField } from '@/components/DateTimeField';
import { DayChips } from '@/components/DayChips';
import { useReminders } from '@/lib/reminders';
import { dateWithMinutes, minutesFromDate } from '@/lib/schedule';
import type { Reminder } from '@/lib/types';

export default function CreateScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { snapshot, loading } = useReminders();
  const existing = useMemo(
    () => snapshot.reminders.find((reminder) => reminder.id === id),
    [id, snapshot.reminders]
  );

  if (id && !existing) {
    return (
      <View style={styles.container}>
        <Text>{loading ? 'Loading reminder…' : 'That reminder is no longer available.'}</Text>
      </View>
    );
  }

  return <ReminderForm key={existing?.id ?? 'new'} existing={existing} />;
}

function ReminderForm({ existing }: { existing?: Reminder }) {
  const { saveReminder, removeReminder } = useReminders();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [daily, setDaily] = useState(existing?.kind === 'daily');
  const [days, setDays] = useState(existing?.days ?? 0);
  const [when, setWhen] = useState(() =>
    existing?.scheduledAt
      ? new Date(existing.scheduledAt)
      : dateWithMinutes(new Date(), existing?.minutes ?? minutesFromDate(new Date()) + 60)
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
        },
        existing?.id
      );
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
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.label}>Title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="What should I remind you about?"
        style={styles.input}
      />

      <DateTimeField label="Time" mode="time" value={when} onChange={setWhen} />
      {!daily ? <DateTimeField label="Date" mode="date" value={when} onChange={setWhen} /> : null}

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Daily</Text>
        <Switch value={daily} onValueChange={setDaily} />
      </View>

      {daily ? (
        <View style={styles.days}>
          <Text style={styles.label}>Repeat on</Text>
          <DayChips days={days} onChange={setDays} />
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable onPress={onSave} disabled={busy} style={styles.button}>
        <Text style={styles.buttonText}>{busy ? 'Saving…' : 'Save'}</Text>
      </Pressable>

      {existing ? (
        <Pressable onPress={onDelete} disabled={busy} style={styles.delete}>
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 16,
    backgroundColor: '#fff',
  },
  label: {
    fontSize: 14,
    color: '#555',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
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
  },
  days: {
    gap: 8,
  },
  button: {
    backgroundColor: '#1f6feb',
    borderRadius: 10,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  delete: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: '#c62828',
    fontSize: 16,
    fontWeight: '600',
  },
  error: {
    color: '#c62828',
  },
});
