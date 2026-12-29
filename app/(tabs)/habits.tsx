import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/AppText';
import { CheckRow } from '@/components/CheckRow';
import { EmptyCard } from '@/components/EmptyCard';
import { HeaderActions } from '@/components/HeaderActions';
import { SwipeRow } from '@/components/SwipeRow';
import { theme } from '@/constants/theme';
import { setHabitDay, syncHabitDay, useHabitDay } from '@/lib/habitDay';
import { useReminders } from '@/lib/reminders';
import { addDays, formatClock, formatWhen, habitRows, sameLocalDay } from '@/lib/schedule';

function headerDay(now: Date) {
  return now.toLocaleDateString('en-US', { weekday: 'long' });
}

function headerDate(now: Date) {
  return now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function HabitsScreen() {
  const { snapshot, loading, error, refresh, checkReminder, skipHabit, uncheckHabit, removeReminder } = useReminders();
  const selectedDay = useHabitDay();
  const [clock, setClock] = useState(() => new Date());
  const rows = useMemo(
    () => habitRows(snapshot.reminders, snapshot.completions, selectedDay, clock),
    [clock, selectedDay, snapshot]
  );
  const viewingToday = sameLocalDay(selectedDay, clock);
  const canResolve = selectedDay.getTime() <= clock.getTime();
  const empty = snapshot.reminders.every((reminder) => reminder.kind !== 'daily');

  useFocusEffect(
    useCallback(() => {
      const now = new Date();
      syncHabitDay(now);
      setClock(now);
      refresh();
      const timer = setInterval(() => {
        const next = new Date();
        syncHabitDay(next);
        setClock(next);
      }, 30_000);
      return () => clearInterval(timer);
    }, [refresh])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={theme.green} />}>
        <View style={styles.header}>
          <View style={styles.dateNav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              onPress={() => setHabitDay(addDays(selectedDay, -1))}
              style={styles.arrow}>
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            <View style={styles.dateButton}>
              <Text style={styles.kicker}>{headerDay(selectedDay)}</Text>
              <Text style={styles.date}>{headerDate(selectedDay)}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next day"
              onPress={() => setHabitDay(addDays(selectedDay, 1))}
              style={styles.arrow}>
              <Text style={styles.arrowText}>›</Text>
            </Pressable>
          </View>
          <HeaderActions />
        </View>
        <Text style={styles.title}>Daily habits</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {empty ? (
          <View style={styles.emptyWrap}>
            <EmptyCard title="No daily habits yet." detail="Tap New habit to add one." />
            <Text style={styles.hint}>Swipe to move between History, Reminders, and Habits.</Text>
          </View>
        ) : (
          <View style={styles.sections}>
            {rows.today.length > 0 ? (
              <Text style={styles.section}>{viewingToday ? 'Today' : headerDay(selectedDay)}</Text>
            ) : null}
            {rows.today.map((row) => {
              const group = snapshot.groups.find((entry) => entry.id === row.reminder.groupId);
              return (
                <SwipeRow key={`${row.reminder.id}:${row.scheduledFor}`} label={row.reminder.title} onDelete={() => removeReminder(row.reminder.id)}>
                  <CheckRow
                    title={row.reminder.title}
                    detail={formatClock(row.reminder.minutes)}
                    overdue={row.overdue}
                    status={row.status}
                    groupName={group?.name}
                    groupColor={group?.color}
                    onCheck={
                      canResolve && row.status !== 'done'
                        ? () => checkReminder(row.reminder.id, row.scheduledFor)
                        : undefined
                    }
                    onUncheck={
                      canResolve && row.status !== 'pending'
                        ? () => uncheckHabit(row.reminder.id, row.scheduledFor)
                        : undefined
                    }
                    onSkip={
                      canResolve && row.status === 'pending'
                        ? () => skipHabit(row.reminder.id, row.scheduledFor)
                        : undefined
                    }
                    onPress={() => router.push({ pathname: '/create', params: { id: row.reminder.id } })}
                  />
                </SwipeRow>
              );
            })}

            {viewingToday && rows.missed.length > 0 ? <Text style={styles.section}>Missed</Text> : null}
            {viewingToday
              ? rows.missed.map((row) => {
                  const group = snapshot.groups.find((entry) => entry.id === row.reminder.groupId);
                  return (
                    <SwipeRow key={`${row.reminder.id}:${row.scheduledFor}`} label={row.reminder.title} onDelete={() => removeReminder(row.reminder.id)}>
                      <CheckRow
                        title={row.reminder.title}
                        detail={formatWhen(row.scheduledFor)}
                        overdue
                        status={row.status}
                        groupName={group?.name}
                        groupColor={group?.color}
                        onCheck={() => checkReminder(row.reminder.id, row.scheduledFor)}
                        onSkip={() => skipHabit(row.reminder.id, row.scheduledFor)}
                        onPress={() => router.push({ pathname: '/create', params: { id: row.reminder.id } })}
                      />
                    </SwipeRow>
                  );
                })
              : null}
          </View>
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
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 84,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  dateNav: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateButton: {
    flex: 1,
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
    marginTop: -2,
  },
  kicker: {
    color: theme.muted,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  date: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    color: theme.text,
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 10,
    marginBottom: 18,
  },
  emptyWrap: {
    gap: 16,
  },
  hint: {
    color: theme.faint,
    fontSize: 14,
    textAlign: 'center',
  },
  sections: {
    gap: 10,
  },
  section: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 8,
  },
  error: {
    color: theme.danger,
    marginBottom: 12,
  },
});
