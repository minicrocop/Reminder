import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { DAY_OPTIONS } from './schedule';
import type { Snapshot } from './types';

const CHANNEL_ID = 'reminders';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function notificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'unavailable'> {
  if (Platform.OS === 'web') return 'unavailable';
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return 'granted';
  if (current.status === 'denied') return 'denied';
  return 'undetermined';
}

export async function prepareNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.MAX,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status === 'granted' && Platform.OS === 'android') {
    const exact = await Notifications.getExactAlarmPermissionsAsync();
    if (!exact.granted) {
      await Notifications.requestExactAlarmPermissionsAsync();
    }
  }
  return status === 'granted';
}

export async function rescheduleNotifications(snapshot: Snapshot): Promise<void> {
  if (Platform.OS === 'web') return;

  const allowed = await prepareNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!allowed) return;

  const now = Date.now();

  for (const reminder of snapshot.reminders) {
    if (reminder.kind === 'once' && reminder.scheduledAt != null && reminder.scheduledAt > now) {
      await Notifications.scheduleNotificationAsync({
        identifier: `once:${reminder.id}`,
        content: {
          title: reminder.title,
          body: 'Reminder',
          data: { reminderId: reminder.id },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.scheduledAt,
          channelId: CHANNEL_ID,
          delivery: 'alarmClock',
        },
      });
      continue;
    }

    if (reminder.kind !== 'daily') continue;

    for (const day of DAY_OPTIONS) {
      if ((reminder.days & day.bit) === 0) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `daily:${reminder.id}:${day.key}`,
        content: {
          title: reminder.title,
          body: 'Daily habit',
          data: { reminderId: reminder.id },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: day.notifyWeekday,
          hour: Math.floor(reminder.minutes / 60),
          minute: reminder.minutes % 60,
          channelId: CHANNEL_ID,
          delivery: 'alarmClock',
        },
      });
    }
  }
}
