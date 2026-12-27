import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { CheckRow } from '@/components/CheckRow';
import { useReminders } from '@/lib/reminders';
import { activeOnceReminders, formatWhen, isPastDue } from '@/lib/schedule';

export default function RemindersScreen() {
  const { snapshot, loading, error, refresh, checkReminder } = useReminders();
  const [now, setNow] = useState(() => Date.now());
  const reminders = activeOnceReminders(snapshot.reminders);

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      refresh();
      const timer = setInterval(() => setNow(Date.now()), 30_000);
      return () => clearInterval(timer);
    }, [refresh])
  );

  return (
    <View style={styles.container}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={reminders}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
        ListEmptyComponent={<Text style={styles.empty}>No reminders yet. Tap Add to create one.</Text>}
        renderItem={({ item }) => {
          const scheduledAt = item.scheduledAt ?? 0;
          return (
            <CheckRow
              title={item.title}
              detail={formatWhen(scheduledAt)}
              overdue={isPastDue(scheduledAt, now)}
              onCheck={() => checkReminder(item.id)}
              onPress={() => router.push({ pathname: '/create', params: { id: item.id } })}
            />
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  empty: {
    padding: 24,
    color: '#555',
    fontSize: 16,
  },
  error: {
    paddingHorizontal: 16,
    paddingTop: 12,
    color: '#c62828',
  },
});
