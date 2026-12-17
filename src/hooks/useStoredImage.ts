// DOC-DEPS: src/features/chat/README.md -> src/features/profile/README.md
import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { readStoredImage } from '../api/storedImage';
import { ownedImagePath } from '../lib/chatImageStorage';

export function useStoredImage(value: unknown, externalAvatar = false) {
  const userId = useAuthStore(state => state.user?.id);
  const ref = typeof value === 'string' ? value : '';
  const [image, setImage] = useState<{ ref: string; userId: string; url: string }>();
  useEffect(() => {
    if (!userId || !ownedImagePath(ref, userId)) return;
    let active = true;
    let url = '';
    void readStoredImage(ref, userId).then(blob => {
      if (!active || !blob) return;
      url = URL.createObjectURL(blob);
      setImage({ ref, userId, url });
    }).catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ref, userId]);
  if (ref.startsWith('data:image/')) return ref;
  if (externalAvatar && /^https:\/\//.test(ref) && !ref.includes('/seeday-images/')) return ref;
  return image && image.ref === ref && image.userId === userId ? image.url : undefined;
}
