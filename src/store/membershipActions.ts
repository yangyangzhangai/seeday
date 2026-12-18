// DOC-DEPS: src/store/README.md -> docs/MEMBERSHIP_SPEC.md
import { supabase } from '../api/supabase';
import { normalizePreferencesForMembership } from './authPreferenceHelpers';
import { syncAnnotationStateWithPreferences } from './authStoreRuntimeHelpers';
import { useAuthStore } from './useAuthStore';
import { resolveMembershipState } from '../lib/membership';
import { captureAccountSession } from './accountSession';
import { watchPurchases, purchase, restorePurchase } from './paymentActions';
export { listPlans, canRestorePurchase, clearPendingCheckoutSession,
  getPendingCheckoutSessionId, finalizePendingCheckout } from './paymentActions';

export async function submitMembershipAction(plan: 'monthly' | 'yearly' | 'restore') {
  const current = captureAccountSession(useAuthStore.getState().user?.id);
  const result = plan === 'restore' ? await restorePurchase() : await purchase(plan === 'yearly' ? 'annual' : 'monthly');
  if (result.success) await refreshMembershipFromServer();
  if (!current(useAuthStore.getState().user?.id)) return null;
  return result;
}

function applyMembership(user: NonNullable<ReturnType<typeof useAuthStore.getState>['user']>) {
  const { isPlus, source, plan } = resolveMembershipState(user);
  const preferences = normalizePreferencesForMembership(useAuthStore.getState().preferences, isPlus);
  syncAnnotationStateWithPreferences(preferences, isPlus);
  useAuthStore.setState({ user, preferences, isPlus, membershipSource: source, membershipPlan: plan });
}

export async function refreshMembershipFromServer() {
  const current = captureAccountSession(useAuthStore.getState().user?.id);
  try {
    const { data, error } = await supabase.auth.getUser();
    const local = useAuthStore.getState().user;
    if (!error && data.user && local && current(data.user.id) && current(local.id)) {
      applyMembership({ ...local, app_metadata: data.user.app_metadata });
    }
  } catch { /* Recheck at next sign-in or transaction update. */ }
}

export function monitorMembership(owner?: string) {
  if (!owner) return;
  const stop = watchPurchases(owner, refreshMembershipFromServer);
  const recheck = () => {
    const { user, isPlus } = useAuthStore.getState();
    if (user?.id !== owner || resolveMembershipState(user).isPlus === isPlus) return;
    applyMembership(user);
    void refreshMembershipFromServer();
  };
  const refreshVisible = () => {
    if (document.visibilityState === 'visible' && useAuthStore.getState().user?.id === owner) {
      void refreshMembershipFromServer();
    }
  };
  refreshVisible();
  const timer = window.setInterval(recheck, 30_000);
  const refreshTimer = window.setInterval(refreshVisible, 300_000);
  document.addEventListener('visibilitychange', refreshVisible);
  return () => {
    window.clearInterval(timer);
    window.clearInterval(refreshTimer);
    document.removeEventListener('visibilitychange', refreshVisible);
    stop();
  };
}
