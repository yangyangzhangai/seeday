// DOC-DEPS: docs/MEMBERSHIP_SPEC.md -> src/features/profile/README.md
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { clearPendingCheckoutSession, finalizePendingCheckout, getPendingCheckoutSessionId } from '../../store/paymentActions';
import { refreshMembershipFromServer } from '../../store/membershipActions';
import { useAuthStore } from '../../store/useAuthStore';

export function resolvePaymentResultKey(code: string | undefined): string {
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

export function useMembershipSync() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const owner = useAuthStore(state => state.user?.id);
  const [isFinalizing, setIsFinalizing] = useState(false);
  useEffect(() => {
    const sessionId = getPendingCheckoutSessionId();
    if (!sessionId || !owner) { setIsFinalizing(false); return; }

    let cancelled = false;
    const run = async () => {
      setIsFinalizing(true);
      try {
        const result = await finalizePendingCheckout(sessionId);
        if (cancelled || useAuthStore.getState().user?.id !== owner) return;
        clearPendingCheckoutSession();
        if (!result.success) {
          window.alert(t(resolvePaymentResultKey(result.code)));
          return;
        }

        await refreshMembershipFromServer();
        if (cancelled) return;
        window.alert(t('upgrade_purchase_success'));
        navigate('/profile', { replace: true });
      } finally {
        if (!cancelled) setIsFinalizing(false);
      }
    };

    void run();
    return () => { cancelled = true; };
  }, [navigate, owner, t]);
  return isFinalizing;
}
