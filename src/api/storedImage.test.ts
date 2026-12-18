// DOC-DEPS: src/api/README.md -> src/features/chat/README.md
import { beforeEach, expect, it, vi } from 'vitest';
import { imageReference } from '../lib/chatImageStorage';
import { readStoredImage } from './storedImage';

const mocks = vi.hoisted(() => ({ download: vi.fn(), session: vi.fn() }));
vi.mock('./supabase', () => ({ supabase: { storage: { from: (bucket: string) => {
  if (bucket !== 'seeday-images') throw Error('wrong bucket');
  return { download: mocks.download };
} } } }));
vi.mock('../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));

const path = 'a/chat-images/msg/imageUrl2/new.jpg';
const legacy = 'https://example.supabase.co/storage/v1/object/public/seeday-images/' + path + '?v=1';
const photo = new Blob(['test'], { type: 'image/jpeg' });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ user: { id: 'a' } });
  mocks.download.mockResolvedValue({ data: photo, error: null });
});

it('downloads private and legacy images through the signed-in storage client', async () => {
  for (const input of [imageReference(path), legacy, imageReference('a/avatar.jpg')]) {
    expect(await readStoredImage(input, 'a')).toBe(photo);
    expect(mocks.download).toHaveBeenLastCalledWith(input.includes('avatar') ? 'a/avatar.jpg' : path);
  }
});

it('rejects foreign paths and mismatched sessions before starting a download', async () => {
  for (const invalid of ['b/x.jpg', 'a/../b/x.jpg', 'a/%252e%252e/b.jpg', 'a/%2f/b.jpg']) {
    expect(await readStoredImage(imageReference(invalid), 'a')).toBeNull();
  }
  expect(await readStoredImage(legacy, '')).toBeNull();
  mocks.session.mockResolvedValueOnce(null).mockResolvedValueOnce({ user: { id: 'b' } });
  expect(await readStoredImage(legacy, 'a')).toBeNull();
  expect(await readStoredImage(legacy, 'a')).toBeNull();
  expect(mocks.download).not.toHaveBeenCalled();
});

it('does not fall back to the legacy URL on denial or non-image content', async () => {
  mocks.download.mockResolvedValueOnce({ data: null, error: new Error('denied') });
  mocks.download.mockResolvedValueOnce({ data: new Blob(['not an image']), error: null });
  expect(await readStoredImage(legacy, 'a')).toBeNull();
  expect(await readStoredImage(legacy, 'a')).toBeNull();
});
