// DOC-DEPS: src/store/README.md -> src/features/profile/README.md
import { callFeedbackDashboardAPI } from '../api/client';
import { captureAccountSession } from './accountSession';
import { create } from 'zustand';
import { submitFeedback, type FeedbackPayload } from '../services/feedback/submitFeedback';
import { useAuthStore } from './useAuthStore';
export type { FeedbackRow } from '../api/client';

export const useAiReport = create<{ record?: string; owner?: string }>(() => ({}));
export function openAiReport(kind: 'annotation' | 'diary', recordId: string) {
  const owner = useAuthStore.getState().user?.id;
  if (owner) useAiReport.setState({ owner, record: kind + '/' + recordId });
}
export function closeAiReport() {
  useAiReport.setState({ owner: undefined, record: undefined });
}
export async function sendFeedback(payload: FeedbackPayload) {
  if (!payload.userId || payload.userId !== useAuthStore.getState().user?.id) throw new Error('account_changed');
  return submitFeedback(payload);
}

export async function loadFeedbackDashboard(owner: string) {
  const current = captureAccountSession(owner);
  if (!current(useAuthStore.getState().user?.id)) throw new Error('account_changed');
  const rows = await callFeedbackDashboardAPI(owner);
  if (!current(useAuthStore.getState().user?.id)) throw new Error('account_changed');
  return rows;
}
