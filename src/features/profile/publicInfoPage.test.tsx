// DOC-DEPS: docs/PROJECT_MAP.md -> src/features/profile/README.md
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { resources } from '../../i18n/resources';
import { LANGUAGES } from '../../components/layout/languageMenuTheme';
import { PublicInfoPage } from './PublicInfoPage';
import { publicPageFromHash, publicTitles, type PublicPage } from './publicPageRoute';

vi.mock('../../api/supabase', () => { throw new Error('Public pages must not initialize Supabase'); });

it('only exposes explicit public paths and rejects private routes and OAuth fragments', () => {
  for (const hash of ['', '#/profile', '#/auth', '#/privacy/more', '#/constructor', '#access_token=abc']) {
    expect(publicPageFromHash(hash)).toBeNull();
  }
  expect(publicPageFromHash('#/privacy/?lang=it')).toBe('privacy');
});

describe.each(Object.keys(resources))('public documents in %s', language => {
  it.each(Object.keys(publicTitles) as PublicPage[])('renders %s without a session', async page => {
    const instance = createInstance();
    await instance.init({ resources, lng: language, fallbackLng: false, interpolation: { escapeValue: false } });
    expect(publicPageFromHash('#/' + page)).toBe(page);
    const html = renderToStaticMarkup(
      <I18nextProvider i18n={instance}><PublicInfoPage page={page} /></I18nextProvider>,
    );
    expect(html).toContain('mailto:hello@seedayapp.com');
    expect(html).not.toMatch(/(privacy|terms|help)_\w+|#\/auth/);
    expect(html).not.toContain('<form');
    expect(html).not.toContain('lucide-sprout');
    expect(html).not.toContain('<select');
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain('aria-expanded="false"');
    const active = LANGUAGES.find(item => item.code === language);
    expect(html).toContain(`aria-label="${instance.t('language_switch')} · ${active?.label}"`);
    for (const target of Object.keys(publicTitles)) {
      expect(html).toContain(`#/${target}?lang=${language}`);
    }
    if (page === 'support') expect(html.match(/<details/g)).toHaveLength(5);
    if (page === 'privacy') expect(html.match(/<h3/g)).toHaveLength(9);
    if (page === 'terms') expect(html.match(/<h3/g)).toHaveLength(12);
  });
});
