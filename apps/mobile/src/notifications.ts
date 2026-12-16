import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { buildReminderPlan, formatAmount, type Subscription } from '@subbook/core';
import { formatDate, t } from '@subbook/i18n';

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

const CHANNEL_ID = 'renewals';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false
  })
});

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: t('续费提醒'),
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null
  });
}

export async function getNotificationPermission(): Promise<NotificationPermissionState> {
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.granted) return 'granted';
    return permission.canAskAgain === false ? 'denied' : 'undetermined';
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  // Channel creation is an Android nicety; never let it turn a real permission grant into
  // a false "not allowed" result (seen in Expo Go when the channel call throws).
  try {
    await ensureChannel();
  } catch (channelError) {
    console.warn('[subbook] notification channel setup failed', channelError);
  }

  try {
    // Ask unconditionally: Android can keep a stale cached "denied" value after the user
    // enables notifications for Expo Go in system settings. Calling request again is a
    // no-op when the permission is already granted.
    const requested = await Notifications.requestPermissionsAsync();
    if (requested.granted) return true;
    const current = await Notifications.getPermissionsAsync();
    return current.granted;
  } catch (requestError) {
    console.warn('[subbook] notification permission request failed', requestError);
    try {
      const current = await Notifications.getPermissionsAsync();
      return current.granted;
    } catch {
      return false;
    }
  }
}

export async function scheduleRenewalReminders(subscriptions: readonly Subscription[]): Promise<number> {
  try {
    await ensureChannel();
  } catch (channelError) {
    console.warn('[subbook] notification channel setup failed', channelError);
  }
  await Notifications.cancelAllScheduledNotificationsAsync();

  const plan = buildReminderPlan(subscriptions, {
    horizonDays: 120,
    offsets: [7, 3, 1, 0],
    hour: 9,
    limit: 50
  });

  let scheduled = 0;
  for (const item of plan) {
    const title =
      item.offsetDays === 0
        ? t('{name} 今天续费', { name: item.name })
        : t('{name} {days} 天后续费', { name: item.name, days: item.offsetDays });
    const body = `${formatAmount(item.price, item.currency)} · ${formatDate(item.renewalDate)}`;
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: false,
          data: {
            subscriptionId: item.subscriptionId,
            renewalDate: item.renewalDate,
            offsetDays: item.offsetDays
          }
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(item.triggerAt),
          channelId: CHANNEL_ID
        }
      });
      scheduled += 1;
    } catch (error) {
      console.warn('[subbook] failed to schedule reminder', error);
    }
  }
  return scheduled;
}

export async function cancelRenewalReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[subbook] failed to cancel reminders', error);
  }
}

export async function sendTestNotification(): Promise<void> {
  try {
    await ensureChannel();
  } catch (channelError) {
    console.warn('[subbook] notification channel setup failed', channelError);
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: t('SubBook 测试通知'),
      body: t('通知正常，续费提醒会在这里出现。'),
      sound: false
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId: CHANNEL_ID
    }
  });
}
