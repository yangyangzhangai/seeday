// DOC-DEPS: LLM.md -> src/store/README.md -> src/store/useAnnotationStore.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AIAnnotation, AnnotationEvent, AnnotationResponse } from '../types/annotation';

vi.mock('../api/client', () => ({ callAnnotationAPI: vi.fn() }));
vi.mock('../lib/supabase-utils', () => ({ getSupabaseSession: vi.fn(async () => null) }));
vi.mock('./annotationHelpers', () => ({ shouldGenerateAnnotation: vi.fn(() => true) }));
vi.mock('../lib/recoverySuggestion', () => ({ detectRecoveryNudge: vi.fn(() => null) }));

import { callAnnotationAPI } from '../api/client';
import { detectRecoveryNudge } from '../lib/recoverySuggestion';
import { useAnnotationStore } from './useAnnotationStore';
import { useAuthStore } from './useAuthStore';
import { useTodoStore } from './useTodoStore';
import { useGrowthStore } from './useGrowthStore';


const callAI = vi.mocked(callAnnotationAPI);
const ordinary: AnnotationResponse = { content: 'A quiet moment counts too.', tone: 'curious', displayDuration: 8000 };
const activity: AnnotationResponse = { ...ordinary,
  suggestion: { type: 'activity', actionLabel: 'Walk', activityName: 'Walk' } };
const initialState = useAnnotationStore.getInitialState();

function event(content = 'Finished reading'): AnnotationEvent {
  return { type: 'activity_recorded', timestamp: Date.now(), data: { content } };
}

describe('annotation account isolation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 29, 12));
    vi.stubEnv('VITE_ANNOTATION_CHARACTER_STATE_ENABLED', 'false');
    callAI.mockReset().mockResolvedValue(ordinary);
    vi.mocked(detectRecoveryNudge).mockReset().mockReturnValue(null);
    useAnnotationStore.setState(initialState, true);
    useAnnotationStore.getState().resetDailyStats();
    useAuthStore.setState({ user: { id: 'u1', aud: 'authenticated', created_at: '',
      app_metadata: {}, user_metadata: {} },
      preferences: { ...useAuthStore.getState().preferences, aiModeEnabled: true, aiMode: 'agnes' } });
    useTodoStore.setState({ todos: [] });
    useGrowthStore.setState({ bottles: [] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('drops an old response after switching away and back to the original account', async () => {
    let resolve!: (value: AnnotationResponse) => void;
    callAI.mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    const first = useAnnotationStore.getState().triggerAnnotation(event());
    const user = useAuthStore.getState().user!;
    useAuthStore.setState({ user: { ...user, id: 'u2' } });
    useAuthStore.setState({ user }); // Back to the same ID in a new session.
    resolve(activity);
    await first;
    expect(useAnnotationStore.getState().annotations).toHaveLength(0);
    useAuthStore.setState({ user });
    await useAnnotationStore.getState().triggerAnnotation(event());
    expect(callAI).toHaveBeenCalledTimes(2);
  });

});
