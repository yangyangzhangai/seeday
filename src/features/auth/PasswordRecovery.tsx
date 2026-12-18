// DOC-DEPS: LLM.md -> src/features/auth/README.md -> src/store/README.md
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, KeyRound, Loader2 } from 'lucide-react';
import { resetWithRecoveryCode, sendRecoveryCode } from '../../store/passwordRecoveryActions';
import { useResendCodeCooldown } from './useResendCodeCooldown';

type Props = { initialEmail: string; onBack: (email: string) => void };
const field = 'app-form-text w-full rounded-[22px] border border-white bg-white/80 p-4 text-[#304337] shadow-sm focus:border-[#78917c] focus:outline-none';

function useRecovery(initialEmail: string) {
  const [email, setEmail] = React.useState(initialEmail);
  const [sent, setSent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const cooldown = useResendCodeCooldown();
  const send = async () => {
    if (busy || cooldown.isCoolingDown) return;
    setBusy(true);
    const failure = await sendRecoveryCode(email);
    setError(failure);
    setBusy(false);
    if (failure) return;
    setSent(true);
    cooldown.start();
  };
  const save = async (form: FormData) => {
    if (busy) return;
    setBusy(true);
    const value = (key: string) => String(form.get(key) ?? '');
    const failure = await resetWithRecoveryCode({ email, code: value('code'),
      password: value('password'), confirmation: value('confirmation') });
    setError(failure);
    setDone(!failure);
    setBusy(false);
  };
  return { email, setEmail, sent, busy, error, done, cooldown, send, save };
}

function ResetFields() {
  const { t } = useTranslation();
  return <>
    <input className={field} name="code" inputMode="numeric" autoComplete="one-time-code" required
      maxLength={10} placeholder={t('auth_recovery_code')} aria-label={t('auth_recovery_code')} />
    <input className={field} name="password" type="password" autoComplete="new-password" required
      placeholder={t('change_password_new_placeholder')} aria-label={t('change_password_new_placeholder')} />
    <input className={field} name="confirmation" type="password" autoComplete="new-password" required
      placeholder={t('change_password_confirm_placeholder')} aria-label={t('change_password_confirm_placeholder')} />
  </>;
}

function RecoveryForm({ state }: { state: ReturnType<typeof useRecovery> }) {
  const { t } = useTranslation();
  const { email, busy, sent, cooldown } = state;
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sent) void state.save(new FormData(event.currentTarget));
    else void state.send();
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <p className="app-body break-words leading-relaxed">{t(sent ? 'auth_recovery_sent' : 'auth_recovery_hint', { email: email.trim() })}</p>
      {sent ? <ResetFields /> : (
        <input className={field} type="email" autoComplete="email" autoCapitalize="none" required
          aria-label={t('auth_account_label')} placeholder={t('auth_account_placeholder')}
          disabled={busy} value={email} onChange={event => state.setEmail(event.target.value)} />
      )}
      {state.error && <p className="app-description text-rose-700" role="alert">{t(state.error)}</p>}
      <button type="submit" disabled={busy} className="app-body flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#4a5d4c] font-bold text-white disabled:opacity-50">
        {busy && <Loader2 className="animate-spin" size={18} />}
        {t(sent ? 'auth_recovery_title' : 'auth_recovery_send')}
      </button>
      {sent && (
        <button type="button" className="app-body min-h-[44px] w-full font-semibold disabled:opacity-60"
          disabled={busy || cooldown.isCoolingDown} onClick={() => { void state.send(); }}>
          {t('auth_resend_code')}{cooldown.isCoolingDown && ` (${cooldown.remainingSeconds}s)`}
        </button>
      )}
    </form>
  );
}

export function PasswordRecovery({ initialEmail, onBack }: Props) {
  const { t } = useTranslation();
  const state = useRecovery(initialEmail);
  const { email, busy, done } = state;
  const back = () => onBack(email.trim());
  return (
    <div className="app-scroll-container fixed inset-0 z-[100] overflow-y-auto bg-[#f4f7f4] px-7 pt-safe pb-safe text-[#4a5d4c]">
      <div className="mx-auto max-w-md py-8">
        <button type="button" onClick={back} disabled={busy} className="app-body flex min-h-[44px] items-center gap-1 font-bold">
          <ChevronLeft size={20} />{t('auth_recovery_back')}
        </button>
        <KeyRound className="mb-4 mt-10" size={32} />
        <h1 className="app-display-title">{t(done ? 'change_password_success' : 'auth_recovery_title')}</h1>
        {done ? <p role="status" className="mt-4">{t('auth_recovery_done')}</p> : (
          <RecoveryForm state={state} />
        )}
      </div>
    </div>
  );
}
