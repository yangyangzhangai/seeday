// DOC-DEPS: docs/PROJECT_MAP.md -> src/features/profile/README.md
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Listbox } from '@headlessui/react';
import { LANGUAGES, languageOptionClass, languagePanelClass } from '../../components/layout/languageMenuTheme';
import { Check, ChevronDown, Mail } from 'lucide-react';
import { APP_GREEN_GLASS_BUTTON_STYLE } from '../../lib/modalTheme';
import { cn } from '../../lib/utils';
import { PrivacyPolicyContent } from './components/PrivacyPolicyPanel';
import { TermsContent } from './components/TermsPanel';
import { publicTitles, type PublicPage } from './publicPageRoute';

const email = 'hello@seedayapp.com';
const pages = Object.keys(publicTitles) as PublicPage[];

function LanguageMenu({ page }: { page: PublicPage }) {
  const { t, i18n } = useTranslation();
  const active = LANGUAGES.find(({ code }) => code === i18n.language) ?? LANGUAGES[0];
  return (
    <Listbox as="div" className="relative" value={active.code}
      onChange={code => { location.hash = `/${page}?lang=${code}`; }}>
      <Listbox.Button aria-label={`${t('language_switch')} · ${active.label}`}
        className="group flex min-h-11 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#426D56]">
        <span style={APP_GREEN_GLASS_BUTTON_STYLE} lang={active.code}
          className="app-body inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-medium">
          {active.label}
          <ChevronDown aria-hidden size={16} className="transition-transform group-aria-expanded:rotate-180" />
        </span>
      </Listbox.Button>
      <LanguageOptions activeCode={active.code} />
    </Listbox>
  );
}

function LanguageOptions({ activeCode }: { activeCode: string }) {
  return (
    <Listbox.Options className={cn(languagePanelClass, 'w-max whitespace-nowrap rounded-2xl p-1.5 outline-none')}>
      {LANGUAGES.map(({ code, label }) => (
        <Listbox.Option key={code} value={code} lang={code}
          style={code === activeCode ? APP_GREEN_GLASS_BUTTON_STYLE : undefined}
          className={({ active: focused, selected }) => cn(
            languageOptionClass(selected),
            'min-h-11 cursor-pointer justify-between space-x-4 rounded-[10px]',
            focused && !selected && 'bg-white ring-1 ring-inset ring-[#8FAF92]/50',
          )}>
          <span>{label}</span>
          <Check aria-hidden size={16} strokeWidth={2.25} className={code === activeCode ? '' : 'invisible'} />
        </Listbox.Option>
      ))}
    </Listbox.Options>
  );
}

function SupportContent() {
  const { t } = useTranslation();
  return (
    <>
      <p className="app-body text-slate-600">{t('help_intro')}</p>
      <p className="app-body my-5 rounded-2xl border border-slate-200/60 bg-white px-5 py-4 text-slate-600">
        {t('help_contact_desc')}{' '}
        <a href={`mailto:${email}`} className="inline-flex items-center gap-2">
          <Mail size={17} aria-hidden />{email}
        </a>
      </p>
      {[1, 3, 4, 9, 11].map(id => (
        <details key={id} className="group border-b border-slate-200 last:border-b-0">
          <summary className="app-item-title flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3.5 leading-6 text-slate-800">
            {t(`help_q${id}`)}<ChevronDown aria-hidden size={18} className="shrink-0 group-open:rotate-180" />
          </summary>
          <p className="app-body pb-4 text-slate-600">{t(`help_a${id}`)}</p>
        </details>
      ))}
    </>
  );
}

function PageLinks({ page }: { page: PublicPage }) {
  const { t, i18n } = useTranslation();
  return (
    <nav className="app-body flex flex-wrap gap-x-6 border-t border-slate-200 py-4">
      {pages.map(name => (
        <a key={name} href={`#/${name}?lang=${i18n.language}`}
          aria-current={page === name ? 'page' : undefined}
          className="inline-flex min-h-11 items-center text-[#426D56] underline-offset-4 hover:underline aria-[current=page]:font-semibold">
          {t(publicTitles[name])}
        </a>
      ))}
    </nav>
  );
}

const contents = { privacy: PrivacyPolicyContent, terms: TermsContent, support: SupportContent };

export function PublicInfoPage({ page }: { page: PublicPage }) {
  const { t } = useTranslation();
  const title = t(publicTitles[page]);
  const brand = t('app_name');
  const Content = contents[page];
  useEffect(() => { document.title = `${title} · ${brand}`; }, [title, brand]);
  return (
    <main className="h-full select-text overflow-y-auto bg-[#F7F9F8] px-5 text-slate-800 [-webkit-touch-callout:default]">
      <div className="mx-auto max-w-[720px]">
        <header className="flex items-center justify-between border-b border-slate-200 py-3 sm:py-5">
          <span className="app-page-title text-[#4a5d4c]">{brand}</span>
          <LanguageMenu page={page} />
        </header>
        <article className={cn(
          'break-words pt-7 sm:pt-10 [&_a]:text-[#426D56] [&_a]:underline [&_a]:underline-offset-4',
          page === 'support' ? '[--app-type-page-title-weight:700] [&_.app-body]:leading-6' : `pb-7 sm:pb-10
          sm:[--app-type-page-title-size:1.75rem] [--app-type-section-title-size:1.125rem] sm:[--app-type-section-title-size:1.25rem]
          [--app-type-section-title-line-height:1.4] [--app-type-body-size:1rem] [--app-type-caption-size:0.875rem] [--app-type-caption-weight:400]
          [&_.app-caption]:mb-5 [&_.app-caption]:text-slate-500
          [&_.app-body]:leading-7 [&_.app-body]:text-slate-600 [&_.app-section-title]:text-slate-800
          [&_h3]:mb-2 [&_h3]:pt-1 sm:[&_h3]:pt-2`,
        )}>
          <h1 className="app-page-title mb-2">{title}</h1>
          <Content />
        </article>
        <PageLinks page={page} />
      </div>
    </main>
  );
}
