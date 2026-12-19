// DOC-DEPS: src/store/README.md -> ios/App/App/AppDelegate.swift
import { Capacitor, registerPlugin } from '@capacitor/core';
import { requestNotificationPermission } from '../notifications/localNotificationService';

const settings = registerPlugin<{ open(): Promise<void> }>('SeedayNotificationSettings');

export async function enableSystemNotifications(): Promise<void> {
  // This action is the explicit Settings link. Onboarding owns the first permission prompt.
  if (Capacitor.getPlatform() === 'ios') return settings.open();
  await requestNotificationPermission();
}
