// DOC-DEPS: docs/PROJECT_MAP.md -> src/features/profile/README.md
import { createRoot } from 'react-dom/client';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { resources } from '../../i18n/resources';
import '../../index.css';
import { PublicInfoPage } from './PublicInfoPage';
import { publicPageFromHash } from './publicPageRoute';

const root = createRoot(document.getElementById('root')!);
const translations = createInstance();
const defaultLanguage = navigator.language.split('-')[0].toLowerCase();

function renderPage() {
  const page = publicPageFromHash(location.hash);
  if (!page) return;
  const language = new URLSearchParams(location.hash.split('?')[1]).get('lang') || defaultLanguage;
  const lng = Object.hasOwn(resources, language) ? language : 'en';
  void translations.changeLanguage(lng);
  document.documentElement.lang = lng;
  root.render(
    <I18nextProvider i18n={translations}>
      <PublicInfoPage page={page} key={page} />
    </I18nextProvider>,
  );
}

// Separate language instance so reading a document never changes the app's saved locale.
document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1');
void translations.init({ resources, lng: 'en', fallbackLng: 'en', interpolation: { escapeValue: false } })
  .then(() => {
    window.addEventListener('hashchange', renderPage);
    renderPage();
  });
