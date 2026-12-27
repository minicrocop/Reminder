import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';

import { CheckRow } from '@/components/CheckRow';
import { useReminders } from '@/lib/reminders';
import { formatClock, formatWhen, habitRows, selectedDayNames } from '@/lib/schedule';

export default function HabitsScreen() {
  const { snapshot, loading, error, refresh, checkReminder } = useReminders();
  const [now, setNow] = useState(() => new Date());
  const rows = useMemo(() => habitRows(snapshot.reminders, snapshot.completions, now), [now, snapshot]);

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      refresh();
      const timer = setInterval(() => setNow(new Date()), 30_000);
      return () => clearInterval(timer);
    }, [refresh])
  );

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.section}>Today</Text>
      {rows.today.length === 0 ? <Text style={styles.empty}>No habits left for today.</Text> : null}
      {rows.today.map((row) => (
        <CheckRow
          key={`${row.reminder.id}:${row.scheduledFor}`}
          title={row.reminder.title}
          detail={formatClock(row.reminder.minutes)}
          overdue={row.overdue}
          onCheck={() => checkReminder(row.reminder.id, row.scheduledFor)}
          onPress={() => router.push({ pathname: '/create', params: { id: row.reminder.id } })}
        />
      ))}

      {rows.missed.length > 0 ? <Text style={styles.section}>Missed</Text> : null}
      {rows.missed.map((row) => (
        <CheckRow
          key={`${row.reminder.id}:${row.scheduledFor}`}
          title={row.reminder.title}
          detail={formatWhen(row.scheduledFor)}
          overdue
          onCheck={() => checkReminder(row.reminder.id, row.scheduledFor)}
          onPress={() => router.push({ pathname: '/create', params: { id: row.reminder.id } })}
        />
      ))}

      <Text style={styles.section}>Other days</Text>
      {rows.otherDays.length === 0 ? <Text style={styles.empty}>No habits scheduled for other days.</Text> : null}
      {rows.otherDays.map((reminder) => (
        <CheckRow
          key={reminder.id}
          title={reminder.title}
          detail={`${selectedDayNames(reminder.days)} · ${formatClock(reminder.minutes)}`}
          onPress={() => router.push({ pathname: '/create', params: { id: reminder.id } })}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 6,
    fontSize: 13,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
  },
  empty: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    color: '#555',
  },
  error: {
    paddingHorizontal: 16,
    paddingTop: 12,
    color: '#c62828',
  },
});
