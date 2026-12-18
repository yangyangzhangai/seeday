// DOC-DEPS: LLM.md -> src/store/README.md -> src/features/auth/README.md
import { createRecoveryAuth } from '../api/supabase';

export interface ResetInput {
  email: string;
  code: string;
  password: string;
  confirmation: string;
}

export function validateReset(input: ResetInput) {
  if (!/^\d{6,10}$/.test(input.code.trim())) return 'auth_recovery_invalid';
  if (input.password.length < 6) return 'change_password_too_short';
  if (input.password !== input.confirmation) return 'change_password_mismatch';
  return null;
}

export async function sendRecoveryCode(email: string) {
  const address = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return 'auth_error_invalid_account';
  try {
    const { error } = await createRecoveryAuth().resetPasswordForEmail(address);
    if (error?.status === 429) return 'auth_error_rate_limit';
    if (error && error.code !== 'user_not_found') return 'auth_recovery_send_failed';
    return null;
  } catch {
    return 'auth_recovery_send_failed';
  }
}

export async function resetWithRecoveryCode(input: ResetInput) {
  const invalid = validateReset(input);
  if (invalid) return invalid;
  const email = input.email.trim();
  let auth: ReturnType<typeof createRecoveryAuth> | undefined;
  let verified = false;
  try {
    auth = createRecoveryAuth();
    const { data, error } = await auth.verifyOtp({ email, token: input.code.trim(), type: 'recovery' });
    if (error?.status === 429) return 'auth_error_rate_limit';
    verified = Boolean(data.session);
    if (error || !verified || data.session?.user.email?.toLowerCase() !== email.toLowerCase()) {
      return 'auth_recovery_invalid';
    }
    const result = await auth.updateUser({ password: input.password });
    return result.error ? 'auth_recovery_update_failed' : null;
  } catch {
    return 'auth_recovery_update_failed';
  } finally {
    if (verified && auth) await auth.signOut({ scope: 'local' }).catch(() => undefined);
  }
}
