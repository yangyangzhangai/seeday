import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMocks = vi.hoisted(() => ({
  from: vi.fn(),
  upsert: vi.fn(),
  upload: vi.fn(),
  scope: { userId: "u1" },
}));

vi.mock('../api/supabase', () => ({
  supabase: {
    from: supabaseMocks.from,
    storage: { from: () => ({ upload: supabaseMocks.upload }) },
  },
}));

vi.mock('./storageScope', async () => {
  const actual = await vi.importActual<typeof import('./storageScope')>('./storageScope');
  return {
    ...actual,
    isMultiAccountIsolationV2Enabled: () => true,
    readActiveStorageScope: () => ({ type: 'user' as const, userId: supabaseMocks.scope.userId }),
  };
});

import { resetOutboxExecutorsForTests, setOutboxExecutorForTests, useOutboxStore } from './useOutboxStore';
import { useChatStore } from './useChatStore';
import { invalidateAccountSession } from './accountSession';
import { useMoodStore } from './useMoodStore';

describe('useOutboxStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-22T10:00:00Z'));
  });

  afterEach(() => {
    useOutboxStore.setState({ entries: [] });
    resetOutboxExecutorsForTests();
    supabaseMocks.from.mockReset();
    supabaseMocks.upsert.mockReset();
    supabaseMocks.upload.mockReset();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('orders deletion after a running write and cancels queued images', async () => {
    const order: string[] = [];
    let release = () => {};
    const delayed = new Promise<void>(resolve => { release = resolve; });
    let started = () => {};
    const ready = new Promise<void>(resolve => { started = resolve; });
    setOutboxExecutorForTests('chat.upsert', async () => {
      started();
      await delayed;
      order.push('write');
    });
    setOutboxExecutorForTests('chat.delete', async () => { order.push('delete'); });
    const { enqueue, flush } = useOutboxStore.getState();
    const message = { id: 'm1', timestamp: Date.now(), content: 'sample', type: 'text', mode: 'record' } as const;
    enqueue({ kind: 'chat.upsert', payload: { message } });
    enqueue({ kind: 'image.reupload', payload: { messageId: 'm1', slot: 'imageUrl', storagePath: 'm1.jpg' } });
    const pending = flush('u1');
    await ready;
    enqueue({ kind: 'chat.delete', payload: { messageId: 'm1' } });
    release();
    await pending;
    expect(order).toEqual(['write', 'delete']);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('enqueues entries as pending', () => {
    const id = useOutboxStore.getState().enqueue({
      kind: 'mood.upsert',
      payload: { messageId: 'm1', patch: { mood_label: 'calm' } },
      consecutiveFailures: 0,
    });

    const [entry] = useOutboxStore.getState().entries;
    expect(entry.id).toBe(id);
    expect(entry.status).toBe('pending');
    expect(entry.attempts).toBe(0);
    expect(entry.consecutiveFailures).toBe(0);
  });

  it('discards only mood retries for deleted messages', () => {
    useOutboxStore.getState().enqueue({
      kind: 'mood.upsert',
      payload: { messageId: 'deleted-message', patch: { mood_label: 'down' } },
      consecutiveFailures: 0,
    });
    useOutboxStore.getState().enqueue({
      kind: 'mood.upsert',
      payload: { messageId: 'retained-message', patch: { mood_label: 'happy' } },
      consecutiveFailures: 0,
    });

    useOutboxStore.getState().discardMoodEntries(['deleted-message']);

    const entries = useOutboxStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('mood.upsert');
    if (entries[0].kind !== 'mood.upsert') return;
    expect(entries[0].payload.messageId).toBe('retained-message');
  });

  it('removes a verified orphan mood before retrying its cloud write', async () => {
    const moodExecutor = vi.fn().mockResolvedValue(undefined);
    useChatStore.setState({ messages: [], dateCache: {} });
    useMoodStore.setState({ activityMood: { 'orphan-message': 'down' } });
    supabaseMocks.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          in: async () => ({ data: [], error: null }),
        }),
      }),
    });
    setOutboxExecutorForTests('mood.upsert', moodExecutor);
    useOutboxStore.getState().enqueue({
      kind: 'mood.upsert',
      payload: { messageId: 'orphan-message', patch: { mood_label: 'down' } },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(moodExecutor).not.toHaveBeenCalled();
    expect(useOutboxStore.getState().entries).toEqual([]);
    expect(useMoodStore.getState().activityMood['orphan-message']).toBeUndefined();
  }, 10_000);

  function queuePhoto(ownerId = 'u1') {
    const message = { id: 'm1', content: '', timestamp: 0, type: 'text' as const, imageUrl2: 'data:image/jpeg;base64,AA==' };
    useChatStore.setState({ messages: [message] });
    const update = vi.spyOn(useChatStore.getState(), 'updateMessageImage').mockResolvedValue(undefined);
    useOutboxStore.getState().enqueue({
      kind: 'image.reupload', payload: { messageId: 'm1', slot: 'imageUrl2', ownerId, storagePath: 'photo.jpg' },
    });
    return update;
  }

  it('stores a private reference for the correct slot on retry', async () => {
    const update = queuePhoto();
    supabaseMocks.upload.mockResolvedValue({ error: null });
    await useOutboxStore.getState().flush('u1');
    expect(supabaseMocks.upload).toHaveBeenCalledWith('u1/photo.jpg', expect.any(Blob), expect.objectContaining({ cacheControl: '0' }));
    expect(update).toHaveBeenCalledWith('m1', 'imageUrl2', 'seeday://storage/seeday-images/u1/photo.jpg');
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('delivers an image only once across two simultaneous flushes', async () => {
    const update = queuePhoto();
    supabaseMocks.upload.mockResolvedValue({ error: null });
    const { flush } = useOutboxStore.getState();
    await Promise.all([flush('u1'), flush('u1')]);
    expect(supabaseMocks.upload).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });

  it('does not retry another account’s photo', async () => {
    const update = queuePhoto('u2');
    await useOutboxStore.getState().flush('u1');
    expect(supabaseMocks.upload).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it.each([null, 'data:image/jpeg;base64,AQ=='])('ignores uploads when the slot changed to %s', async imageUrl2 => {
    const update = queuePhoto();
    supabaseMocks.upload.mockImplementation(async () => {
      useChatStore.setState(state => ({ messages: [{ ...state.messages[0], imageUrl2 }] }));
      return { error: null };
    });
    await useOutboxStore.getState().flush('u1');
    expect(supabaseMocks.upload).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
  });

  it('stops the whole flush after a change of session, even when the user ID matches again', async () => {
    const update = queuePhoto();
    const next = vi.fn();
    setOutboxExecutorForTests('todo.delete', next);
    useOutboxStore.getState().enqueue({ kind: 'todo.delete', payload: { todoId: 'test' } });
    supabaseMocks.upload.mockImplementation(async () => {
      invalidateAccountSession();
      return { error: null };
    });
    await useOutboxStore.getState().flush('u1');
    expect(supabaseMocks.upload).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(useOutboxStore.getState().entries.map(entry => entry.attempts)).toEqual([0, 0]);
  });

  it('keeps the new account queue untouched when a previous flush resumes', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    const queuedPreference = {
      kind: 'preference.upsert',
      payload: { ai_mode: 'van', ai_mode_enabled: true, daily_goal_enabled: true, annotation_drop_rate: 'low' },
      consecutiveFailures: 0,
    } as const;
    useChatStore.setState({ messages: [], dateCache: {} });
    let startLookup!: () => void;
    let finishLookup!: (value: { data: []; error: null }) => void;
    const lookupStarted = new Promise<void>((resolve) => { startLookup = resolve; });
    const lookupResult = new Promise<{ data: []; error: null }>((resolve) => { finishLookup = resolve; });
    supabaseMocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ in: () => { startLookup(); return lookupResult; } }) }),
    });
    setOutboxExecutorForTests('preference.upsert', executor);
    useOutboxStore.getState().enqueue({
      kind: 'mood.upsert',
      payload: { messageId: 'old-account-test-message', patch: { mood_label: 'down' } },
      consecutiveFailures: 0,
    });
    const oldFlush = useOutboxStore.getState().flush('u1');
    await lookupStarted;
    supabaseMocks.scope.userId = 'u2';
    useOutboxStore.setState({ entries: [] });
    const newEntry = useOutboxStore.getState().enqueue(queuedPreference);
    finishLookup({ data: [], error: null });
    try {
      await oldFlush;
      expect(executor).not.toHaveBeenCalled();
      expect(useOutboxStore.getState().entries.map((entry) => entry.id)).toContain(newEntry);
    } finally {
      supabaseMocks.scope.userId = 'u1';
    }
  });

  it('keeps only latest preference upsert entry', () => {
    useOutboxStore.getState().enqueue({
      kind: 'preference.upsert',
      payload: {
        ai_mode: 'van',
        ai_mode_enabled: true,
        daily_goal_enabled: true,
        annotation_drop_rate: 'low',
      },
      consecutiveFailures: 0,
    });

    useOutboxStore.getState().enqueue({
      kind: 'preference.upsert',
      payload: {
        ai_mode: 'agnes',
        ai_mode_enabled: false,
        daily_goal_enabled: false,
        annotation_drop_rate: 'high',
      },
      consecutiveFailures: 0,
    });

    const entries = useOutboxStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('preference.upsert');
    if (entries[0].kind !== 'preference.upsert') return;
    expect(entries[0].payload.ai_mode).toBe('agnes');
    expect(entries[0].payload.annotation_drop_rate).toBe('high');
  });

  it('keeps only the latest response for one reminder occurrence', () => {
    const response = {
      reminderType: 'work_start' as const,
      occurrenceKey: '2026-04-22:work_start:0900',
      occurrenceDate: '2026-04-22',
      scheduledFor: '2026-04-22T09:00:00.000Z',
      respondedAt: '2026-04-22T09:00:01.000Z',
    };
    useOutboxStore.getState().enqueue({
      kind: 'reminder.response',
      payload: { response: { ...response, responseKind: 'confirm' } },
      consecutiveFailures: 0,
    });
    useOutboxStore.getState().enqueue({
      kind: 'reminder.response',
      payload: { response: { ...response, responseKind: 'manual' } },
      consecutiveFailures: 0,
    });

    const entries = useOutboxStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('reminder.response');
    if (entries[0].kind !== 'reminder.response') return;
    expect(entries[0].payload.response.responseKind).toBe('manual');
  });

  it('flushes reminder response retries through the registered executor', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    setOutboxExecutorForTests('reminder.response', executor);
    useOutboxStore.getState().enqueue({
      kind: 'reminder.response',
      payload: {
        response: {
          reminderType: 'work_start',
          occurrenceKey: '2026-04-22:work_start:0900',
          occurrenceDate: '2026-04-22',
          scheduledFor: '2026-04-22T09:00:00.000Z',
          responseKind: 'confirm',
          respondedAt: '2026-04-22T09:00:01.000Z',
        },
      },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(executor).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('flush removes succeeded entries', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    setOutboxExecutorForTests('report.upsert', executor);
    useOutboxStore.getState().enqueue({
      kind: 'report.upsert',
      payload: { report: { id: 'r1', title: 't', date: Date.now(), type: 'daily', content: 'c' } },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(executor).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('flush retries and keeps entry pending before max attempts', async () => {
    const executor = vi.fn().mockRejectedValue(new Error('offline'));
    setOutboxExecutorForTests('focus.insert', executor);
    useOutboxStore.getState().enqueue({
      kind: 'focus.insert',
      payload: { id: 'f1', todoId: 't1', startedAt: 1, endedAt: 2, setDuration: 3, actualDuration: 4 },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    const [entry] = useOutboxStore.getState().entries;
    expect(entry.attempts).toBe(1);
    expect(entry.status).toBe('pending');
    expect(entry.lastError).toContain('offline');
  });

  it('flush executes plant direction retries', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    setOutboxExecutorForTests('plant.directionOrder', executor);
    useOutboxStore.getState().enqueue({
      kind: 'plant.directionOrder',
      payload: { order: ['life', 'social', 'work_study', 'exercise', 'entertainment'] },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(executor).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('flush executes annotation outcome retries', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    setOutboxExecutorForTests('annotation.outcome', executor);
    useOutboxStore.getState().enqueue({
      kind: 'annotation.outcome',
      payload: { annotationId: 'a1', accepted: true },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(executor).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('retries annotation inserts idempotently with upsert', async () => {
    supabaseMocks.upsert.mockResolvedValue({ error: null });
    supabaseMocks.from.mockReturnValue({ upsert: supabaseMocks.upsert });
    useOutboxStore.getState().enqueue({
      kind: 'annotation.insert',
      payload: {
        annotation: {
          id: 'a1',
          content: 'x',
          tone: 'concerned',
          timestamp: 1,
          relatedEvent: { type: 'activity_recorded', timestamp: 1 },
          displayDuration: 1000,
          syncedToCloud: false,
        },
      },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(supabaseMocks.from).toHaveBeenCalledWith('annotations');
    expect(supabaseMocks.upsert).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'a1', user_id: 'u1' })],
      { onConflict: 'id' },
    );
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('flush executes todo delete retries', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    setOutboxExecutorForTests('todo.delete', executor);
    useOutboxStore.getState().enqueue({
      kind: 'todo.delete',
      payload: { todoId: 'todo-1' },
      consecutiveFailures: 0,
    });

    await useOutboxStore.getState().flush('u1');

    expect(executor).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('puts entry into cooldown after three consecutive failures', async () => {
    const executor = vi.fn().mockRejectedValue(new Error('still offline'));
    setOutboxExecutorForTests('annotation.insert', executor);
    useOutboxStore.setState({
      entries: [{
        id: 'a1',
        kind: 'annotation.insert',
        payload: { annotation: { id: 'a1', content: 'x', tone: 'gentle', timestamp: 1, relatedEvent: { type: 'activity_recorded', timestamp: 1 }, displayDuration: 1000, syncedToCloud: false } },
        attempts: 2,
        consecutiveFailures: 2,
        status: 'pending',
      } as never],
    });

    await useOutboxStore.getState().flush('u1');

    const [entry] = useOutboxStore.getState().entries;
    expect(entry.attempts).toBe(3);
    expect(entry.status).toBe('cooldown');
    expect(entry.consecutiveFailures).toBe(0);
    expect(entry.nextRetryAt).toBe(Date.now() + 60 * 60 * 1000);
  });

  it('retries cooldown entries after retry window elapses', async () => {
    const executor = vi.fn().mockResolvedValue(undefined);
    setOutboxExecutorForTests('annotation.outcome', executor);
    useOutboxStore.setState({
      entries: [{
        id: 'a1',
        kind: 'annotation.outcome',
        payload: { annotationId: 'a1', accepted: true },
        attempts: 3,
        consecutiveFailures: 0,
        status: 'cooldown',
        nextRetryAt: Date.now() + 60 * 60 * 1000,
      } as never],
    });

    await useOutboxStore.getState().flush('u1');
    expect(executor).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60 * 60 * 1000 + 1);
    await useOutboxStore.getState().flush('u1');

    expect(executor).toHaveBeenCalledTimes(1);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });
});
