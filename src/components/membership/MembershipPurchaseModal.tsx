import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Crown,
  Check,
  Rocket,
  Zap,
  Sparkles,
  Brain,
  Scan,
  BookOpen,
  ListChecks,
  Wand2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listPlans, canRestorePurchase } from '../../store/membershipActions';
import { TermsPanel } from '../../features/profile/components/TermsPanel';
import { PrivacyPolicyPanel } from '../../features/profile/components/PrivacyPolicyPanel';

type PlanId = 'monthly' | 'yearly';

const PLANS = [
  {
    id: 'monthly',
    nameKey: 'membership_purchase_plan_monthly_name',
    periodKey: 'membership_purchase_plan_period_month',
  },
  {
    id: 'yearly',
    nameKey: 'membership_purchase_plan_yearly_name',
    periodKey: 'membership_purchase_plan_period_year',
  },
] as const;

const PRO_FEATURES = [
  {
    icon: <BookOpen size={18} />,
    labelKey: 'membership_purchase_feat_daily_title',
    descKey: 'membership_purchase_feat_daily_desc',
  },
  {
    icon: <Wand2 size={18} />,
    labelKey: 'membership_purchase_feat_weekly_title',
    descKey: 'membership_purchase_feat_weekly_desc',
  },
  {
    icon: <ListChecks size={18} />,
    labelKey: 'membership_purchase_feat_monthly_title',
    descKey: 'membership_purchase_feat_monthly_desc',
  },
  {
    icon: <Scan size={18} />,
    labelKey: 'membership_purchase_feat_mood_ai_title',
    descKey: 'membership_purchase_feat_mood_ai_desc',
  },
  {
    icon: <Sparkles size={18} />,
    labelKey: 'membership_purchase_feat_star_ai_title',
    descKey: 'membership_purchase_feat_star_ai_desc',
  },
  {
    icon: <Brain size={18} />,
    labelKey: 'membership_purchase_feat_memory_title',
    descKey: 'membership_purchase_feat_memory_desc',
  },
];

interface MembershipPurchaseModalProps {
  isOpen?: boolean;
  onClose: () => void;
  onPurchase?: (planId: 'monthly' | 'yearly') => void | Promise<void>;
  ctaLabel?: string;
  busy?: boolean;
  onRestore?: () => void;
  disableInitialAnimation?: boolean;
  initialPlanId?: PlanId;
}

export function MembershipPurchaseModal({
  isOpen = true,
  onClose,
  onPurchase,
  ctaLabel, busy, onRestore,
  disableInitialAnimation = false,
  initialPlanId,
}: MembershipPurchaseModalProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<'privacy' | 'terms' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [prices, setPrices] = useState<Partial<Record<PlanId, string>> | null>(null);
  const preferredPlanId = initialPlanId ?? 'monthly';
  useEffect(() => {
    if (!isOpen) return;
    let live = true;
    setPrices(null);
    void listPlans().then(plans => {
      const labels: Partial<Record<PlanId, string>> = {};
      for (const plan of plans) labels[plan.id === 'annual' ? 'yearly' : 'monthly'] = plan.priceLabel;
      if (live) setPrices(labels);
    }).catch(() => { if (live) setPrices({}); });
    return () => { live = false; };
  }, [isOpen, attempt]);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(preferredPlanId);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPlan(preferredPlanId);
  }, [isOpen, preferredPlanId]);

  const handlePurchase = () => {
    if (onPurchase) {
      void onPurchase(selectedPlan);
      return;
    }
    onClose();
    navigate('/upgrade', { state: { initialPlanId: selectedPlan } });
  };

  if (sheet === 'privacy') return <PrivacyPolicyPanel onClose={() => setSheet(null)} />;
  if (sheet === 'terms') return <TermsPanel onClose={() => setSheet(null)} />;
  return (
    <AnimatePresence initial={!disableInitialAnimation}>
      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          style={{ isolation: 'isolate' }}
        >
          <motion.div
            initial={disableInitialAnimation ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-md"
          />

          <motion.div
            initial={disableInitialAnimation ? false : { y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative w-full max-w-lg overflow-hidden rounded-t-[40px] border border-white/20 bg-white/90 shadow-2xl backdrop-blur-2xl sm:rounded-[32px] dark:bg-zinc-900/90"
            style={{
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute left-0 top-0 -z-10 h-40 w-full overflow-hidden">
              <div className="absolute -left-20 -top-20 h-60 w-60 rounded-full bg-purple-500/20 blur-[80px]" />
              <div className="absolute -right-20 -top-10 h-40 w-40 rounded-full bg-pink-500/20 blur-[60px]" />
              <div className="absolute left-1/2 top-20 h-40 w-80 -translate-x-1/2 rounded-full bg-green-500/10 blur-[100px]" />
            </div>

            <div className="relative px-6 pb-6 pt-10 text-center">
              <button
                onClick={onClose}
                className="absolute right-6 top-6 rounded-full bg-black/5 p-2 transition-colors hover:bg-black/10"
                aria-label={t('auth_close')}
              >
                <X size={20} className="text-zinc-500" />
              </button>

              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-tr from-purple-600 to-pink-500 shadow-lg shadow-purple-500/30"
              >
                <Crown size={32} className="fill-white/20 text-white" />
              </motion.div>

              <h2 className="mb-2 text-2xl font-black tracking-tighter text-zinc-900 dark:text-white">
                {t('membership_purchase_title')}
              </h2>
              <p className="text-sm font-medium text-zinc-500">{t('membership_purchase_subtitle')}</p>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-2">
              <div className="grid gap-3">
                {PLANS.map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  const price = prices?.[plan.id];
                  return (
                    <motion.button
                      key={plan.id}
                      disabled={!price || busy}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setSelectedPlan(plan.id)}
                      className={`group relative w-full overflow-hidden rounded-3xl border-2 p-4 text-left transition-all duration-300 ${
                        isSelected
                          ? 'border-purple-500 bg-purple-50/50 dark:bg-purple-900/20'
                          : 'border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-800/50'
                      }`}
                    >
                      {isSelected ? (
                        <motion.div
                          layoutId="selected-bg"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-purple-500/5 to-transparent"
                        />
                      ) : null}

                      <div className="relative z-10 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
                              isSelected ? 'border-purple-500 bg-purple-500' : 'border-zinc-200'
                            }`}
                          >
                            {isSelected ? <Check size={14} className="text-white" strokeWidth={3} /> : null}
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-base font-bold ${
                                  isSelected ? 'text-purple-700 dark:text-purple-300' : 'text-zinc-800 dark:text-zinc-200'
                                }`}
                              >
                                {t(plan.nameKey)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <strong>{price || (prices ? t('upgrade_price_unavailable') : '…')}</strong>
                          <p className="text-xs">/{t(plan.periodKey)}</p>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="space-y-5 py-4">
                <div className="flex items-center gap-2 px-1">
                  <Zap size={16} className="fill-purple-500 text-purple-500" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">
                    {t('membership_purchase_features_title')}
                  </h3>
                </div>

                <div className="grid gap-4">
                  {PRO_FEATURES.map((feature, idx) => (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + idx * 0.05 }}
                      key={feature.labelKey}
                      className="flex items-start gap-4"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-50 text-purple-600 dark:bg-zinc-800">
                        {feature.icon}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-100">{t(feature.labelKey)}</h4>
                        <p className="text-[11px] font-medium leading-relaxed text-zinc-400">{t(feature.descKey)}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-zinc-100 bg-white/50 p-6 pt-2 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/50">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={busy || !prices?.[selectedPlan]}
                onClick={handlePurchase}
                className="flex w-full items-center justify-center gap-3 rounded-3xl bg-zinc-900 py-4 text-base font-black text-white shadow-xl shadow-zinc-900/10 transition-transform dark:bg-white dark:text-zinc-900"
              >
                <Rocket size={20} />
                {ctaLabel ?? t('membership_purchase_cta')}
              </motion.button>

              {prices && !prices[selectedPlan] && (
                <button className="py-2 underline" onClick={() => setAttempt(x => x + 1)}>{t('retry')}</button>
              )}
              <p className="mt-2 text-center text-xs">{t('upgrade_renewal')}</p>
              <div className="flex flex-wrap justify-center gap-x-4 text-xs underline">
                {onRestore && canRestorePurchase() && (
                  <button className="min-h-11" disabled={busy} onClick={onRestore}>{t('upgrade_restore_button')}</button>
                )}
                <button className="min-h-11" onClick={() => setSheet('privacy')}>{t('profile_privacy')}</button>
                <button className="min-h-11" onClick={() => setSheet('terms')}>{t('upgrade_terms')}</button>
                {canRestorePurchase() && <a className="flex min-h-11 items-center" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
                  target="_blank" rel="noopener noreferrer">{t('upgrade_apple_eula')}</a>}
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
