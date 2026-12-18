// DOC-DEPS: src/features/profile/README.md
import { useTranslation } from 'react-i18next';

export function InfoSection({ title, body }: { title: string; body: string }) {
  const { t } = useTranslation();
  return (
    <div>
      <h3 className="app-section-title mb-1.5 text-slate-700">{t(title)}</h3>
      <div className="space-y-1">
        {t(body)
          .split('\n')
          .map((line, i) =>
            line.trim() === '' ? (
              <div key={i} className="h-1" />
            ) : (
              <p key={i} className="app-body leading-relaxed text-slate-500">
                {line}
              </p>
            )
          )}
      </div>
    </div>
  );
}
