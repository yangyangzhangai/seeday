// DOC-DEPS: LLM.md -> src/store/README.md -> api/README.md
import { setInputMetrics } from '../lib/inputMetrics';
import type { User } from '@supabase/supabase-js';
import { callDeleteAccountAPI } from '../api/client';
import { supabase } from '../api/supabase';
import { logDiagnostic } from '../lib/diagnostics';
import { getSupabaseSession } from '../lib/supabase-utils';
import { authorizeWithNativeApple, isNativeAppleSignInAvailable } from '../services/native/appleSignInService';
import { clearLocalDomainStores, setScopeForAuthUser, resolveOAuthRedirectUrl } from './authStoreRuntimeHelpers';
import { purgeAccountStorage, isAccountScopeCurrent, type AccountScopeSnapshot } from './storageScope';

type GetCurrentUser = () => User | null;

async function getAppleDeletionCode(user: User): Promise<string | undefined> {
  const providers = user.app_metadata?.providers;
  const hasAppleIdentity = user.identities?.some((identity) => identity?.provider === 'apple')
    || (Array.isArray(providers) && providers.includes('apple'));
  if (!hasAppleIdentity) return undefined;
  if (!isNativeAppleSignInAvailable()) {
    throw new Error('Apple account deletion requires native reauthorization');
  }
  const redirectTo = resolveOAuthRedirectUrl();
  if (!redirectTo || /placeholder\.seeday\.app/i.test(redirectTo)) {
    throw new Error('Invalid Apple OAuth redirect URI');
  }
  return (await authorizeWithNativeApple(redirectTo)).authorizationCode;
}

export async function submitAccountDeletion(
  origin: AccountScopeSnapshot,
  getCurrentUser: GetCurrentUser,
  authorizationCode?: string,
): Promise<void> {
  if (!isAccountScopeCurrent(origin, getCurrentUser()?.id)) throw new Error('delete_account_context_changed');
  await callDeleteAccountAPI(origin, { authorizationCode });
  purgeAccountStorage(origin.userId);
  setInputMetrics(origin.userId, false);
  if (!isAccountScopeCurrent(origin, getCurrentUser()?.id)) return;

  const session = await getSupabaseSession('auth.delete_account.cleanup');
  if (!isAccountScopeCurrent(origin, getCurrentUser()?.id)) return;
  if (session && session.user.id !== origin.userId) return;

  // Invalidate late responses even if the native SDK omits SIGNED_OUT.
  setScopeForAuthUser(null, 'account-deleted');
  clearLocalDomainStores(undefined, true);
  if (!session) return;
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) throw error;
}

export async function deleteConfirmedAccount(
  origin: AccountScopeSnapshot,
  getCurrentUser: GetCurrentUser,
): Promise<{ error: unknown }> {
  const user = getCurrentUser();
  if (!user || !isAccountScopeCurrent(origin, user.id)) {
    return { error: new Error('delete_account_context_changed') };
  }

  try {
    const authorizationCode = await getAppleDeletionCode(user);
    await submitAccountDeletion(origin, getCurrentUser, authorizationCode);
    return { error: null };
  } catch (error) {
    logDiagnostic('error', 'auth.account_delete.failed', { error });
    return { error };
  }
}
