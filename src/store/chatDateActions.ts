// DOC-DEPS: src/store/README.md -> src/features/chat/README.md
import { normalizeAttachedMoodTimeline } from '../lib/attachedMoodTimeline';
import type { StoreApi } from 'zustand';
import { getSupabaseSession } from '../lib/supabase-utils';
import { supabase } from '../api/supabase';
import { autoDetectMood } from '../lib/mood';
import { resolveLangForText } from './chatClassificationHelpers';
import { mapDbRowToMessage } from './chatHelpers';
import { pruneDateCache } from './chatPersistenceHelpers';
import { queueBackfillLegacyActivityTypes } from './chatStoreLegacy';
import { filterLegacyChatRows } from './chatStoreRuntime';
import { mergeCloudMessagesWithLocal } from './chatSyncHelpers';
import { captureStorageGuard } from './storageScope';
import type { ChatState, Message } from './useChatStore.types';
import { useMoodStore } from './useMoodStore';

function hydrateMissingMoods(messages: Message[]) {
  const moods = useMoodStore.getState();
  for (const msg of messages) {
    if (msg.mode !== 'record' || msg.isMood || msg.duration == null || moods.getMood(msg.id)) continue;
    moods.setMood(msg.id, autoDetectMood(msg.content, msg.duration, resolveLangForText(msg.content)), 'auto');
  }
}

async function readDay(date: string, current: ReturnType<typeof captureStorageGuard>) {
  const session = await getSupabaseSession();
  if (!session || !current(session.user.id)) return;
  const { data, error } = await supabase.from('messages').select('*')
    .eq('user_id', session.user.id)
    .gte('timestamp', new Date(date + 'T00:00:00').getTime())
    .lte('timestamp', new Date(date + 'T23:59:59.999').getTime())
    .order('timestamp', { ascending: true });
  if (error || !current()) return;
  queueBackfillLegacyActivityTypes(data || [], session.user.id);
  return filterLegacyChatRows(data || []).map(mapDbRowToMessage);
}

export async function loadChatDate(
  date: string, get: () => ChatState, set: StoreApi<ChatState>['setState'], silent: boolean,
): Promise<void> {
  const current = captureStorageGuard();
  const cached = normalizeAttachedMoodTimeline(get().dateCache[date] ?? []);
  if (!silent) {
    set({ messages: cached, activeViewDateStr: date });
    if (cached.length) {
      void get()._refreshDateSilently(date);
      return;
    }
  }
  const cloud = await readDay(date, current);
  if (!cloud || !current()) return;
  const local = get().dateCache[date] ?? [];
  const { mergedMessages, changed } = mergeCloudMessagesWithLocal(cloud, local);
  if (silent && !changed) return;
  const attached = normalizeAttachedMoodTimeline(mergedMessages);
  hydrateMissingMoods(attached);
  set(state => ({
    messages: state.activeViewDateStr === date ? attached : state.messages,
    dateCache: pruneDateCache({ ...state.dateCache, [date]: attached }),
  }));
}
