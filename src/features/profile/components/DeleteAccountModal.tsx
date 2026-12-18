// DOC-DEPS: LLM.md -> src/features/profile/README.md
import { SubscriptionControls } from './SubscriptionControls';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../../store/useAuthStore';
import { captureAccountScope } from '../../../store/storageScope';
import { APP_GLASS_BUTTON_BASE_STYLE, APP_MODAL_TITLE_CLASS } from '../../../lib/modalTheme';

interface Props {
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<Props> = ({ onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { deleteAccount } = useAuthStore();
  const [origin] = useState(() => {
    const userId = useAuthStore.getState().user?.id;
    return userId ? captureAccountScope(userId) : null;
  });
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!confirmed || !origin) return;
    setLoading(true);
    setError(null);
    try {
      const result = await deleteAccount(origin);
      if (result.error) throw result.error;
      if (useAuthStore.getState().user) onClose();
      else navigate('/onboarding', { replace: true });
    } catch {
      setError(t('delete_account_error'));
      setLoading(false);
    }
  };

  const DELETE_ITEMS = [
    t('delete_account_item1'),
    t('delete_account_item2'),
    t('delete_account_item3'),
    t('delete_account_item4'),
    t('delete_account_item5'),
  ];

  return (
    <div
      className="app-viewport-fixed z-50 flex items-end justify-center bg-black/40 px-0 pb-0 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="app-mobile-sheet-card app-modal-scroll w-full max-w-lg rounded-t-3xl bg-[#F7F9F8] px-5 pt-6 shadow-2xl"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)',
        }}
      >
        {/* Handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300" />

        {/* Title */}
        <div className="mb-4 flex items-center gap-2.5">
          <AlertTriangle size={20} strokeWidth={2} className="shrink-0 text-red-500" />
          <h2 className={APP_MODAL_TITLE_CLASS}>{t('delete_account_title')}</h2>
        </div>

        {/* Subscription reminder */}
        <div className="mb-4 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3">
          <p className="app-caption mb-1 font-semibold text-amber-700">{t('delete_account_subscription_title')}</p>
          <p className="app-caption leading-relaxed text-amber-600">{t('delete_account_subscription_body')}</p>
          <SubscriptionControls manageOnly />
        </div>

        {/* What gets deleted */}
        <p className="app-caption mb-2 font-medium text-slate-500">{t('delete_account_warning')}</p>
        <ul className="mb-4 space-y-1">
          {DELETE_ITEMS.map((item) => (
            <li key={item} className="app-caption flex items-center gap-2 text-slate-500">
              <span className="h-1 w-1 shrink-0 rounded-full bg-slate-400" />
              {item}
            </li>
          ))}
        </ul>

        {/* Confirm checkbox */}
        <label className="mb-4 flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={e => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-red-500"
          />
          <span className="app-caption leading-relaxed text-slate-600">{t('delete_account_confirm_label')}</span>
        </label>

        {/* Error */}
        {error && (
          <p className="app-caption mb-3 text-red-500">{error}</p>
        )}

        {/* Buttons */}
        <button
          onClick={handleDelete}
          disabled={!confirmed || !origin || loading}
          className="app-body mb-2.5 w-full rounded-[50px] py-3 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
          style={{
            ...APP_GLASS_BUTTON_BASE_STYLE,
            background: confirmed ? '#ef4444' : '#fca5a5',
          }}
        >
          {loading ? t('delete_account_loading') : t('delete_account_button')}
        </button>
        <button
          onClick={onClose}
          disabled={loading}
          className="app-body w-full rounded-[50px] border border-slate-200/60 bg-white/80 py-3 font-medium text-slate-600 transition hover:bg-white disabled:opacity-40"
          style={APP_GLASS_BUTTON_BASE_STYLE}
        >
          {t('delete_account_cancel')}
        </button>
      </div>
    </div>
  );
};
