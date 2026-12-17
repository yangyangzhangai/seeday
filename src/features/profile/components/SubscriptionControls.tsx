// DOC-DEPS: src/features/profile/README.md -> docs/MEMBERSHIP_SPEC.md
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { canRestorePurchase, submitMembershipAction } from '../../../store/membershipActions';

export function SubscriptionControls({ manageOnly = false }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  if (!canRestorePurchase()) return null;
  const restore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await submitMembershipAction('restore');
      if (result) window.alert(t(result.success ? 'upgrade_restore_success' : 'upgrade_error_restore_failed'));
    } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 text-sm text-emerald-800 underline">
      {!manageOnly && <button className="min-h-11" disabled={busy} onClick={restore}>
        {t(busy ? 'upgrade_processing' : 'upgrade_restore_button')}
      </button>}
      <a className="flex min-h-11 items-center" href="https://apps.apple.com/account/subscriptions"
        target="_blank" rel="noopener noreferrer">{t('upgrade_manage')}</a>
    </div>
  );
}
