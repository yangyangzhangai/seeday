// DOC-DEPS: src/store/README.md -> src/features/profile/README.md -> docs/PROACTIVE_REMINDER_SPEC.md
import { create } from 'zustand';
import { Capacitor } from '@capacitor/core';
import { checkNotificationPermission } from '../services/notifications/localNotificationService';
import { enableSystemNotifications } from '../services/native/notificationSettings';

type Permission = Awaited<ReturnType<typeof checkNotificationPermission>>;
interface NotificationPermissionState {
  status: Permission | null;
  opening: boolean;
  failed: boolean;
  refresh: () => Promise<void>;
  enable: () => Promise<void>;
}

// System permission belongs to the device. Never persist it as the account's opt-in.
let revision = 0;
export const useNotificationPermissionStore = create<NotificationPermissionState>((set, get) => ({
  status: null,
  opening: false,
  failed: false,
  refresh: async () => {
    if (!Capacitor.isNativePlatform()) return;
    const read = ++revision;
    const status = await checkNotificationPermission();
    if (read === revision) set({ status });
  },
  enable: async () => {
    if (get().opening) return;
    set({ opening: true, failed: false });
    try {
      await enableSystemNotifications();
      await get().refresh();
    } catch {
      set({ failed: true });
    } finally {
      set({ opening: false });
    }
  },
}));
