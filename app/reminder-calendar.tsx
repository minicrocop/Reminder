import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/AppText';
import { theme } from '@/constants/theme';
import { useReminders } from '@/lib/reminders';
import {
  activeOnceReminders,
  formatWhen,
  isoDay,
  monthCells,
  sameLocalDay,
  startOfLocalDay,
} from '@/lib/schedule';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function ReminderCalendarScreen() {
  const { snapshot } = useReminders();
  const today = startOfLocalDay(new Date());
  const [selected, setSelected] = useState(today);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const cells = useMemo(() => monthCells(cursor.getFullYear(), cursor.getMonth()), [cursor]);
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const reminders = useMemo(() => activeOnceReminders(snapshot.reminders), [snapshot.reminders]);
  const byDay = useMemo(() => {
    const map = new Map<string, typeof reminders>();
    for (const reminder of reminders) {
      if (reminder.scheduledAt == null) continue;
      const key = isoDay(new Date(reminder.scheduledAt));
      const list = map.get(key) ?? [];
      list.push(reminder);
      map.set(key, list);
    }
    return map;
  }, [reminders]);
  const selectedReminders = byDay.get(isoDay(selected)) ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.close}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Reminders</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          style={styles.arrow}>
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>{monthLabel}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          style={styles.arrow}>
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((label, index) => (
          <Text key={`${label}-${index}`} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell, index) => {
          if (!cell) return <View key={`empty-${index}`} style={styles.cell} />;
          const isSelected = sameLocalDay(cell, selected);
          const isToday = sameLocalDay(cell, today);
          const dayReminders = byDay.get(isoDay(cell)) ?? [];
          return (
            <Pressable
              key={isoDay(cell)}
              accessibilityRole="button"
              accessibilityLabel={cell.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelected(startOfLocalDay(cell))}
              style={[styles.cell, isToday && styles.today, isSelected && styles.selected]}>
              <Text style={[styles.day, isSelected && styles.selectedDay]}>{cell.getDate()}</Text>
              <View style={styles.dots}>
                {dayReminders.slice(0, 3).map((reminder) => {
                  const group = snapshot.groups.find((entry) => entry.id === reminder.groupId);
                  return (
                    <View
                      key={reminder.id}
                      style={[styles.dot, { backgroundColor: group?.color ?? theme.orange }]}
                    />
                  );
                })}
              </View>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {selectedReminders.map((reminder) => {
          const group = snapshot.groups.find((entry) => entry.id === reminder.groupId);
          return (
            <Pressable
              key={reminder.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/create', params: { id: reminder.id } })}
              style={styles.card}>
              <View style={[styles.cardDot, { backgroundColor: group?.color ?? theme.orange }]} />
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{reminder.title}</Text>
                <Text style={styles.cardDetail}>{formatWhen(reminder.scheduledAt ?? 0)}</Text>
                {group ? <Text style={[styles.cardGroup, { color: group.color }]}>{group.name}</Text> : null}
              </View>
            </Pressable>
          );
        })}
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
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  month: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '800',
  },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    color: theme.text,
    fontSize: 24,
    fontWeight: '700',
    marginTop: -2,
  },
  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    color: theme.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
  },
  cell: {
    width: '14.2857%',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    paddingVertical: 6,
    gap: 4,
  },
  today: {
    borderWidth: 1,
    borderColor: theme.greenDeep,
  },
  selected: {
    backgroundColor: theme.green,
  },
  day: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  selectedDay: {
    color: theme.greenInk,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  list: {
    padding: 20,
    gap: 10,
    paddingBottom: 40,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.cardRaised,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  cardDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    color: theme.text,
    fontSize: 17,
    fontWeight: '700',
  },
  cardDetail: {
    color: theme.muted,
    fontSize: 14,
  },
  cardGroup: {
    fontSize: 13,
    fontWeight: '600',
  },
});
