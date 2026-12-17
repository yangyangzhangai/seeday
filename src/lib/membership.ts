// DOC-DEPS: docs/MEMBERSHIP_SPEC.md -> src/store/README.md -> api/README.md
type Account = { app_metadata?: Record<string, unknown>; user_metadata?: unknown };
const TRIAL_MS = 7 * 24 * 60 * 60 * 1000;

function timestamp(value: unknown): number {
  return typeof value === 'string' ? Date.parse(value) : Number.NaN;
}

export function resolveMembershipState(user?: Account | null, { nowMs = Date.now() } = {}) {
  const meta = user?.app_metadata;
  const expires = timestamp(meta?.membership_expires_at);
  if (meta?.membership_plan === 'plus' && expires > nowMs) {
    return { plan: 'plus', isPlus: true, source: 'metadata' } as const;
  }
  const start = timestamp(meta?.trial_started_at);
  if (start <= nowMs && nowMs < start + TRIAL_MS) {
    return { plan: 'plus', isPlus: true, source: 'trial' } as const;
  }
  return { plan: 'free', isPlus: false, source: 'default_free' } as const;
}
