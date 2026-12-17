// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/features/profile/README.md
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { APP_GREEN_GLASS_TEXT } from '../../lib/modalTheme';

const saved = 'seeday:saved';

export function showSaveSuccess() {
  window.dispatchEvent(new Event(saved));
}

export function SaveNotice() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let timeout: number | undefined;
    const show = () => {
      window.clearTimeout(timeout);
      setVisible(true);
      timeout = window.setTimeout(() => setVisible(false), 2000);
    };
    window.addEventListener(saved, show);
    return () => {
      window.removeEventListener(saved, show);
      window.clearTimeout(timeout);
    };
  }, []);
  return (
    <div role="status" aria-atomic="true" className="pointer-events-none fixed inset-x-0 z-[99999] flex justify-center"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 56px)' }}>
      {visible && <span className="app-body rounded-full border border-white/80 bg-white/95 px-4 py-1.5 font-medium shadow-sm"
        style={{ color: APP_GREEN_GLASS_TEXT }}>{t('save_success')}</span>}
    </div>
  );
}
