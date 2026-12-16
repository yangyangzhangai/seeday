// DOC-DEPS: LLM.md -> src/features/chat/README.md -> src/store/README.md
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface ImagePickerLabels {
  camera: string;
  photos: string;
  files: string;
  cancel: string;
}

interface NativePicker {
  pick(options: ImagePickerLabels & { limit: number }): Promise<{ images: string[] }>;
}

const picker = registerPlugin<NativePicker>('SeedayImagePicker');

function toFile(encoded: string, index: number): File {
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  return new File([bytes], `image-${index}.jpg`, { type: 'image/jpeg' });
}

export function pickNativeImages(labels: ImagePickerLabels, limit: number): Promise<File[]> | null {
  if (Capacitor.getPlatform() !== 'ios') return null;
  return picker.pick({ ...labels, limit }).then(({ images }) => images.slice(0, limit).map(toFile));
}
