// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/features/profile/README.md
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { submitMembershipAction } from '../../store/membershipActions';
import { resolvePaymentResultKey, useMembershipSync } from './membershipSync';
import { MembershipPurchaseModal } from '../../components/membership/MembershipPurchaseModal';

export const UpgradePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isFinalizing = useMembershipSync();
  const pageState = (location.state as {
    disableInitialAnimation?: boolean;
    initialPlanId?: 'monthly' | 'yearly';
  } | null) ?? null;
  const disableInitialAnimation = Boolean(pageState?.disableInitialAnimation);
  const initialPlanId = pageState?.initialPlanId;

  const handlePurchase = async (planId: 'monthly' | 'yearly' | 'restore') => {
    if (isSubmitting || isFinalizing) return;
    setIsSubmitting(true);
    try {
      const result = await submitMembershipAction(planId);
      if (!result || result.code === 'purchase_cancelled' || result.code === 'user_cancelled') return;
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
