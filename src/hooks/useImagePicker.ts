// DOC-DEPS: LLM.md -> src/features/chat/README.md -> src/features/profile/README.md
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { selectImages } from '../store/imagePickerActions';

export function useImagePicker(onPick: (files: File[]) => void, limit = 1) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const open = async () => {
    const result = await selectImages({
      camera: t('image_take_photo'), photos: t('image_choose_photo'),
      files: t('image_choose_file'), cancel: t('cancel'),
    }, limit);
    if (!active.current) return;
    if (result.web) input.current?.click();
    if (result.error) window.alert(t(result.error));
    if (result.files?.length) onPick(result.files);
  };
  return { input, open };
}
