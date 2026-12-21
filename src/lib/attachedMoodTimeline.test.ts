// DOC-DEPS: src/lib/attachedMoodTimeline.ts -> src/features/chat/README.md
import { describe, expect, it } from 'vitest';
import { latestActivityFor, normalizeAttachedMoodTimeline } from './attachedMoodTimeline';
import type { Message } from '../store/useChatStore.types';

const base = new Date(2026, 11, 20, 10).getTime();
const record = (id: string, timestamp: number, isMood = false): Message => ({
  id, timestamp, content: id, mode: 'record', type: 'text',
  isMood, detached: isMood, activityType: isMood ? 'mood' : 'life',
});

describe('attached mood timeline', () => {
  it('preserves IDs, images and stardust when recovering a day beginning with a legacy mood', () => {
    const first = { ...record('first', base, true), stardustEmoji: '⭐', imageUrl: 'image' };
    const mood = record('second', base + 1, true);
    const normalized = normalizeAttachedMoodTimeline([first, mood]);
    expect(normalized[0]).toMatchObject({ id: 'first', isMood: false, duration: 0, stardustEmoji: '⭐', imageUrl: 'image' });
    expect(normalized[0].moodDescriptions?.map(note => note.id)).toEqual(['second']);
    expect(normalized[1]).toMatchObject({ id: 'second', isMood: true, detached: false });
    expect(normalizeAttachedMoodTimeline(normalized)).toEqual(normalized);
  });

  it('retains an explicit same-day parent and removes stale duplicate references after conversion', () => {
    const mood = record('mood', base + 3, true);
    const description = { id: mood.id, content: mood.content, timestamp: mood.timestamp };
    const parent = { ...record('parent', base), moodDescriptions: [description] };
    const latest = record('latest', base + 2);
    const attached = normalizeAttachedMoodTimeline([parent, latest, mood]);
    expect(attached[0].moodDescriptions).toEqual([description]);
    expect(attached[1].moodDescriptions).toBeUndefined();
    const converted = normalizeAttachedMoodTimeline([parent, latest, { ...mood, isMood: false }]);
    expect(converted[0].moodDescriptions).toEqual([]);
  });

  it('does not attach across days and recovers a mood after its parent is removed', () => {
    const yesterday = record('yesterday', base - 86_400_000);
    const orphan = record('today', base, true);
    expect(latestActivityFor([yesterday], base)).toBeUndefined();
    const normalized = normalizeAttachedMoodTimeline([yesterday, orphan]);
    expect(normalized[1]).toMatchObject({ id: 'today', isMood: false, duration: 0 });
  });
});
