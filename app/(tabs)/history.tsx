import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { CheckRow } from '@/components/CheckRow';
import { useReminders } from '@/lib/reminders';
import { formatWhen, historyRows } from '@/lib/schedule';

export default function HistoryScreen() {
  const { snapshot, loading, error, refresh } = useReminders();
  const rows = historyRows(snapshot.completions);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return (
    <View style={styles.container}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
        ListEmptyComponent={<Text style={styles.empty}>Completed reminders will show up here.</Text>}
        renderItem={({ item }) => (
          <CheckRow
            title={item.title}
            detail={`Set for ${formatWhen(item.scheduledFor)} · Completed ${formatWhen(item.completedAt)}`}
          />
        )}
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
