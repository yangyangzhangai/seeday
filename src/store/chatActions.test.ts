import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildRecentReclassifyResult,
  sendAutoRecognizedInputFlow,
} from './chatActions';
import { useMoodStore } from './useMoodStore';
import { getLiveInputTelemetrySnapshot, resetLiveInputTelemetry } from '../services/input/liveInputTelemetry';
import type { Message } from './useChatStore.types';

function resetMoodStore() {
  useMoodStore.setState({
    activityMood: {},
    activityMoodMeta: {},
    customMoodLabel: {},
    customMoodApplied: {},
    customMoodOptions: [],
    moodNote: {},
    moodNoteMeta: {},
  });
}

describe('sendAutoRecognizedInputFlow sentence-level regression', () => {
  beforeEach(() => {
    resetMoodStore();
    resetLiveInputTelemetry();
  });

  it('records a mood-only first input as an activity', async () => {
    const sendMessage = vi.fn(async () => 'msg-1');
    const sendMood = vi.fn(async () => 'mood-1');

    const result = await sendAutoRecognizedInputFlow('好累', [], sendMessage, sendMood);

    expect(result?.classification.kind).toBe('activity');
    expect(result?.classification.internalKind).toBe('new_activity');
    expect(sendMessage).toHaveBeenCalledWith('好累', undefined, { skipMoodDetection: false });
    expect(sendMood).not.toHaveBeenCalled();
  });

  it('classifies new activity and dispatches to sendMessage', async () => {
    const sendMessage = vi.fn(async () => 'msg-1');
    const sendMood = vi.fn(async () => 'mood-1');

    const result = await sendAutoRecognizedInputFlow('开会', [], sendMessage, sendMood);

    expect(result?.classification.kind).toBe('activity');
    expect(result?.classification.internalKind).toBe('new_activity');
    expect(sendMessage).toHaveBeenCalledWith('开会', undefined, { skipMoodDetection: false });
    expect(sendMood).not.toHaveBeenCalled();
  });

  it('preserves reminder timing when dispatching its generated activity record', async () => {
    const sendMessage = vi.fn(async () => 'msg-1');
    const sendMood = vi.fn(async () => 'mood-1');

    await sendAutoRecognizedInputFlow(
      '开会',
      [],
      sendMessage,
      sendMood,
      { skipTimingEnd: true },
    );

    expect(sendMessage).toHaveBeenCalledWith('开会', undefined, {
      skipMoodDetection: false,
      skipTimingEnd: true,
    });
  });

  it('routes mixed evidence through the ordinary new_activity path', async () => {
    const sendMessage = vi.fn(async () => 'activity-1');
    const sendMood = vi.fn(async () => 'mood-1');

    const result = await sendAutoRecognizedInputFlow('写周报写得很烦', [], sendMessage, sendMood);

    expect(result?.classification.internalKind).toBe('new_activity');
    expect(sendMessage).toHaveBeenCalledWith('写周报写得很烦', undefined, { skipMoodDetection: false });
    expect(sendMood).not.toHaveBeenCalled();
  });

  it('records mixed text as an activity when no parent exists', async () => {
    const sendMessage = vi.fn(async () => 'activity-2');
    const sendMood = vi.fn(async () => 'mood-2');

    const result = await sendAutoRecognizedInputFlow('写完报告了，终于松口气', [], sendMessage, sendMood);

    expect(result?.classification.internalKind).toBe('new_activity');
    expect(sendMessage).toHaveBeenCalledWith('写完报告了，终于松口气', undefined, { skipMoodDetection: false });
    expect(sendMood).not.toHaveBeenCalled();
  });

  it('classifies mood_about_last_activity with recent context sentence', async () => {
    const now = Date.now();
    const messages: Message[] = [
      {
        id: 'a-eat',
        content: '吃饭',
        timestamp: now - 5 * 60 * 1000,
        type: 'text',
        mode: 'record',
        activityType: 'life',
        duration: undefined,
      },
    ];
    const sendMessage = vi.fn(async () => 'activity-1');
    const sendMood = vi.fn(async () => 'mood-1');

    const result = await sendAutoRecognizedInputFlow('吃饭好开心', messages, sendMessage, sendMood);

    expect(result?.classification.kind).toBe('mood');
    expect(result?.classification.internalKind).toBe('mood_about_last_activity');
    expect(result?.classification.relatedActivityId).toBe('a-eat');
    expect(sendMood).toHaveBeenCalledWith('吃饭好开心', { relatedActivityId: 'a-eat' });
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('attaches mood to ongoing activity', async () => {
    const now = Date.now();
    const messages: Message[] = [
      {
        id: 'a-ongoing',
        content: '写周报',
        timestamp: now - 5 * 60 * 1000,
        type: 'text',
        mode: 'record',
        activityType: 'life',
        duration: undefined,
      },
    ];
    const sendMessage = vi.fn(async () => 'activity-1');
    const sendMood = vi.fn(async () => 'mood-1');

    const result = await sendAutoRecognizedInputFlow('好累', messages, sendMessage, sendMood);

    expect(result?.classification.internalKind).toBe('mood_about_last_activity');
    expect(result?.classification.relatedActivityId).toBe('a-ongoing');
    expect(sendMood).toHaveBeenCalledWith('好累', { relatedActivityId: 'a-ongoing' });
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('attaches mood to the latest ended activity on the same day', async () => {
    const now = Date.now();
    const messages: Message[] = [
      {
        id: 'a-ended',
        content: '吃饭',
        timestamp: now - 20 * 60 * 1000,
        type: 'text',
        mode: 'record',
        activityType: 'life',
        duration: 10,
      },
    ];
    const sendMessage = vi.fn(async () => 'activity-1');
    const sendMood = vi.fn(async () => 'mood-1');

    const result = await sendAutoRecognizedInputFlow('好累', messages, sendMessage, sendMood);

    expect(result?.classification.internalKind).toBe('mood_about_last_activity');
    expect(result?.classification.relatedActivityId).toBe('a-ended');
    expect(sendMood).toHaveBeenCalledWith('好累', { relatedActivityId: 'a-ended' });
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('records telemetry for auto-recognized classification reasons', async () => {
    const sendMessage = vi.fn(async () => 'activity-1');
    const sendMood = vi.fn(async () => 'mood-1');

    await sendAutoRecognizedInputFlow('写周报写得很烦', [], sendMessage, sendMood);

    const snapshot = getLiveInputTelemetrySnapshot();
    expect(snapshot.autoRecognizedTotal).toBe(1);
    expect(snapshot.classificationByInternalKind.new_activity).toBe(1);
    expect(snapshot.topReasons.some((item) => item.reason === 'matched_activity_signal')).toBe(true);
  });
});

describe('buildRecentReclassifyResult timeline repair regression', () => {
  it('mood -> activity closes previous ongoing activity', () => {
    const base = 1_700_000_000_000;
    const messages: Message[] = [
      {
        id: 'activity-1',
        content: '写周报',
        timestamp: base,
        type: 'text',
        mode: 'record',
        activityType: 'life',
        duration: undefined,
      },
      {
        id: 'mood-1',
        content: '好烦',
        timestamp: base + 10 * 60 * 1000,
        type: 'text',
        mode: 'record',
        activityType: 'mood',
        isMood: true,
      },
    ];

    const result = buildRecentReclassifyResult(messages, 'mood-1', 'activity', {
      'activity-1': { source: 'auto', linkedMoodMessageId: 'mood-1' },
    });

    expect(result).not.toBeNull();
    const latest = result!.updatedMessages.find((m) => m.id === 'mood-1');
    const previous = result!.updatedMessages.find((m) => m.id === 'activity-1');
    expect(latest?.isMood).toBe(false);
    expect(latest?.isActive).toBe(true);
    expect(latest?.detached).toBe(false);
    expect(previous?.duration).toBe(10);
    expect(previous?.isActive).toBe(false);
    expect(result?.previousActivityMoodAttachmentToClear).toBe('activity-1');
  });

  it('activity -> mood reopens adjacent previous activity when duration matches', () => {
    const base = 1_700_000_000_000;
    const messages: Message[] = [
      {
        id: 'activity-1',
        content: '吃饭',
        timestamp: base,
        type: 'text',
        mode: 'record',
        activityType: 'life',
        duration: 10,
      },
      {
        id: 'activity-2',
        content: '散步',
        timestamp: base + 10 * 60 * 1000,
        type: 'text',
        mode: 'record',
        activityType: 'life',
        duration: undefined,
      },
    ];

    const result = buildRecentReclassifyResult(messages, 'activity-2', 'mood', {});

    expect(result).not.toBeNull();
    const latest = result!.updatedMessages.find((m) => m.id === 'activity-2');
    const previous = result!.updatedMessages.find((m) => m.id === 'activity-1');
    expect(latest?.isMood).toBe(true);
    expect(latest?.activityType).toBe('mood');
    expect(latest?.isActive).toBe(false);
    expect(latest?.detached).toBe(false);
    expect(previous?.moodDescriptions?.map(note => note.id)).toEqual(['activity-2']);
    expect(previous?.duration).toBeUndefined();
    expect(previous?.isActive).toBe(true);
  });

  it('refuses to convert the only activity or attach it to yesterday', () => {
    const now = new Date(2026, 11, 20, 10).getTime();
    const today: Message = { id: 'today', timestamp: now, content: 'tired', mode: 'record', type: 'text' };
    const yesterday = { ...today, id: 'yesterday', timestamp: now - 86_400_000 };
    expect(buildRecentReclassifyResult([today], 'today', 'mood', {})).toBeNull();
    expect(buildRecentReclassifyResult([yesterday, today], 'today', 'mood', {})).toBeNull();
  });

  it('returns null when target is not latest message', () => {
    const base = 1_700_000_000_000;
    const messages: Message[] = [
      {
        id: 'target',
        content: '开会',
        timestamp: base,
        type: 'text',
        mode: 'record',
        activityType: 'life',
      },
      {
        id: 'latest',
        content: '好累',
        timestamp: base + 1_000,
        type: 'text',
        mode: 'record',
        activityType: 'mood',
        isMood: true,
      },
    ];

    const result = buildRecentReclassifyResult(messages, 'target', 'mood', {});
    expect(result).toBeNull();
  });
});
