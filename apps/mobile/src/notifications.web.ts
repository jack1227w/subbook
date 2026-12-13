import type { Subscription } from '@subbook/core';

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getNotificationPermission(): Promise<NotificationPermissionState> {
  return 'unsupported';
}

export async function requestNotificationPermission(): Promise<boolean> {
  return false;
}

export async function scheduleRenewalReminders(_subscriptions: readonly Subscription[]): Promise<number> {
  return 0;
}

export async function cancelRenewalReminders(): Promise<void> {
  // Local notifications are native-only.
}

export async function sendTestNotification(): Promise<void> {
  // Local notifications are native-only.
}
