// DOC-DEPS: LLM.md -> src/features/auth/README.md
import { beforeEach, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(), verifyOtp: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}));
vi.mock('../api/supabase', () => ({ createRecoveryAuth: () => auth }));
import { resetWithRecoveryCode, sendRecoveryCode } from './passwordRecoveryActions';

const input = { email: ' test@example.com ', code: '012345', password: 'new-test-value', confirmation: 'new-test-value' };
beforeEach(() => {
  vi.resetAllMocks();
  auth.verifyOtp.mockResolvedValue({ data: { session: { user: { email: 'test@example.com' } } }, error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});

it('sends only to a valid trimmed address and does not reveal whether it exists', async () => {
  expect(await sendRecoveryCode('bad')).toBe('auth_error_invalid_account');
  expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  auth.resetPasswordForEmail.mockResolvedValue({ error: { code: 'user_not_found' } });
  expect(await sendRecoveryCode(input.email)).toBeNull();
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('test@example.com');
});

it('shows a localized rate limit or delivery failure', async () => {
  auth.resetPasswordForEmail.mockResolvedValueOnce({ error: { status: 429 } }).mockRejectedValueOnce(new Error());
  expect(await sendRecoveryCode(input.email)).toBe('auth_error_rate_limit');
  expect(await sendRecoveryCode(input.email)).toBe('auth_recovery_send_failed');
});

it('validates both passwords and the code before consuming a recovery token', async () => {
  expect(await resetWithRecoveryCode({ ...input, code: 'abc' })).toBe('auth_recovery_invalid');
  expect(await resetWithRecoveryCode({ ...input, password: 'x' })).toBe('change_password_too_short');
  expect(await resetWithRecoveryCode({ ...input, confirmation: 'other' })).toBe('change_password_mismatch');
  expect(auth.verifyOtp).not.toHaveBeenCalled();
});

it('only updates the email verified by the temporary recovery session', async () => {
  expect(await resetWithRecoveryCode(input)).toBeNull();
  expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'test@example.com', token: '012345', type: 'recovery' });
  expect(auth.updateUser).toHaveBeenCalledWith({ password: input.password });
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

it('rejects an expired token or a session for another account', async () => {
  auth.verifyOtp.mockResolvedValueOnce({ data: { session: null }, error: { status: 403 } });
  expect(await resetWithRecoveryCode(input)).toBe('auth_recovery_invalid');
  expect(await resetWithRecoveryCode({ ...input, email: 'other@example.com' })).toBe('auth_recovery_invalid');
  expect(auth.updateUser).not.toHaveBeenCalled();
  expect(auth.signOut).toHaveBeenCalledTimes(1);
});

it('clears the recovery session even if a password update fails', async () => {
  auth.updateUser.mockRejectedValue(new Error());
  expect(await resetWithRecoveryCode(input)).toBe('auth_recovery_update_failed');
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});
