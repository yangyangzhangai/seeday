// DOC-DEPS: src/features/profile/README.md
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'it', label: 'Italiano' },
] as const;

export const languagePanelClass =
  'absolute right-0 z-50 mt-1 rounded-lg border border-white/75 bg-[#F7F9F8] py-1 shadow-[0_10px_24px_rgba(148,163,184,0.16)] animate-in fade-in slide-in-from-top-2';

export function languageOptionClass(selected: boolean) {
  return `app-body flex w-full items-center space-x-2 border px-3 py-2 text-left transition-colors ${
    selected ? 'font-medium' : 'border-transparent text-[#355643] hover:bg-white/60'
  }`;
}
