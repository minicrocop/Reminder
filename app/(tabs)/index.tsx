import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/AppText';
import { CheckRow } from '@/components/CheckRow';
import { EmptyCard } from '@/components/EmptyCard';
import { HeaderActions } from '@/components/HeaderActions';
import { SwipeRow } from '@/components/SwipeRow';
import { theme } from '@/constants/theme';
import { useReminders } from '@/lib/reminders';
import { activeOnceReminders, formatWhen, isPastDue } from '@/lib/schedule';

function headerDate(now: Date) {
  return now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

export default function RememberScreen() {
  const { snapshot, loading, error, refresh, checkReminder, removeReminder } = useReminders();
  const [now, setNow] = useState(() => new Date());
  const reminders = activeOnceReminders(snapshot.reminders);

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      refresh();
      const timer = setInterval(() => setNow(new Date()), 30_000);
      return () => clearInterval(timer);
    }, [refresh])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New reminder"
          onPress={() => router.push('/create')}
          style={styles.plus}>
          <Text style={styles.plusMark}>+</Text>
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.date}>{headerDate(now)}</Text>
          <Text style={styles.title}>Remember</Text>
        </View>
        <HeaderActions />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={reminders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={theme.green} />}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyCard title="Nothing coming up." detail="Tap New reminder to add one." />
            <Text style={styles.footer}>Saved on this phone and your private online list.</Text>
          </View>
        }
        ListFooterComponent={
          reminders.length > 0 ? (
            <View style={styles.listFooter}>
              <Text style={styles.footer}>Saved on this phone and your private online list.</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const scheduledAt = item.scheduledAt ?? 0;
          const group = snapshot.groups.find((entry) => entry.id === item.groupId);
          return (
            <SwipeRow label={item.title} onDelete={() => removeReminder(item.id)}>
              <CheckRow
                title={item.title}
                detail={formatWhen(scheduledAt)}
                overdue={isPastDue(scheduledAt, now.getTime())}
                groupName={group?.name}
                groupColor={group?.color}
                onCheck={() => checkReminder(item.id)}
                onPress={() => router.push({ pathname: '/create', params: { id: item.id } })}
              />
            </SwipeRow>
          );
        }}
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
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 18,
    gap: 12,
  },
  plus: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: theme.greenDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusMark: {
    color: '#F4FFFB',
    fontSize: 32,
    fontWeight: '500',
    marginTop: -2,
  },
  heading: {
    flex: 1,
  },
  date: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    color: theme.text,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 84,
    gap: 10,
    flexGrow: 1,
  },
  emptyWrap: {
    gap: 16,
    paddingTop: 4,
  },
  listFooter: {
    gap: 10,
    paddingTop: 18,
    alignItems: 'center',
  },
  footer: {
    color: theme.faint,
    fontSize: 14,
    textAlign: 'center',
  },
  error: {
    color: theme.danger,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
});
