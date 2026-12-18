// DOC-DEPS: LLM.md -> src/features/chat/README.md -> src/store/README.md
import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ pick: vi.fn(), platform: vi.fn(), user: 'first' }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: mocks.platform }, registerPlugin: () => ({ pick: mocks.pick }),
}));
vi.mock('./useAuthStore', () => ({ useAuthStore: { getState: () => ({ user: { id: mocks.user } }) } }));
import { selectImages } from './imagePickerActions';
const labels = { camera: 'Test', photos: 'Photos', files: 'Files', cancel: 'Cancel' };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.platform.mockReturnValue('ios');
  mocks.user = 'first';
});

it('returns a permission message without falling back to WebView on iOS', async () => {
  mocks.pick.mockRejectedValue({ code: 'camera_denied' });
  expect(await selectImages(labels, 1)).toEqual({ error: 'image_camera_denied' });
});

it('preserves cancellation and allows a subsequent picker request', async () => {
  mocks.pick.mockResolvedValueOnce({ images: [] }).mockRejectedValueOnce(new Error());
  expect(await selectImages(labels, 1)).toEqual({ files: [] });
  expect(await selectImages(labels, 1)).toEqual({ error: 'image_pick_failed' });
});

it('preserves photo order and bounds the number of crops', async () => {
  mocks.pick.mockResolvedValue({ images: [btoa('a'), btoa('b'), btoa('c')] });
  const { files } = await selectImages(labels, 2);
  expect(await Promise.all(files!.map(file => file.text()))).toEqual(['a', 'b']);
  expect(mocks.pick).toHaveBeenCalledWith({ ...labels, limit: 2 });
});

it('drops concurrent opens and discards images after an account switch', async () => {
  mocks.pick.mockResolvedValue({ images: [btoa('a')] });
  const first = selectImages(labels, 1);
  const second = selectImages(labels, 1);
  mocks.user = 'second';
  expect(await first).toEqual({ files: [] });
  expect(await second).toEqual({ files: [] });
  expect(mocks.pick).toHaveBeenCalledTimes(1);
});

it('keeps the browser file input on web', async () => {
  mocks.platform.mockReturnValue('web');
  expect(await selectImages(labels, 1)).toEqual({ web: true });
  expect(mocks.pick).not.toHaveBeenCalled();
});
