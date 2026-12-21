// DOC-DEPS: src/features/chat/README.md -> src/store/useChatStore.types.ts
import type { Message, MoodDescription } from '../store/useChatStore.types';
import { toLocalDateStr } from './dateUtils';

export function isActivity(message: Message): boolean {
  return message.mode === 'record' && message.type === 'text' && !message.isMood;
}

export function sameRecordDay(left: number, right: number): boolean {
  return toLocalDateStr(new Date(left)) === toLocalDateStr(new Date(right));
}

export function latestActivityFor(messages: Message[], timestamp: number, excludeId?: string): Message | undefined {
  return messages.filter(message => isActivity(message) && message.id !== excludeId
    && message.timestamp <= timestamp && sameRecordDay(message.timestamp, timestamp))
    .sort((a, b) => b.timestamp - a.timestamp)[0];
}

function addNote(parent: Message, mood: Message): Message {
  const description: MoodDescription = { id: mood.id, content: mood.content, timestamp: mood.timestamp };
  return { ...parent, moodDescriptions: [...(parent.moodDescriptions ?? []).filter(note => note.id !== mood.id), description] };
}

/** Interpret legacy detached/orphan mood rows without dropping their IDs, text or stardust. */
export function normalizeAttachedMoodTimeline(messages: Message[]): Message[] {
  const byId = new Map(messages.map(message => [message.id, message]));
  const ordered = [...messages].sort((a, b) => a.timestamp - b.timestamp);
  const explicitParents = new Map<string, string>();
  for (const activity of ordered.filter(isActivity)) {
    for (const note of activity.moodDescriptions ?? []) {
      if (sameRecordDay(activity.timestamp, note.timestamp)) explicitParents.set(note.id, activity.id);
    }
    const notes = activity.moodDescriptions?.filter(note => !byId.has(note.id)
      && sameRecordDay(activity.timestamp, note.timestamp));
    if (activity.moodDescriptions && notes?.length !== activity.moodDescriptions.length) {
      byId.set(activity.id, { ...activity, moodDescriptions: notes });
    }
  }
  for (const mood of ordered.filter(message => message.isMood && message.mode === 'record' && message.type === 'text')) {
    const explicit = byId.get(explicitParents.get(mood.id) ?? '');
    const parent = explicit && sameRecordDay(explicit.timestamp, mood.timestamp)
      ? explicit : latestActivityFor([...byId.values()], mood.timestamp);
    if (parent) {
      byId.set(parent.id, addNote(parent, mood));
      if (mood.detached) byId.set(mood.id, { ...mood, detached: false });
    } else {
      byId.set(mood.id, { ...mood, isMood: false, detached: false, activityType: 'life', isActive: false, duration: 0 });
    }
  }
  return ordered.map(message => byId.get(message.id)!);
}
