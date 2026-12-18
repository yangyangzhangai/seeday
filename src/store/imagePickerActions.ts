// DOC-DEPS: LLM.md -> src/store/README.md -> src/features/chat/README.md
import { pickNativeImages, type ImagePickerLabels } from '../services/native/imagePicker';
import { captureAccountScope, isAccountScopeCurrent } from './storageScope';
import { useAuthStore } from './useAuthStore';

let picking = false;

export async function selectImages(labels: ImagePickerLabels, limit: number) {
  const account = () => useAuthStore.getState().user?.id ?? '';
  const origin = captureAccountScope(account());
  if (picking) return { files: [] };
  picking = true;
  try {
    const pending = pickNativeImages(labels, limit);
    if (!pending) return { web: true };
    const files = await pending;
    return { files: isAccountScopeCurrent(origin, account()) ? files : [] };
  } catch (error) {
    const denied = (error as { code?: string } | null)?.code === 'camera_denied';
    return { error: denied ? 'image_camera_denied' : 'image_pick_failed' };
  } finally {
    picking = false;
  }
}
