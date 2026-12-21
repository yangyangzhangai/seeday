import { writeMessage } from './messageWrites';
import { latestActivityFor, normalizeAttachedMoodTimeline, sameRecordDay, isActivity } from '../lib/attachedMoodTimeline';
import { captureStorageGuard } from './storageScope';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../api/supabase';
import { autoDetectMood } from '../lib/mood';
import { toDbMessage } from '../lib/dbMappers';
import { classifyRecordActivityType } from '../lib/activityType';
import { getSupabaseSession } from '../lib/supabase-utils';
import { useMoodStore } from './useMoodStore';
import type { Message, SendMessageOptions } from './useChatStore.types';
import { classifyLiveInput } from '../services/input/liveInputClassifier';
import { getLiveInputContext } from '../services/input/liveInputContext';
import type { RecordInputClassification } from '../services/input/types';
import { recordLiveInputClassification } from '../services/input/liveInputTelemetry';
import { emitLiveInputClassificationTelemetry } from '../services/input/liveInputTelemetryCloud';
import type { SupportedLang } from '../services/input/lexicon/getLexicon';
import i18n from '../i18n';
import { resolveAutoActivityDurationMinutes } from './chatDayBoundary';

type SendMessageFn = (
  content: string,
  customTimestamp?: number,
  options?: SendMessageOptions,
) => Promise<string | null>;

type SendMoodFn = (content: string, options?: { relatedActivityId?: string }) => Promise<string | null>;
type ReclassifyKind = 'activity' | 'mood';

interface MessagePatch {
  id: string;
  isMood: boolean;
  activityType: string;
  duration?: number;
  isActive?: boolean;
  detached?: boolean;
  moodDescriptions?: Message['moodDescriptions'];
}

interface ReclassifyResult {
  updatedMessages: Message[];
  patches: MessagePatch[];
  previousActivityId?: string;
  previousActivityMoodAttachmentToClear?: string;
}

export interface AutoRecognizedInputResult {
  classification: RecordInputClassification;
  messageId: string | null;
}

function inferAutoMoodLang(content: string): SupportedLang {
  if (/[\u3400-\u9fff]/.test(content)) {
    return 'zh';
  }
  const lowered = content.toLowerCase();
  if (
    /\b(sono|sto|stanco|stanca|felice|ansioso|ansiosa|sollevato|sollevata|sollievo|riunione|lezione|lavorando|studiando)\b/.test(lowered)
  ) {
    return 'it';
  }
  return 'en';
}

function resolveCurrentLang(): SupportedLang {
  const lang = i18n.language?.toLowerCase() ?? 'zh';
  if (lang.startsWith('en')) return 'en';
  if (lang.startsWith('it')) return 'it';
  return 'zh';
}

function resolveLangForText(content: string): SupportedLang {
  if (!content.trim()) return resolveCurrentLang();
  return inferAutoMoodLang(content);
}

function findLatestMessageIndex(messages: Message[]): number {
  let latestIndex = -1;
  let latestTimestamp = -Infinity;

  for (let i = 0; i < messages.length; i++) {
    const timestamp = messages[i].timestamp;
    if (timestamp >= latestTimestamp) {
      latestTimestamp = timestamp;
      latestIndex = i;
    }
  }

  return latestIndex;
}

function findPreviousActivityIndex(messages: Message[], fromIndex: number): number {
  for (let i = fromIndex - 1; i >= 0; i--) {
    const message = messages[i];
    if (isActivity(message) && sameRecordDay(message.timestamp, messages[fromIndex].timestamp)) {
      return i;
    }
  }
  return -1;
}

function toRoundedMinutes(from: number, to: number): number {
  return Math.max(0, Math.round((to - from) / (1000 * 60)));
}

function buildMoodToActivityReclassify(
  messages: Message[],
  targetIndex: number,
  moodNoteMetaMap: Record<string, { source: 'auto' | 'manual'; linkedMoodMessageId?: string } | undefined>,
): ReclassifyResult {
  const updatedMessages = [...messages];
  const target = updatedMessages[targetIndex];
  const patches: MessagePatch[] = [];

  updatedMessages[targetIndex] = {
    ...target,
    isMood: false,
    activityType: classifyRecordActivityType(target.content, resolveLangForText(target.content)).activityType,
    duration: undefined,
    isActive: true,
    detached: false,
  };
  patches.push({
    id: target.id,
    isMood: false,
    activityType: classifyRecordActivityType(target.content, resolveLangForText(target.content)).activityType,
    duration: undefined,
    isActive: true,
    detached: false,
  });

  const previousActivityIndex = findPreviousActivityIndex(updatedMessages, targetIndex);
  if (previousActivityIndex >= 0) {
    const previous = updatedMessages[previousActivityIndex];
    if (previous.duration === undefined) {
      const duration = toRoundedMinutes(previous.timestamp, target.timestamp);
      updatedMessages[previousActivityIndex] = { ...previous, duration, isActive: false };
      patches.push({
        id: previous.id,
        isMood: false,
        activityType: previous.activityType || classifyRecordActivityType(previous.content, resolveLangForText(previous.content)).activityType,
        duration,
        isActive: false,
      });
    }

    return {
      updatedMessages,
      patches,
      previousActivityId: previous.id,
      previousActivityMoodAttachmentToClear:
        moodNoteMetaMap[previous.id]?.source === 'auto' &&
        moodNoteMetaMap[previous.id]?.linkedMoodMessageId === target.id
          ? previous.id
          : undefined,
    };
  }

  return {
    updatedMessages,
    patches,
  };
}

function buildActivityToMoodReclassify(messages: Message[], targetIndex: number): ReclassifyResult {
  const updatedMessages = [...messages];
  const target = updatedMessages[targetIndex];
  const patches: MessagePatch[] = [];

  updatedMessages[targetIndex] = {
    ...target,
    isMood: true,
    activityType: 'mood',
    duration: undefined,
    isActive: false,
    detached: false,
  };
  patches.push({
    id: target.id,
    isMood: true,
    activityType: 'mood',
    duration: undefined,
    isActive: false,
    detached: false,
  });

  const previousActivityIndex = findPreviousActivityIndex(messages, targetIndex);
  if (previousActivityIndex >= 0) {
    const previous = updatedMessages[previousActivityIndex];
    const expectedDuration = toRoundedMinutes(previous.timestamp, target.timestamp);

    if (previous.duration !== undefined && Math.abs(previous.duration - expectedDuration) <= 1) {
      updatedMessages[previousActivityIndex] = {
        ...previous,
        duration: undefined,
        isActive: true,
      };
      patches.push({
        id: previous.id,
        isMood: false,
        activityType: previous.activityType || classifyRecordActivityType(previous.content, resolveLangForText(previous.content)).activityType,
        duration: undefined,
        isActive: true,
      });
    }

    return {
      updatedMessages,
      patches,
      previousActivityId: previous.id,
    };
  }

  return {
    updatedMessages,
    patches,
  };
}

export function buildRecentReclassifyResult(
  messages: Message[],
  messageId: string,
  nextKind: ReclassifyKind,
  moodNoteMetaMap: Record<string, { source: 'auto' | 'manual'; linkedMoodMessageId?: string } | undefined>,
): ReclassifyResult | null {
  if (messages.length === 0) {
    return null;
  }

  messages = [...messages].sort((a, b) => a.timestamp - b.timestamp);
  const targetIndex = messages.findIndex((message) => message.id === messageId);
  if (targetIndex < 0) {
    return null;
  }

  const target = messages[targetIndex];

  const latestIndex = findLatestMessageIndex(messages);
  if (targetIndex !== latestIndex) {
    return null;
  }

  const isAlreadyKind = (nextKind === 'mood' && target.isMood) || (nextKind === 'activity' && !target.isMood);
  if (isAlreadyKind) {
    return null;
  }

  if (nextKind === 'mood' && findPreviousActivityIndex(messages, targetIndex) < 0) return null;
  const result = nextKind === 'activity'
    ? buildMoodToActivityReclassify(messages, targetIndex, moodNoteMetaMap)
    : buildActivityToMoodReclassify(messages, targetIndex);
  return attachReclassifiedNotes(result, messages, target, nextKind);
}

function attachReclassifiedNotes(result: ReclassifyResult, before: Message[], target: Message, kind: ReclassifyKind): ReclassifyResult {
  const originalParent = before.find(message => message.moodDescriptions?.some(note => note.id === target.id));
  if (kind === 'activity' && originalParent) {
    result.previousActivityMoodAttachmentToClear = originalParent.id;
  }
  const updatedMessages = normalizeAttachedMoodTimeline(result.updatedMessages);
  const patches = new Map(result.patches.map(patch => [patch.id, patch]));
  for (const message of updatedMessages) {
    const original = before.find(item => item.id === message.id);
    if (JSON.stringify(original?.moodDescriptions) === JSON.stringify(message.moodDescriptions)) continue;
    const patch = patches.get(message.id) ?? {
      id: message.id, isMood: !!message.isMood, activityType: message.activityType ?? 'life',
      duration: message.duration, isActive: message.isActive, detached: message.detached,
    };
    patches.set(message.id, { ...patch, moodDescriptions: message.moodDescriptions ?? null });
  }
  return { ...result, updatedMessages, patches: [...patches.values()] };
}

export async function persistReclassifiedMessages(userId: string, patches: MessagePatch[]): Promise<void> {
  const current = captureStorageGuard();
  for (const patch of patches) {
    if (!current(userId)) return;
    await writeMessage(userId, patch.id, async () => {
      if (!current(userId)) return;
      const { error } = await supabase
        .from('messages')
        .update({
          is_mood: patch.isMood,
          activity_type: patch.activityType,
          duration: patch.duration ?? null,
          is_active: patch.isActive ?? false,
          detached: patch.detached ?? false,
          ...(patch.moodDescriptions !== undefined ? { mood_descriptions: patch.moodDescriptions } : {}),
        })
        .eq('id', patch.id)
        .eq('user_id', userId);
      if (error) throw new Error(error.message);
    });
  }
}

export function applyReclassifyMoodSideEffects(
  targetMessageId: string,
  nextKind: ReclassifyKind,
  targetContent: string,
  previousActivityId?: string,
  previousActivityMoodAttachmentToClear?: string,
): void {
  const moodStore = useMoodStore.getState();

  if (nextKind === 'mood') {
    if (previousActivityId) {
      moodStore.setMoodNote(previousActivityId, targetContent, {
        source: 'auto',
        linkedMoodMessageId: targetMessageId,
      });
      void triggerMoodDetection(previousActivityId, targetContent, {
        source: 'auto',
        linkedMoodMessageId: targetMessageId,
      });
    }

    useMoodStore.setState((state) => ({
      activityMood: { ...state.activityMood, [targetMessageId]: undefined },
      activityMoodMeta: { ...state.activityMoodMeta, [targetMessageId]: undefined },
      customMoodLabel: { ...state.customMoodLabel, [targetMessageId]: undefined },
      customMoodApplied: { ...state.customMoodApplied, [targetMessageId]: false },
      moodNote: { ...state.moodNote, [targetMessageId]: undefined },
      moodNoteMeta: { ...state.moodNoteMeta, [targetMessageId]: undefined },
    }));
    return;
  }

  if (previousActivityMoodAttachmentToClear) {
    moodStore.clearAutoMoodAttachmentsByMessage(previousActivityMoodAttachmentToClear, targetMessageId);
  }
}

export function classifyAutoRecognizedInput(content: string, messages: Message[]): RecordInputClassification | null {
  const trimmed = content.trim();
  if (!trimmed) {
    return null;
  }

  const now = Date.now();
  const timeline = normalizeAttachedMoodTimeline(messages);
  const context = getLiveInputContext(timeline, now);
  if (context.recentActivity && !sameRecordDay(context.recentActivity.timestamp, now)) context.recentActivity = undefined;
  const classification = classifyLiveInput(trimmed, context);
  if (classification.kind !== 'mood') return { ...classification, internalKind: 'new_activity' };
  const parent = latestActivityFor(timeline, context.now);
  return parent
    ? { ...classification, internalKind: 'mood_about_last_activity', relatedActivityId: parent.id }
    : { ...classification, kind: 'activity', internalKind: 'new_activity', relatedActivityId: undefined };
}

export async function dispatchAutoRecognizedInput(
  content: string,
  classification: RecordInputClassification,
  sendMessage: SendMessageFn,
  sendMood: SendMoodFn,
  options?: Pick<SendMessageOptions, 'skipTimingEnd'>,
): Promise<string | null> {
  const trimmed = content.trim();

  if (classification.kind === 'mood' && classification.relatedActivityId) {
    return sendMood(trimmed, { relatedActivityId: classification.relatedActivityId });
  }
  return sendMessage(trimmed, undefined, { skipMoodDetection: false, ...options });
}


export async function sendAutoRecognizedInputFlow(
  content: string,
  messages: Message[],
  sendMessage: SendMessageFn,
  sendMood: SendMoodFn,
  options?: Pick<SendMessageOptions, 'skipTimingEnd'>,
): Promise<AutoRecognizedInputResult | null> {
  const classification = classifyAutoRecognizedInput(content, messages);
  if (!classification) {
    return null;
  }

  recordLiveInputClassification(classification);

  const current = captureStorageGuard();
  const messageId = await dispatchAutoRecognizedInput(
    content,
    classification,
    sendMessage,
    sendMood,
    options,
  );
  if (!current()) return null;
  emitLiveInputClassificationTelemetry(content.trim().length, classification);

  return {
    classification,
    messageId,
  };
}

export function closePreviousActivityLocal(messages: Message[], now: number): {
  messages: Message[];
  closedMessages: Message[];
} {
  const updatedMessages = [...messages];

  const ongoingMessages = updatedMessages
    .map((message, index) => ({ message, index }))
    .filter(({ message }) => !message.isMood && message.mode === 'record' && message.duration === undefined);

  if (ongoingMessages.length === 0) {
    return { messages: updatedMessages, closedMessages: [] };
  }

  const closedMessages = ongoingMessages.map(({ message }) => ({
    ...message,
    duration: resolveAutoActivityDurationMinutes(message.timestamp, now),
    isActive: false,
  }));

  closedMessages.forEach((closedMessage) => {
    const targetIndex = updatedMessages.findIndex((message) => message.id === closedMessage.id);
    if (targetIndex !== -1) {
      updatedMessages[targetIndex] = closedMessage;
    }
  });

  const current = captureStorageGuard();
  void (async () => {
    const session = await getSupabaseSession();
    if (!session || !current(session.user.id)) return;
    await Promise.all(closedMessages.map(async (closedMessage) => {
      await supabase
        .from('messages')
        .update({ duration: closedMessage.duration, is_active: false })
        .eq('id', closedMessage.id)
        .eq('user_id', session.user.id);
    }));
  })();

  const moodStore = useMoodStore.getState();
  closedMessages.forEach((closedMessage) => {
    if (!moodStore.getMood(closedMessage.id)) {
      moodStore.setMood(
        closedMessage.id,
        autoDetectMood(closedMessage.content, closedMessage.duration ?? 0, resolveLangForText(closedMessage.content)),
      );
    }
  });

  return { messages: updatedMessages, closedMessages };
}

export async function syncClosedActivityToCloud(message: Message, duration: number): Promise<void> {
  const current = captureStorageGuard();
  const session = await getSupabaseSession();
  if (!session || !current(session.user.id)) return;
  await supabase
    .from('messages')
    .update({ duration, is_active: false })
    .eq('id', message.id)
    .eq('user_id', session.user.id);
}

/** @deprecated use closePreviousActivityLocal + syncClosedActivityToCloud instead */
export async function closePreviousActivity(messages: Message[], now: number): Promise<Message[]> {
  const { messages: updated, closedMessages } = closePreviousActivityLocal(messages, now);
  for (const closedMessage of closedMessages) {
    await syncClosedActivityToCloud(closedMessage, closedMessage.duration ?? 0);
  }
  return updated;
}

export function buildInsertedActivityResult(
  messages: Message[],
  content: string,
  startTime: number,
  endTime: number,
  lang?: SupportedLang,
): {
  finalMessages: Message[];
  messagesToInsert: Message[];
  messagesToUpdate: Message[];
} {
  const newMessage: Message = {
    id: uuidv4(),
    content,
    timestamp: startTime,
    type: 'text',
    duration: Math.round((endTime - startTime) / (1000 * 60)),
    activityType: classifyRecordActivityType(content, lang ?? resolveLangForText(content)).activityType,
    mode: 'record',
  };

  const messagesToInsert: Message[] = [newMessage];
  const messagesToUpdate: Message[] = [];

  const currentMessages = messages.map((message) => {
    const messageStart = message.timestamp;
    const messageDuration = message.duration || 0;
    const messageEnd = messageStart + messageDuration * 60 * 1000;

    if (messageStart < endTime && messageEnd > startTime) {
      if (messageStart < startTime && messageEnd > endTime) {
        const tailDuration = Math.round((messageEnd - endTime) / (1000 * 60));
        const tailMessage: Message = {
          ...message,
          id: uuidv4(),
          timestamp: endTime,
          duration: tailDuration,
        };
        messagesToInsert.push(tailMessage);

        const headDuration = Math.round((startTime - messageStart) / (1000 * 60));
        const updatedHead = { ...message, duration: headDuration };
        messagesToUpdate.push(updatedHead);
        return updatedHead;
      }

      if (Math.abs(messageStart - startTime) < 1000) {
        const updatedStart = endTime;
        const updatedDuration = Math.max(0, Math.round((messageEnd - updatedStart) / (1000 * 60)));
        const updatedMessage = { ...message, timestamp: updatedStart, duration: updatedDuration };
        messagesToUpdate.push(updatedMessage);
        return updatedMessage;
      }

      if (messageStart < startTime) {
        const updatedDuration = Math.max(0, Math.round((startTime - messageStart) / (1000 * 60)));
        if (updatedDuration !== messageDuration) {
          const updatedMessage = { ...message, duration: updatedDuration };
          messagesToUpdate.push(updatedMessage);
          return updatedMessage;
        }
      }
    }

    return message;
  });

  const finalMessages = [...currentMessages, ...messagesToInsert].sort((a, b) => a.timestamp - b.timestamp);

  return {
    finalMessages,
    messagesToInsert,
    messagesToUpdate,
  };
}

export async function persistInsertedActivityResult(
  userId: string,
  messagesToInsert: Message[],
  messagesToUpdate: Message[],
): Promise<void> {
  const stillCurrent = captureStorageGuard();
  const insertPayload = messagesToInsert.map((message) => toDbMessage(message, userId));

  if (insertPayload.length > 0) {
    const { error } = await supabase.from('messages').insert(insertPayload);
    if (error) throw error;
  }

  for (const message of messagesToUpdate) {
    if (!stillCurrent(userId)) return;
    try {
      const { error } = await supabase
        .from('messages')
        .update({ timestamp: message.timestamp, duration: message.duration })
        .eq('id', message.id)
        .eq('user_id', userId);
      if (error) throw error;
    } catch {
      // The insert succeeded. Retry only the affected neighbour, never the whole draft.
      const { useOutboxStore } = await import('./useOutboxStore');
      if (stillCurrent(userId)) useOutboxStore.getState().enqueue({ kind: 'chat.upsert', payload: { message } });
    }
  }
}

export function buildMessageDurationUpdate(
  messages: Message[],
  content: string,
  timestamp: number,
  duration: number,
): {
  updatedMessages: Message[];
  targetMessage: Message | null;
} {
  const messageIndex = messages.findIndex((message) =>
    message.mode === 'record' &&
    message.content === content &&
    Math.abs(message.timestamp - timestamp) < 1000,
  );

  if (messageIndex === -1) {
    return { updatedMessages: messages, targetMessage: null };
  }

  const targetMessage = messages[messageIndex];
  const updatedMessages = messages.map((message, index) =>
    index === messageIndex ? { ...message, duration } : message,
  );

  return { updatedMessages, targetMessage };
}

export async function persistMessageDurationUpdate(userId: string, messageId: string, duration: number): Promise<void> {
  await supabase
    .from('messages')
    .update({ duration })
    .eq('id', messageId)
    .eq('user_id', userId);
}

export async function persistMessageToSupabase(
  message: Message,
  userId: string,
  isMood = message.isMood ?? false,
): Promise<void> {
  const current = captureStorageGuard();
  await writeMessage(userId, message.id, async () => {
    if (!current(userId)) return;
    const { error } = await supabase
      .from('messages')
      .upsert(
        [{ ...toDbMessage(message, userId), is_mood: isMood }],
        { onConflict: 'id' },
      );

    if (error) {
      throw new Error(error.message);
    }
  });
}

export async function triggerMoodDetection(
  messageId: string,
  content: string,
  source: 'auto' | 'manual' | { source: 'auto' | 'manual'; linkedMoodMessageId?: string } = 'auto',
  lang: SupportedLang = resolveLangForText(content),
): Promise<void> {
  const moodStore = useMoodStore.getState();
  moodStore.setMood(messageId, autoDetectMood(content, 0, lang), source);
}
