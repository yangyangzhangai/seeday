// DOC-DEPS: src/store/README.md -> docs/SEEDAY_B_CODE_AUDIT.md
import type { User } from '@supabase/supabase-js';
import { supabase } from '../api/supabase';
import { getSupabaseSession } from '../lib/supabase-utils';
import { logDiagnostic } from '../lib/diagnostics';
import { sanitizeAuthMetadataForJwt } from '../lib/authMetadataSanitizer';
import { captureAccountSession } from './accountSession';

type MetaPatch = Record<string, unknown>;
type Result = { user: User | null; error: unknown };
let metadataWriteChain = Promise.resolve();

async function savePatch(patch: MetaPatch, current: ReturnType<typeof captureAccountSession>): Promise<Result> {
  const session = await getSupabaseSession();
  if (!session || !current(session.user.id)) throw new Error('account_changed');
  const { metadata } = sanitizeAuthMetadataForJwt({ ...session.user.user_metadata, ...patch });
  const { data, error } = await supabase.auth.updateUser({ data: metadata });
  if (error) throw error;
  if (!current(data.user?.id)) throw new Error('account_changed');
  return { user: data.user, error: null };
}

// Capture the initiating account before waiting behind other writes. Supabase refreshes
// the session on a successful update. Never replay an old account's cached metadata.
export function patchUserMetadata(patch: MetaPatch, owner: string): Promise<Result> {
  const current = captureAccountSession(owner);
  const task = metadataWriteChain.then(() => savePatch(patch, current)).catch((error: unknown) => {
    logDiagnostic('warn', 'auth.metadata.patch.failed', { patchKeys: Object.keys(patch) });
    return { user: null, error };
  });
  metadataWriteChain = task.then(() => undefined);
  return task;
}
