import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Crown, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getPaymentSource } from '../../../store/paymentActions';
import { useAuthStore } from '../../../store/useAuthStore';
import { isEligibleForMembershipTrial } from '../membershipTrialEligibility';

const MEMBERSHIP_PURPLE = '#a855f7';
const MEMBERSHIP_PURPLE_DEEP = '#9333ea';
const MEMBERSHIP_PINK = '#ec4899';
const MEMBERSHIP_TEXT = '#7e22ce';
const MEMBERSHIP_ICON = '#a855f7';

export const MEMBERSHIP_FEATURES = [
  { labelKey: 'membership_feat_basic_analysis', free: true },
  { labelKey: 'membership_feat_ai_chat', free: true },
  { labelKey: 'membership_feat_daily_plant', free: true },
  { labelKey: 'membership_feat_daily_report', free: false },
  { labelKey: 'membership_feat_weekly_report', free: false },
  { labelKey: 'membership_feat_monthly_report', free: false },
  { labelKey: 'membership_feat_mood_ai', free: false },
  { labelKey: 'membership_feat_star_bottle_ai', free: false },
  { labelKey: 'membership_feat_ai_memory', free: false },
  { labelKey: 'membership_feat_yearly_report', free: false },
];

interface Props {
  isPlus: boolean;
}

export const MembershipCard: React.FC<Props> = ({ isPlus }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const showTrialCta = getPaymentSource() !== 'iap' && isEligibleForMembershipTrial(user, isPlus);

  return (
    <div
      className="relative overflow-hidden rounded-2xl px-4 py-4"
      style={{
        background:
          'linear-gradient(132deg, #fcf9ff 0%, #f6f0ff 24%, #f8f2ff 52%, #fef8fc 100%)',
        backdropFilter: 'blur(22px) saturate(145%)',
        WebkitBackdropFilter: 'blur(20px) saturate(140%)',
        border: '1px solid rgba(168,85,247,0.22)',
        boxShadow: '0 10px 28px rgba(168,85,247,0.16)',
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(118deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.38) 34%, rgba(255,255,255,0.16) 62%, rgba(255,255,255,0.34) 100%), linear-gradient(180deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.08) 44%, rgba(168,85,247,0.08) 100%), linear-gradient(90deg, rgba(168,85,247,0.04) 0%, rgba(236,72,153,0.05) 100%)',
        }}
      />

      <div className="relative z-[1] flex flex-col items-center">
        <div className="mb-3 flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full overflow-hidden"
            style={{
              background: `linear-gradient(145deg, ${MEMBERSHIP_PURPLE_DEEP} 0%, ${MEMBERSHIP_PURPLE} 58%, ${MEMBERSHIP_PINK} 100%)`,
              border: 'none',
              boxShadow: '0 0 14px rgba(168,85,247,0.40)',
            }}
          >
            <Crown size={16} strokeWidth={1.5} color="#f6f9ff" />
          </div>
          <span className="app-item-title text-black">{t('profile_membership')}</span>
          <span
            className="app-badge rounded-full px-2 py-[2px] font-bold"
            style={{
              background: isPlus
                ? `linear-gradient(135deg, ${MEMBERSHIP_PURPLE_DEEP} 0%, ${MEMBERSHIP_PURPLE} 56%, ${MEMBERSHIP_PINK} 100%)`
                : 'rgba(255,255,255,0.66)',
              color: isPlus ? '#f4f8ff' : '#6b7280',
              border: 'none',
              boxShadow: isPlus ? '0 5px 12px rgba(168,85,247,0.3), inset 0 1px 1px rgba(240,246,255,0.78)' : 'none',
            }}
          >
            {isPlus ? 'PRO' : 'FREE'}
          </span>
        </div>
        <div className="mb-4 grid w-full grid-cols-2 gap-x-4 gap-y-1.5">
          {MEMBERSHIP_FEATURES.map(({ labelKey, free }) => {
            const unlocked = free || isPlus;
            return (
              <div
                key={labelKey}
                className="flex items-center justify-between gap-1.5 rounded-full px-2.5 py-1"
                style={{
                  background: unlocked ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.38)',
                  border: unlocked ? '1px solid rgba(168,85,247,0.20)' : '1px solid rgba(255,255,255,0.58)',
                }}
              >
                <span
                  className="app-caption leading-tight"
                  style={{ color: unlocked ? MEMBERSHIP_TEXT : '#545f78' }}
                >
                  {t(labelKey)}
                </span>
                {unlocked ? (
                  <Check
                    size={12}
                    strokeWidth={1.5}
                    style={{
                      color: MEMBERSHIP_ICON,
                      flexShrink: 0,
                      filter: 'drop-shadow(0 0 3px rgba(168,85,247,0.85)) drop-shadow(0 0 6px rgba(168,85,247,0.45))',
                    }}
                  />
                ) : (
                  <Lock
                    size={12}
                    strokeWidth={1.7}
                    aria-hidden
                    style={{ color: '#8b93a8', flexShrink: 0 }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {!isPlus ? (
          <button
            onClick={() => navigate('/upgrade')}
            className="app-body relative min-h-[44px] w-full overflow-hidden rounded-[50px] py-[11px] font-extrabold transition-all active:scale-[0.97]"
            style={{
              background: 'linear-gradient(130deg, rgba(147,51,234,0.56) 0%, rgba(168,85,247,0.5) 58%, rgba(236,72,153,0.48) 100%)',
              boxShadow: '0 4px 12px rgba(168,85,247,0.14)',
              color: 'rgba(248,250,255,0.94)',
              border: '0.5px solid rgba(255,255,255,0.84)',
            }}
          >
            {t(showTrialCta ? 'profile_upgrade_trial' : 'profile_upgrade')}
          </button>
        ) : (
          <div className="flex w-full items-center justify-center gap-1.5">
            <div
              className="h-px flex-1"
              style={{
                background: 'linear-gradient(90deg, rgba(168,85,247,0.08) 0%, rgba(168,85,247,0.85) 100%)',
                boxShadow: '0 0 7px rgba(168,85,247,0.55)',
              }}
            />
            <span className="app-badge font-semibold" style={{ color: MEMBERSHIP_TEXT }}>{t('membership_active_label')}</span>
            <div
              className="h-px flex-1"
              style={{
                background: 'linear-gradient(90deg, rgba(168,85,247,0.85) 0%, rgba(168,85,247,0.08) 100%)',
                boxShadow: '0 0 7px rgba(168,85,247,0.55)',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
