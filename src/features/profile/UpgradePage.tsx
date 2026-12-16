// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/features/profile/README.md
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  canRestorePurchase,
  clearPendingCheckoutSession,
  finalizePendingCheckout,
  getNativePrices,
  getPaymentSource,
  getPendingCheckoutSessionId,
  purchase,
  restorePurchase,
} from '../../store/paymentActions';
import { MembershipPurchaseModal } from '../../components/membership/MembershipPurchaseModal';
import type { MembershipPopularPlanId } from './membershipTrialEligibility';
import { syncMembershipAfterPayment } from './membershipSync';
import { useAuthStore } from '../../store/useAuthStore';
import type { PaymentPlanType } from '../../services/payment/types';
import { PrivacyPolicyPanel } from './components/PrivacyPolicyPanel';
import { TermsPanel } from './components/TermsPanel';

function resolvePaymentResultKey(code: string | undefined): string {
  if (!code) return 'upgrade_error_generic';
  if (code === 'iap_client_not_ready') return 'upgrade_error_iap_not_ready';
  if (code === 'subscription_failed') return 'upgrade_error_subscription_failed';
  if (code === 'activate_failed') return 'upgrade_error_activate_failed';
  if (code === 'restore_failed') return 'upgrade_error_restore_failed';
  if (code === 'stripe_not_ready') return 'upgrade_error_stripe_not_ready';
  if (code === 'stripe_not_supported') return 'upgrade_error_stripe_not_supported';
  return 'upgrade_error_generic';
}

function resolvePaymentErrorMessage(
  t: (key: string) => unknown,
  code: string | undefined,
  message: string | undefined,
): string {
  const detail = (message || '').trim();
  if (detail && detail !== code) {
    return detail;
  }
  return String(t(resolvePaymentResultKey(code)));
}

export const UpgradePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [document, setDocument] = useState<'terms' | 'privacy' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [priceFailed, setPriceFailed] = useState(false);
  const [nativePrices, setNativePrices] = useState<Partial<Record<PaymentPlanType, string>>>({});
  const usesIap = getPaymentSource() === 'iap';

  React.useEffect(() => {
    if (!usesIap) return;
    let active = true;
    void getNativePrices().then((prices) => {
      if (!active) return;
      setNativePrices(prices);
      setPriceFailed(!prices.monthly || !prices.annual);
    }).catch(() => {
      if (active) setPriceFailed(true);
    });
    return () => { active = false; };
  }, [attempt, usesIap]);
  const pageState = (location.state as {
    disableInitialAnimation?: boolean;
    initialPlanId?: MembershipPopularPlanId;
  } | null) ?? null;
  const disableInitialAnimation = Boolean(pageState?.disableInitialAnimation);
  const initialPlanId = pageState?.initialPlanId;

  React.useEffect(() => {
    const sessionId = getPendingCheckoutSessionId();
    if (!sessionId) return;

    let cancelled = false;
    const run = async () => {
      setIsFinalizing(true);
      try {
        const result = await finalizePendingCheckout(sessionId);
        clearPendingCheckoutSession();

        if (cancelled) return;
        if (!result.success) {
          window.alert(resolvePaymentErrorMessage(t, result.code, result.message));
          return;
        }

        syncMembershipAfterPayment(result.plan);
        window.alert(t('upgrade_purchase_success'));
        navigate('/profile', { replace: true });
      } finally {
        if (!cancelled) {
          setIsFinalizing(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [navigate, t]);

  const handlePurchase = async (planId: 'monthly' | 'yearly') => {
    if (isSubmitting || isFinalizing) return;
    const paymentPlan = planId === 'yearly' ? 'annual' : 'monthly';
    if (usesIap && !nativePrices[paymentPlan]) return;
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;
    setIsSubmitting(true);
    try {
      const result = await purchase(paymentPlan);
      if (useAuthStore.getState().user?.id !== userId) return;
      if (!result.success) {
        if (result.code === 'payment_redirect' || result.code === 'user_cancelled') return;
        window.alert(resolvePaymentErrorMessage(t, result.code, result.message));
        return;
      }
      syncMembershipAfterPayment(result.plan);
      window.alert(t('upgrade_purchase_success'));
      navigate('/profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRestore = async () => {
    if (isSubmitting || isFinalizing) return;
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;
    setIsSubmitting(true);
    try {
      const result = await restorePurchase();
      if (useAuthStore.getState().user?.id !== userId) return;
      if (!result.success) {
        window.alert(t('upgrade_error_restore_failed'));
        return;
      }
      syncMembershipAfterPayment(result.plan);
      window.alert(t('upgrade_restore_success'));
      navigate('/profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (document === 'terms') return <TermsPanel onClose={() => setDocument(null)} />;
  if (document === 'privacy') return <PrivacyPolicyPanel onClose={() => setDocument(null)} />;

  return (
    <div className="relative h-full w-full">
      <MembershipPurchaseModal
        isOpen
        onClose={() => navigate(-1)}
        onPurchase={handlePurchase}
        onRestore={canRestorePurchase() ? handleRestore : undefined}
        paymentBusy={isSubmitting || isFinalizing}
        nativePrices={usesIap ? { monthly: nativePrices.monthly, yearly: nativePrices.annual } : undefined}
        onRetryPrices={usesIap && priceFailed ? () => { setPriceFailed(false); setAttempt((n) => n + 1); } : undefined}
        onTerms={() => setDocument('terms')}
        onPrivacy={() => setDocument('privacy')}
        ctaLabel={isSubmitting || isFinalizing ? t('upgrade_processing') : t('membership_purchase_cta')}
        disableInitialAnimation={disableInitialAnimation}
        initialPlanId={initialPlanId}
      />
    </div>
  );
};
