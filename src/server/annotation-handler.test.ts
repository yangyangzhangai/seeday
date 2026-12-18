import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { reportTelemetry } = vi.hoisted(() => ({ reportTelemetry: vi.fn() }));
const chatCompletionsCreateMock = vi.hoisted(() => vi.fn());
function reply(content: string) { return { choices: [{ message: { content } }] }; }
vi.mock('./annotation-provider-runtime.js', async importOriginal => ({
  ...await importOriginal<typeof import('./annotation-provider-runtime')>(),
  createAnnotationClient: () => ({ chat: { completions: { create: chatCompletionsCreateMock } } }),
}));
vi.mock('./ai-consent', () => ({
  requireSupabaseAiConsent: vi.fn().mockResolvedValue({ user: { id: 'test-user' } }),
}));

vi.mock('./narrative-density-telemetry', () => ({ reportNarrativeTelemetry: reportTelemetry }));

function createResponseMock() {
  return {
    headers: {} as Record<string, string>,
    statusCode: 200,
    payload: undefined as unknown,
    setHeader: vi.fn(function setHeader(this: any, key: string, value: string) {
      this.headers[key] = value;
    }),
    status: vi.fn(function status(this: any, code: number) {
      this.statusCode = code;
      return this;
    }),
    json: vi.fn(function json(this: any, payload: unknown) {
      this.payload = payload;
      return this;
    }),
    end: vi.fn(),
  };
}

describe('annotation-handler', () => {
  beforeEach(() => {
    vi.resetModules();
    chatCompletionsCreateMock.mockReset();
    reportTelemetry.mockReset();
    chatCompletionsCreateMock.mockResolvedValue(reply('You actually did the thing today, and it counts'));
    process.env.DEEPSEEK_API_KEY = 'test-deepseek-key';
    process.env.ANNOTATION_CHARACTER_STATE_ENABLED = 'true';
  });

  afterEach(() => vi.unstubAllEnvs());

  it('attributes annotation state telemetry to the authenticated account without a client account field', async () => {
    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();
    await handler({
      method: 'POST',
      body: { eventType: 'activity_recorded', eventData: { content: 'Test activity' }, lang: 'en' },
    } as Parameters<typeof handler>[0], res as unknown as Parameters<typeof handler>[1]);

    expect(res.statusCode).toBe(200);
    expect(reportTelemetry).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'test-user',
      eventName: 'density_scored',
    }));
    expect(reportTelemetry.mock.calls.every(([event]) => event.userId === 'test-user')).toBe(true);
  });

  it.each(['zh', 'en', 'it'])('routes %s annotations to non-thinking Flash by default', async (lang) => {
    vi.stubEnv('DEEPSEEK_FLASH_MODEL', '');
    chatCompletionsCreateMock.mockResolvedValue({
      choices: [{ message: { content: lang === 'zh'
        ? '你今天认真完成了评审，也给自己留下了休息的时间。'
        : 'You actually did the thing today, and it counts' } }],
    });
    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();
    await handler({ method: 'POST', body: {
      eventType: 'activity_recorded', eventData: { content: 'Finished the review' },
      userContext: { todayActivities: 1, todayDuration: 45, currentHour: 10,
        recentAnnotations: [], recentMoodMessages: [], todayActivitiesList: [] },
      lang, aiMode: 'zep',
    } } as any, res as any);
    expect(chatCompletionsCreateMock).toHaveBeenCalled();
    for (const [request] of chatCompletionsCreateMock.mock.calls) {
      expect(request).toMatchObject({ model: 'deepseek-flash', thinking: { type: 'disabled' },
        temperature: 1.1, max_tokens: 256 });
    }
    expect(res.statusCode).toBe(200);
    expect(res.payload).toMatchObject({ source: 'ai' });
  }, 10_000);

  it('passes the selected ai mode without reusing a previous response id', async () => {
    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'Wrapped up the design review' },
        userContext: {
          todayActivities: 1,
          todayDuration: 45,
          currentHour: 10,
          recentAnnotations: [],
          recentMoodMessages: [],
          todayActivitiesList: [],
        },
        lang: 'en',
        aiMode: 'zep',
      },
    } as any, res as any);

    expect(chatCompletionsCreateMock).toHaveBeenCalledTimes(1);

    const request = chatCompletionsCreateMock.mock.calls[0][0];
    expect(request.thinking).toEqual({ type: 'disabled' });
    expect(request.messages[0].content).toContain('You are Zep');
    expect(request.messages[1].content).not.toContain('Current holiday:');
    expect(request.messages[1].content).toContain('Season: unknown');
    expect(request.messages[1].content).toContain('Weather: unknown, unknown');
    expect(request.messages[1].content).toContain('Character current state:');
    expect(request).not.toHaveProperty('previous_response_id');
    expect(res.statusCode).toBe(200);
    for (const key of ['debugAiMode', 'debugPromptPackage', 'debugCharacterState']) {
      expect(res.payload).not.toHaveProperty(key);
    }
    expect((res.payload as { source?: string }).source).toBe('ai');
  }, 10_000);

  it('rewrites when generated annotation is too similar to recent ones', async () => {
    chatCompletionsCreateMock
      .mockResolvedValueOnce({
        id: 'resp_initial',
        choices: [{ message: { content: 'You actually did the thing today, and it counts ✨' } }],
        usage: {
          prompt_cache_hits: 0,
          prompt_cache_misses: 1,
        },
      })
      .mockResolvedValueOnce({
        id: 'resp_rewrite',
        choices: [{ message: { content: 'You turned this page into a tiny trip, and your mind got fresh air 🌊' } }],
        usage: {
          prompt_cache_hits: 0,
          prompt_cache_misses: 1,
        },
      });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'Read a novel for a while' },
        userContext: {
          todayActivities: 2,
          todayDuration: 80,
          currentHour: 20,
          recentAnnotations: ['You actually did the thing today, and it counts ✨'],
          recentMoodMessages: [],
          todayActivitiesList: [{ content: 'Read a novel', completed: false }],
        },
        lang: 'en',
        aiMode: 'zep',
      },
    } as any, res as any);

    expect(chatCompletionsCreateMock).toHaveBeenCalledTimes(2);

    const rewriteRequest = chatCompletionsCreateMock.mock.calls[1][0];
    expect(rewriteRequest.messages[1].content).toContain('Draft to avoid:');
    expect(rewriteRequest.messages[1].content).toContain('Recent annotations:');

    expect(res.statusCode).toBe(200);
    expect((res.payload as { content?: string }).content).toContain('tiny trip');
    expect((res.payload as { source?: string }).source).toBe('ai');
  });

  it('parses v2 suggestion JSON when allowSuggestion is true', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_v2',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Take a short walk to reset your focus 🌿","suggestion":{"type":"activity","actionLabel":"Go walk","activityName":"walk"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'idle_detected',
        eventData: { content: 'No activity for 2 hours' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [],
          recentMoodMessages: [],
          allowSuggestion: true,
        },
        lang: 'en',
        aiMode: 'zep',
      },
    } as any, res as any);

    expect(res.statusCode).toBe(200);
    expect((res.payload as { suggestion?: { type: string } }).suggestion?.type).toBe('activity');
    expect((res.payload as { displayDuration?: number }).displayDuration).toBe(15000);
  });

  it('parses legacy suggestion JSON message format', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_legacy',
      choices: [{ message: { content: '{"message":"This todo is almost due, do it now ✅","type":"todo","todoId":"todo-123","todoTitle":"run 20 minutes","actionLabel":"Go run"}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'scrolling social media' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{ id: 'todo-123', title: 'run 20 minutes' }],
          recentMoodMessages: [],
          allowSuggestion: true,
        },
        lang: 'en',
        aiMode: 'zep',
      },
    } as any, res as any);

    expect(res.statusCode).toBe(200);
    expect((res.payload as { suggestion?: { type: string; todoId?: string } }).suggestion?.type).toBe('todo');
    expect((res.payload as { suggestion?: { todoId?: string } }).suggestion?.todoId).toBe('todo-123');
  });

  it('forces suggestion output when forceSuggestion is true', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_forced',
      choices: [{ message: { content: 'Take a tiny break and restart 🌿' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'working nonstop' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{ id: 'todo-xyz', title: 'drink water' }],
          allowSuggestion: false,
          forceSuggestion: true,
        },
        lang: 'en',
        aiMode: 'van',
      },
    } as any, res as any);

    expect(res.statusCode).toBe(200);
    expect((res.payload as { suggestion?: { type?: string } }).suggestion?.type).toBeTruthy();
    expect((res.payload as { displayDuration?: number }).displayDuration).toBe(15000);
    expect((res.payload as { content?: string }).content).toContain('drink water');
    expect((res.payload as { source?: string }).source).toBe('default');

    const request = chatCompletionsCreateMock.mock.calls[0][0];
    expect(request.messages[0].content).toContain('Suggestion mode');
    expect(request.messages[0].content).toContain('Output exactly one valid JSON object');
  });

  it('accepts todo suggestion when todoId resolves even if model todoTitle differs', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_conflict',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Start washing clothes now 🌿","suggestion":{"type":"todo","actionLabel":"Go now","todoId":"todo-book","todoTitle":"wash clothes"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'working nonstop' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{ id: 'todo-book', title: 'read book' }],
          allowSuggestion: false,
          forceSuggestion: true,
        },
        lang: 'en',
        aiMode: 'van',
      },
    } as any, res as any);

    expect(res.statusCode).toBe(200);
    expect((res.payload as { content?: string }).content).toContain('Start washing clothes now');
    expect((res.payload as { suggestion?: { todoId?: string; todoTitle?: string } }).suggestion?.todoId).toBe('todo-book');
    expect((res.payload as { suggestion?: { todoTitle?: string } }).suggestion?.todoTitle).toBe('read book');
    expect((res.payload as { source?: string }).source).toBe('ai');
  });

  it('does not fallback to another todo in allowSuggestion mode when todo target is invalid', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_allow_invalid',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Try washing clothes now 🌿","suggestion":{"type":"todo","actionLabel":"Go now","todoId":"todo-missing","todoTitle":"wash clothes"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'working nonstop' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{ id: 'todo-book', title: 'read book' }],
          allowSuggestion: true,
          forceSuggestion: false,
        },
        lang: 'en',
        aiMode: 'van',
      },
    } as any, res as any);

    expect(res.statusCode).toBe(200);
    expect((res.payload as { content?: string }).content).toContain('Try washing clothes now');
    expect((res.payload as { suggestion?: unknown }).suggestion).toBeUndefined();
    expect((res.payload as { source?: string }).source).toBe('ai');
  });

  it('pre-decomposes stale todo before returning suggestion', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.deepseek.com')) {
        return {
          ok: true,
          json: async () => ({
            choices: [{ message: { content: '{"steps":[{"title":"Collect requirements","durationMinutes":20},{"title":"Draft outline","durationMinutes":30},{"title":"Review and finalize","durationMinutes":25}]}' } }],
          }),
        } as Response;
      }
      return {
        ok: false,
        status: 503,
        text: async () => 'unexpected upstream',
      } as Response;
    });
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_stale',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Try this todo now 🌿","suggestion":{"type":"todo","actionLabel":"Go now","todoId":"todo-stale","todoTitle":"Prepare project brief"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });
    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'still procrastinating' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{
            id: 'todo-stale',
            title: 'Prepare project brief',
            ageDays: 5,
          }],
          recentMoodMessages: [],
          allowSuggestion: true,
        },
        lang: 'en',
      },
    } as any, res as any);

    const suggestion = (res.payload as { suggestion?: Record<string, unknown> }).suggestion;
    expect(fetchSpy).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(suggestion?.decomposeReady).toBe(true);
    expect(suggestion?.decomposeSourceTodoId).toBe('todo-stale');
    expect((suggestion?.decomposeSteps as Array<{ title: string }>)[0]?.title).toBe('Collect requirements');
    expect((suggestion?.actionLabel as string)).toBe('Start step 1');
    fetchSpy.mockRestore();
  });

  it('pre-decomposes stale todo when ageDays is missing but createdAt is old string', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.deepseek.com')) {
        return {
          ok: true,
          json: async () => ({
            choices: [{ message: { content: '{"steps":[{"title":"Collect requirements","durationMinutes":20},{"title":"Draft outline","durationMinutes":30},{"title":"Review and finalize","durationMinutes":25}]}' } }],
          }),
        } as Response;
      }
      return {
        ok: false,
        status: 503,
        text: async () => 'mocked provider fetch',
      } as Response;
    });
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_suggestion_stale_created_at',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Try this todo now 🌿","suggestion":{"type":"todo","actionLabel":"Go now","todoId":"todo-old-string","todoTitle":"Prepare project brief"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });
    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();
    const oldCreatedAt = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'still procrastinating' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{
            id: 'todo-old-string',
            title: 'Prepare project brief',
            createdAt: oldCreatedAt,
          }],
          recentMoodMessages: [],
          allowSuggestion: true,
        },
        lang: 'en',
      },
    } as any, res as any);

    const suggestion = (res.payload as { suggestion?: Record<string, unknown> }).suggestion;
    expect(fetchSpy).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(suggestion?.decomposeReady).toBe(true);
    expect(suggestion?.decomposeSourceTodoId).toBe('todo-old-string');
    fetchSpy.mockRestore();
  });

  it('injects two-star reward fields for recovery nudge suggestions', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_recovery',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Let\'s restart gently today ⭐","suggestion":{"type":"todo","actionLabel":"Start now","todoId":"todo-1","todoTitle":"Run 20 minutes"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'opened app again' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{ id: 'todo-1', title: 'Run 20 minutes' }],
          allowSuggestion: true,
          forceSuggestion: true,
          recoveryNudge: {
            key: 'recurring:tpl-1:miss1d',
            reason: 'bottle_missed_3_days',
            rewardStars: 2,
            todoId: 'todo-1',
            todoTitle: 'Run 20 minutes',
            bottleId: 'bottle-1',
          },
        },
        lang: 'en',
        aiMode: 'van',
      },
    } as any, res as any);

    const suggestion = (res.payload as { suggestion?: Record<string, unknown> }).suggestion;
    expect(res.statusCode).toBe(200);
    expect(suggestion?.rewardStars).toBe(2);
    expect(suggestion?.rewardBottleId).toBe('bottle-1');
    expect(suggestion?.recoveryKey).toBe('recurring:tpl-1:miss1d');
  });

  it('keeps recovery suggestion target aligned even if model returns unrelated activity', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_recovery_mismatch',
      choices: [{ message: { content: '{"mode":"suggestion","content":"Normally one star, but today if you recover coding you get two stars ⭐","suggestion":{"type":"activity","actionLabel":"Go organize album","activityName":"organize album"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'opened app again' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [
            { id: 'todo-coding', title: 'Finish coding task' },
            { id: 'todo-album', title: 'Organize album' },
          ],
          allowSuggestion: true,
          forceSuggestion: true,
          recoveryNudge: {
            key: 'bottle:1:miss3d',
            reason: 'bottle_missed_3_days',
            rewardStars: 2,
            todoId: 'todo-coding',
            todoTitle: 'Finish coding task',
            bottleId: 'bottle-1',
          },
        },
        lang: 'en',
        aiMode: 'van',
      },
    } as any, res as any);

    const payload = res.payload as { content: string; suggestion?: Record<string, unknown> };
    expect(res.statusCode).toBe(200);
    expect(payload.content).toContain('one star');
    expect(payload.content).toContain('two stars');
    expect(payload.suggestion?.type).toBe('todo');
    expect(payload.suggestion?.todoId).toBe('todo-coding');
    expect(payload.suggestion?.todoTitle).toBe('Finish coding task');
    expect(payload.suggestion?.rewardStars).toBe(2);
    expect(payload.suggestion?.recoveryKey).toBe('bottle:1:miss3d');
  });

  it('falls back to recovery copy when model misses one-vs-two star contrast', async () => {
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_recovery_bad_copy',
      choices: [{ message: { content: '{"mode":"suggestion","content":"You can do it today ⭐","suggestion":{"type":"todo","actionLabel":"Start now","todoId":"todo-1","todoTitle":"Run"}}' } }],
      usage: {
        prompt_cache_hits: 0,
        prompt_cache_misses: 1,
      },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'opened app again' },
        userContext: {
          todayActivitiesList: [],
          pendingTodos: [{ id: 'todo-1', title: 'Run' }],
          allowSuggestion: true,
          forceSuggestion: true,
          recoveryNudge: {
            key: 'bottle:2:miss3d',
            reason: 'bottle_missed_3_days',
            rewardStars: 2,
            todoId: 'todo-1',
            todoTitle: 'Run',
          },
        },
        lang: 'en',
        aiMode: 'van',
      },
    } as any, res as any);

    const payload = res.payload as { content: string; suggestion?: Record<string, unknown> };
    expect(res.statusCode).toBe(200);
    expect(payload.content).toContain('one star');
    expect(payload.content).toContain('two stars');
    expect(payload.suggestion?.todoId).toBe('todo-1');
    expect(payload.suggestion?.rewardStars).toBe(2);
  });

  it('disables character state injection when server switch is off', async () => {
    process.env.ANNOTATION_CHARACTER_STATE_ENABLED = 'false';
    chatCompletionsCreateMock.mockResolvedValueOnce({
      id: 'resp_switch_off',
      choices: [{ message: { content: 'Short note 🌿' } }],
      usage: { prompt_cache_hits: 0, prompt_cache_misses: 1 },
    });

    const { default: handler } = await import('./annotation-handler');
    const res = createResponseMock();

    await handler({
      method: 'POST',
      body: {
        eventType: 'activity_recorded',
        eventData: { content: 'test event' },
        userContext: {
          todayActivitiesList: [],
          recentMoodMessages: [],
          characterStateText: 'THIS_SHOULD_NOT_APPEAR',
        },
        lang: 'en',
      },
    } as any, res as any);

    const request = chatCompletionsCreateMock.mock.calls[0][0];
    expect(request.messages[1].content).toContain('Character current state:\nnone');
    expect(request.messages[1].content).not.toContain('THIS_SHOULD_NOT_APPEAR');
    expect(res.statusCode).toBe(200);
  });
});
