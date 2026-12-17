import { describe, expect, it } from 'vitest';
import {
  extractChatImageStoragePathFromUrl, imageReference, ownedImagePath,
  resolveChatImageStoragePath,
  resolveLegacyChatImageStoragePath,
} from './chatImageStorage';

describe('resolveChatImageStoragePath', () => {
  it('uses different storage objects for the first and second card images', () => {
    expect(resolveChatImageStoragePath('message-1', 'imageUrl', 'upload-a')).toBe('chat-images/message-1/imageUrl/upload-a.jpg');
    expect(resolveChatImageStoragePath('message-1', 'imageUrl2', 'upload-b')).toBe('chat-images/message-1/imageUrl2/upload-b.jpg');
  });

  it('keeps legacy path resolution for deleting older uploads', () => {
    expect(resolveLegacyChatImageStoragePath('message-1', 'imageUrl')).toBe('message-1.jpg');
    expect(resolveLegacyChatImageStoragePath('message-1', 'imageUrl2')).toBe('message-1-2.jpg');
  });

  it('extracts the storage object path from a public url', () => {
    expect(extractChatImageStoragePathFromUrl(
      'https://example.supabase.co/storage/v1/object/public/seeday-images/user-1/chat-images/message-1/imageUrl/upload-a.jpg?v=123',
    )).toBe('user-1/chat-images/message-1/imageUrl/upload-a.jpg');
  });
});

it('keeps private and legacy references bound to their owner', () => {
  const path = 'abc/chat-images/msg/imageUrl/item.jpg';
  for (const url of [imageReference(path), 'https://example.org/storage/v1/object/public/seeday-images/' + path]) {
    expect(ownedImagePath(url, 'abc')).toBe(path);
    expect(ownedImagePath(url, 'def')).toBeNull();
    expect(ownedImagePath(url)).toBeNull();
  }
  expect(ownedImagePath(imageReference('abc/%2e%2e%2fother/file'), 'abc')).toBeNull();
});
