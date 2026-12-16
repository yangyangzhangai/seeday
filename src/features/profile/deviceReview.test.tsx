// DOC-DEPS: LLM.md -> src/features/profile/README.md -> src/features/auth/README.md
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ProfilePage } from './ProfilePage';
import { AuthPage } from '../auth/AuthPage';
import { PasswordRecovery } from '../auth/PasswordRecovery';
import { AIConsentGate } from './components/AIConsentGate';
import { MEMBERSHIP_FEATURES } from './components/MembershipCard';
import zh from '../../i18n/locales/zh';
import en from '../../i18n/locales/en';
import itLocale from '../../i18n/locales/it';

const state = vi.hoisted(() => ({ user: { id: 'a' } as { id: string } | null, isPlus: false,
  loading: false, accountState: { aiConsentStatus: 'declined' }, consentLoadedFor: 'a' }));
vi.mock('../../store/useAuthStore', () => ({
  useAuthStore: (select?: (s: typeof state) => unknown) => select ? select(state) : state,
}));
vi.mock('../../store/paymentActions', () => ({ getPaymentSource: () => 'iap' }));
vi.mock('../../store/passwordRecoveryActions', () => ({}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('./components/AIModeSection', () => ({ AIModeSection: () => null }));
vi.mock('./components/UserInfoCard', () => ({ UserInfoCard: () => null }));
vi.mock('./components/DailyGoalToggle', () => ({ DailyGoalToggle: () => null }));
vi.mock('./components/RoutineSettingsPanel', () => ({ RoutineSettingsPanel: () => null }));
vi.mock('./components/UserProfileSection', () => ({ UserProfileSection: () => null }));
vi.mock('./components/SettingsList', () => ({ SettingsList: () => null }));
vi.mock('../../components/layout/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('../../components/layout/Header', () => ({ Header: () => null }));

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null });
  state.user = { id: 'a' };
  state.isPlus = false;
});
afterEach(() => { vi.unstubAllGlobals(); });

it('renders all benefits without upgrade controls for Pro members', () => {
  state.isPlus = true;
  const html = renderToStaticMarkup(<ProfilePage />);
  expect(html).toContain('membership_active_label');
  for (const { labelKey } of MEMBERSHIP_FEATURES) expect(html).toContain(labelKey);
  expect(html).not.toContain('profile_upgrade');
  expect(html).not.toContain('lucide-lock');
});

it('keeps the free tier, locked items and upgrade route for nonmembers', () => {
  const html = renderToStaticMarkup(<ProfilePage />);
  expect(html).toContain('FREE');
  expect(html).toContain('profile_upgrade');
  expect(html).toContain('lucide-lock');
  expect(html).not.toContain('membership_active_label');
});

it('renders no automatic consent dialog after decline on repeat mounts', () => {
  for (let i = 0; i < 3; i++) expect(renderToStaticMarkup(<AIConsentGate />)).toBe('');
});

it('shows the reset entry and a separate email-only first step', () => {
  state.user = null;
  expect(renderToStaticMarkup(<AuthPage />)).toContain('auth_forgot_password');
  const html = renderToStaticMarkup(<PasswordRecovery initialEmail="test@example.com" onBack={vi.fn()} />);
  expect(html).toContain('test@example.com');
  expect(html).toContain('auth_recovery_send');
  expect(html).not.toContain('type="password"');
});

it('provides every new interface string in all three languages', () => {
  for (const key of Object.keys(en) as Array<keyof typeof en>) {
    if (!/^(auth_recovery_|auth_forgot_password|image_(take|choose|camera|pick)|membership_active_label)/.test(key)) continue;
    for (const locale of [en, zh, itLocale]) expect(locale[key]?.trim()).toBeTruthy();
  }
});
