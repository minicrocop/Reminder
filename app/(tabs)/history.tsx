import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/AppText';
import { EmptyCard } from '@/components/EmptyCard';
import { HeaderActions } from '@/components/HeaderActions';
import { SwipeRow } from '@/components/SwipeRow';
import { theme } from '@/constants/theme';
import { useReminders } from '@/lib/reminders';
import { formatHistoryStamp, historyRows } from '@/lib/schedule';

export default function HistoryScreen() {
  const { snapshot, loading, error, refresh, removeHistory } = useReminders();
  const rows = historyRows(snapshot.completions);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <HeaderActions />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={theme.green} />}
        ListEmptyComponent={
          <EmptyCard title="Nothing completed yet." detail="Checked reminders will show up here." />
        }
        renderItem={({ item }) => (
          <SwipeRow label={item.title} onDelete={() => removeHistory(item.id)}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/history-item', params: { id: item.id } })}
              style={styles.card}>
              <View style={[styles.accent, item.groupColor ? { backgroundColor: item.groupColor } : null]} />
              <View style={styles.body}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <View style={styles.kindRow}>
                  <View style={[styles.dot, item.groupColor ? { backgroundColor: item.groupColor } : null]} />
                  <Text style={[styles.kind, item.groupColor ? { color: item.groupColor } : null]}>
                    {item.groupName ?? 'Reminder'}
                  </Text>
                </View>
                <Text style={styles.meta}>Scheduled: {formatHistoryStamp(item.scheduledFor)}</Text>
                <Text style={styles.meta}>
                  {item.status === 'skipped' ? 'Skipped' : 'Done'}: {formatHistoryStamp(item.completedAt)}
                </Text>
              </View>
            </Pressable>
          </SwipeRow>
        )}
      />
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  title: {
    color: theme.text,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 84,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: theme.cardRaised,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    overflow: 'hidden',
    minHeight: 118,
  },
  accent: {
    width: 5,
    backgroundColor: theme.orange,
    marginVertical: 14,
    marginLeft: 12,
    borderRadius: 4,
  },
  body: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 6,
  },
  cardTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: '800',
  },
  kindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.orange,
  },
  kind: {
    color: theme.orange,
    fontSize: 15,
    fontWeight: '600',
  },
  meta: {
    color: theme.muted,
    fontSize: 15,
  },
  error: {
    color: theme.danger,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
});
