// DOC-DEPS: docs/PROJECT_MAP.md -> src/features/profile/README.md
import { publicPageFromHash } from './features/profile/publicPageRoute';

// Public visitors must never start session restoration, sync or the native app shell.
const isPublic = Boolean(publicPageFromHash(location.hash));
window.addEventListener('hashchange', () => {
  if (isPublic !== Boolean(publicPageFromHash(location.hash))) location.reload();
});

if (isPublic) {
  void import('./features/profile/publicEntry');
} else {
  void import('./main');
}
