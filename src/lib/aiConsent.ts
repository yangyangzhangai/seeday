// DOC-DEPS: LLM.md -> docs/CURRENT_TASK.md -> docs/AI_USAGE_INVENTORY.md
import type { UserAccountState } from '../types/userAccountState.js';

export const AI_CONSENT_VERSION = '2026-12-16.v2';

export function hasCurrentAiConsent(
  state: Pick<UserAccountState, 'aiConsentStatus' | 'aiConsentVersion'> | null | undefined,
): boolean {
  return state?.aiConsentStatus === 'granted'
    && state.aiConsentVersion === AI_CONSENT_VERSION;
}

export function shouldPromptAiConsent(
  userId: string | undefined,
  loadedFor: string | null,
  state: Pick<UserAccountState, 'aiConsentStatus' | 'aiConsentVersion'> | null,
): boolean {
  if (!userId || loadedFor !== userId || !state) return false;
  return state.aiConsentStatus === 'unknown'
    || (state.aiConsentStatus === 'granted' && !hasCurrentAiConsent(state));
}
