// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/features/profile/README.md
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { clearPendingCheckoutSession, finalizePendingCheckout, getPendingCheckoutSessionId, submitMembershipAction, refreshMembershipFromServer } from '../../store/membershipActions';
import { MembershipPurchaseModal } from '../../components/membership/MembershipPurchaseModal';

function resolvePaymentResultKey(code: string | undefined): string {
  if (code === 'purchase_pending') return 'upgrade_pending';
  if (code === 'iap_account_mismatch') return 'upgrade_wrong_account';
  if (!code) return 'upgrade_error_generic';
  if (code === 'iap_client_not_ready') return 'upgrade_error_iap_not_ready';
  if (code === 'subscription_failed') return 'upgrade_error_subscription_failed';
  if (code === 'activate_failed') return 'upgrade_error_activate_failed';
  if (code === 'restore_failed') return 'upgrade_error_restore_failed';
  if (code === 'stripe_not_ready') return 'upgrade_error_stripe_not_ready';
  if (code === 'stripe_not_supported') return 'upgrade_error_stripe_not_supported';
  return 'upgrade_error_generic';
}

export const UpgradePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const pageState = (location.state as {
    disableInitialAnimation?: boolean;
    initialPlanId?: 'monthly' | 'yearly';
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
          window.alert(t(resolvePaymentResultKey(result.code)));
          return;
        }

        await refreshMembershipFromServer();
        if (cancelled) return;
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

  const handlePurchase = async (planId: 'monthly' | 'yearly' | 'restore') => {
    if (isSubmitting || isFinalizing) return;
    setIsSubmitting(true);
    try {
      const result = await submitMembershipAction(planId);
      if (!result || result.code === 'purchase_cancelled') return;
      if (!result.success) {
        if (result.code === 'payment_redirect') return;
        window.alert(t(resolvePaymentResultKey(result.code)));
        return;
      }
      window.alert(t(planId === 'restore' ? 'upgrade_restore_success' : 'upgrade_purchase_success'));
      navigate('/profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative h-full w-full">
      <MembershipPurchaseModal
        isOpen
        onClose={() => navigate(-1)}
        onPurchase={handlePurchase}
        busy={isSubmitting || isFinalizing}
        onRestore={() => handlePurchase('restore')}
        ctaLabel={isSubmitting || isFinalizing ? t('upgrade_processing') : t('membership_purchase_cta')}
        disableInitialAnimation={disableInitialAnimation}
        initialPlanId={initialPlanId}
      />
    </div>
  );
};
