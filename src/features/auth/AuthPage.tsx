// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/features/auth/README.md -> src/store/useAuthStore.ts
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { Mail, Lock, Loader2, User, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/useAuthStore';
import { PrivacyPolicyPanel } from '../profile/components/PrivacyPolicyPanel';
import { TermsPanel } from '../profile/components/TermsPanel';
import { PasswordRecovery } from './PasswordRecovery';
import { useResendCodeCooldown } from './useResendCodeCooldown';
import {
  getAuthErrorMessage,
  isDuplicateEmailError,
  isObfuscatedDuplicateSignUp,
} from './authSignupHelpers';

export const AuthPage: React.FC = () => {
  const authMascotSrc = '/assets/auth-login-mascot.png';
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.loading);
  const { signIn, signUp, verifySignUpCode, resendSignUpCode, signInWithApple, signInWithGoogle } = useAuthStore();
  const [recovering, setRecovering] = React.useState(false);
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [nickname, setNickname] = React.useState('');
  const [verificationCode, setVerificationCode] = React.useState('');
  const [pendingSignUpEmail, setPendingSignUpEmail] = React.useState<string | null>(null);
  const [isLogin, setIsLogin] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [appleLoading, setAppleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [resendLoading, setResendLoading] = React.useState(false);
  const [showPrivacy, setShowPrivacy] = React.useState(false);
  const [showTerms, setShowTerms] = React.useState(false);
  const resendCooldown = useResendCodeCooldown();

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const resetSignUpCodeState = () => {
    setVerificationCode('');
    setPendingSignUpEmail(null);
    resendCooldown.reset();
  };

  const handleResend = async () => {
    if (!pendingSignUpEmail || resendCooldown.isCoolingDown) return;
    setResendLoading(true);
    setError(null);
    try {
      const { error } = await resendSignUpCode(pendingSignUpEmail);
      if (error) throw error;
      resendCooldown.start();
    } catch (err: any) {
      setError(getAuthErrorMessage(t, err.message || t('auth_error_generic')));
    } finally {
      setResendLoading(false);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const account = identifier.trim();
      if (!isValidEmail(account)) {
        throw new Error(t('auth_error_invalid_account'));
      }
      const emailToUse = account;
      if (isLogin) {
        const { error: signInError } = await signIn(emailToUse, password);
        if (signInError) throw signInError;
        navigate('/chat', { replace: true });
      } else {
        if (pendingSignUpEmail) {
          const { error: verifyError } = await verifySignUpCode(pendingSignUpEmail, verificationCode);
          if (verifyError) throw verifyError;
          resetSignUpCodeState();
          navigate('/chat', { replace: true });
        } else {
          const { data: signUpData, error: signUpError } = await signUp(emailToUse, password, nickname || undefined);
          if (isDuplicateEmailError(signUpError) || isObfuscatedDuplicateSignUp({
            email: emailToUse,
            data: signUpData,
            error: signUpError,
          })) {
            throw new Error(t('auth_error_user_exists'));
          }
          if (signUpError) throw signUpError;
          setPendingSignUpEmail(emailToUse);
          resendCooldown.start();
        }
      }
    } catch (err: any) {
      setError(getAuthErrorMessage(t, err.message || t('auth_error_generic')));
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setAppleLoading(true);
    setError(null);
    const { error: signInError } = await signInWithApple();
    if (signInError) {
      setError(getAuthErrorMessage(t, signInError.message || t('auth_error_generic')));
      setAppleLoading(false);
      return;
    }
    navigate('/chat', { replace: true });
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);
    const { error: signInError } = await signInWithGoogle();
    if (signInError) {
      setError(getAuthErrorMessage(t, signInError.message || t('auth_error_generic')));
      setGoogleLoading(false);
    }
  };

  const canSubmit = isLogin
    ? Boolean(identifier.trim() && password.length >= 6 && !loading)
    : pendingSignUpEmail
      ? Boolean(verificationCode.trim().length === 6 && !loading)
      : Boolean(identifier.trim() && password.length >= 6 && !loading);

  if (authLoading) {
    return <div className="fixed inset-0 bg-gray-50" />;
  }
  if (user) {
    return <Navigate to="/chat" replace />;
  }

  if (recovering) {
    return <PasswordRecovery initialEmail={identifier} onBack={(email) => {
      setIdentifier(email);
      setRecovering(false);
    }} />;
  }
  if (showTerms) {
    return <TermsPanel onClose={() => setShowTerms(false)} />;
  }
  if (showPrivacy) {
    return <PrivacyPolicyPanel onClose={() => setShowPrivacy(false)} />;
  }

  return (
    <div className="app-scroll-container fixed inset-0 flex flex-col overflow-y-auto bg-[#f4f7f4] px-8 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col pt-16 pb-12">
        <div className="relative mb-8 pt-20">
          <motion.img
            src={authMascotSrc}
            alt=""
            aria-hidden="true"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="absolute -top-[28px] -left-2 h-32 w-32 object-contain"
          />

          <h1 className="app-display-title text-center text-[#4a5d4c]">
            {isLogin ? t('auth_welcome_back') : t('auth_create_account')}
          </h1>

          <p className="app-body mt-4 text-center text-[#4a5d4c]/60">
            {isLogin ? t('auth_login_subtitle') : t('auth_register_subtitle')}
          </p>
        </div>

        <div className="space-y-3">
          <div className="group flex items-center gap-3 rounded-[24px] border border-white bg-white/60 p-5 shadow-sm backdrop-blur-xl transition-all focus-within:border-[#8fae91] focus-within:bg-white">
            <div className="text-[#4a5d4c]/30 transition-colors group-focus-within:text-[#4a5d4c]">
              <Mail size={20} />
            </div>
              <input
                type="text"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (!isLogin) {
                    resetSignUpCodeState();
                    setMessage(null);
                  }
                }}
                placeholder={t('auth_account_placeholder')}
                  className="app-form-text flex-1 border-none bg-transparent font-bold text-[#4a5d4c] outline-none placeholder:text-[#4a5d4c]/20"
              />
            </div>

          {!isLogin && !pendingSignUpEmail ? (
            <div className="group flex items-center gap-3 rounded-[24px] border border-white bg-white/60 p-5 shadow-sm backdrop-blur-xl transition-all focus-within:border-[#8fae91] focus-within:bg-white">
              <div className="text-[#4a5d4c]/30 transition-colors group-focus-within:text-[#4a5d4c]">
                <User size={20} />
              </div>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder={t('auth_nickname_placeholder')}
                  className="app-form-text flex-1 border-none bg-transparent font-bold text-[#4a5d4c] outline-none placeholder:text-[#4a5d4c]/20"
              />
            </div>
          ) : null}

          {pendingSignUpEmail ? (
            <div className="rounded-[24px] border border-[#8fae91]/40 bg-[#eef6ef] px-4 py-4 text-[#4a5d4c] shadow-sm">
              <p className="app-caption font-bold">{t('auth_register_success')}</p>
              <p className="app-body mt-2 break-all font-black">{pendingSignUpEmail}</p>
            </div>
          ) : null}

          {pendingSignUpEmail ? (
            <div className="group flex items-center gap-3 rounded-[24px] border border-white bg-white/60 p-5 shadow-sm backdrop-blur-xl transition-all focus-within:border-[#8fae91] focus-within:bg-white">
              <div className="text-[#4a5d4c]/30 transition-colors group-focus-within:text-[#4a5d4c]">
                <Lock size={20} />
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canSubmit) {
                    void handleSubmit();
                  }
                }}
                placeholder={t('auth_otp_placeholder')}
                  className="app-form-text flex-1 border-none bg-transparent font-bold text-[#4a5d4c] outline-none placeholder:text-[#4a5d4c]/20"
              />
            </div>
          ) : (
            <div className="group flex items-center gap-3 rounded-[24px] border border-white bg-white/60 p-5 shadow-sm backdrop-blur-xl transition-all focus-within:border-[#8fae91] focus-within:bg-white">
              <div className="text-[#4a5d4c]/30 transition-colors group-focus-within:text-[#4a5d4c]">
                <Lock size={20} />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canSubmit) {
                    void handleSubmit();
                  }
                }}
                placeholder={t('onboarding2_auth_password_placeholder')}
                  className="app-form-text flex-1 border-none bg-transparent font-bold text-[#4a5d4c] outline-none placeholder:text-[#4a5d4c]/20"
              />
            </div>
          )}

          {isLogin && (
            <div className="flex justify-end px-1">
              <button type="button" disabled={loading || appleLoading || googleLoading}
                className="app-description min-h-[44px] font-semibold text-[#4a5d4c] underline underline-offset-4"
                onClick={() => {
                  setPassword('');
                  setMessage(null);
                  setError(null);
                  setRecovering(true);
                }}>
                {t('auth_forgot_password')}
              </button>
            </div>
          )}
          {pendingSignUpEmail ? (
            <div className="flex justify-end px-1">
              <button
                type="button"
                onClick={() => { void handleResend(); }}
                disabled={resendLoading || resendCooldown.isCoolingDown}
                className="app-caption font-bold text-[#4a5d4c]/50 underline decoration-[#4a5d4c]/20 disabled:opacity-40"
              >
                {resendLoading ? <Loader2 size={12} className="inline animate-spin mr-1" /> : null}
                {t('auth_resend_code')}
                {resendCooldown.isCoolingDown ? ` (${resendCooldown.remainingSeconds}s)` : null}
              </button>
            </div>
          ) : null}
          {error ? <p className="app-caption px-2 text-red-500">{error}</p> : null}
          {message && !pendingSignUpEmail ? <p className="app-caption px-2 text-[#4a5d4c]">{message}</p> : null}
          <p className="app-caption pt-1 text-center text-[#4a5d4c]/40">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
                setMessage(null);
                resetSignUpCodeState();
              }}
              className="ml-1 font-bold text-[#4a5d4c] underline decoration-[#4a5d4c]/20"
            >
              {isLogin ? t('auth_switch_to_register') : t('auth_switch_to_login')}
            </button>
          </p>

          <div className="flex items-center gap-4 py-1">
            <div className="h-[1px] flex-1 bg-[#4a5d4c]/5" />
            <span className="app-badge font-bold uppercase text-[#4a5d4c]/20">{t('auth_or_divider')}</span>
            <div className="h-[1px] flex-1 bg-[#4a5d4c]/5" />
          </div>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={handleAppleSignIn}
              disabled={appleLoading || googleLoading}
              className="flex flex-1 items-center justify-center gap-3 rounded-[24px] border border-white bg-white/60 p-5 font-bold text-[#4a5d4c] shadow-sm backdrop-blur-xl transition-all hover:bg-white hover:shadow-md disabled:opacity-50"
            >
              {appleLoading ? <Loader2 size={20} className="animate-spin" /> : null}
              <span className="app-body font-bold">{t('auth_apple_signin')}</span>
            </button>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={appleLoading || googleLoading}
              className="flex flex-1 items-center justify-center gap-3 rounded-[24px] border border-white bg-white/60 p-5 font-bold text-[#4a5d4c] shadow-sm backdrop-blur-xl transition-all hover:bg-white hover:shadow-md disabled:opacity-50"
            >
              {googleLoading ? <Loader2 size={20} className="animate-spin" /> : null}
              <span className="app-body font-bold">{t('auth_google_signin')}</span>
            </button>
          </div>
        </div>

        <div className="mt-auto pt-6">
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => { void handleSubmit(); }}
            disabled={!canSubmit}
            className={`app-section-title flex w-full items-center justify-center gap-2 rounded-[28px] py-5 font-bold transition-all ${
              canSubmit
                ? 'bg-[#4a5d4c] text-white shadow-xl shadow-[#4a5d4c]/20 hover:bg-[#3d4d3f]'
                : 'cursor-not-allowed bg-[#4a5d4c]/10 text-[#4a5d4c]/20 shadow-none'
            }`}
          >
            {loading ? (
              <Loader2 size={20} className="animate-spin" />
            ) : (
              <>
                {isLogin ? t('auth_login_button') : pendingSignUpEmail ? t('auth_verify_button') : t('auth_register_button')} <ChevronRight size={20} />
              </>
            )}
          </motion.button>

          <p className="app-badge mt-6 text-center font-normal normal-case text-[#4a5d4c]/30">
            {t('auth_agreement_prefix')}{' '}
            <button type="button" onClick={() => setShowTerms(true)} className="underline underline-offset-2 active:opacity-50">
              {t('auth_agreement_terms')}
            </button>
            {' '}{t('auth_agreement_and')}{' '}
            <button type="button" onClick={() => setShowPrivacy(true)} className="underline underline-offset-2 active:opacity-50">
              {t('auth_agreement_privacy')}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
