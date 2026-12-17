// DOC-DEPS: src/api/README.md -> docs/SUPABASE_PERSISTENCE_INVENTORY.md
import { supabase } from './supabase';
import { getSupabaseSession } from '../lib/supabase-utils';
import { ownedImagePath } from '../lib/chatImageStorage';

export async function readStoredImage(reference: string, userId: string) {
  const path = ownedImagePath(reference, userId);
  if (!path || (await getSupabaseSession())?.user.id !== userId) return null;
  const { data, error } = await supabase.storage.from('seeday-images').download(path);
  return !error && data?.type.startsWith('image/') ? data : null;
}
