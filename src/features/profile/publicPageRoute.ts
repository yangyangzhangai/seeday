// DOC-DEPS: docs/PROJECT_MAP.md -> src/features/profile/README.md
export const publicTitles = {
  privacy: 'privacy_sheet_title',
  terms: 'terms_sheet_title',
  support: 'help_sheet_title',
} as const;

export type PublicPage = keyof typeof publicTitles;

export function publicPageFromHash(hash: string): PublicPage | null {
  const name = /^#\/([a-z]+)\/?(?:\?|$)/.exec(hash)?.[1];
  return name && Object.hasOwn(publicTitles, name) ? name as PublicPage : null;
}
