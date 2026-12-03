// DOC-DEPS: api/README.md
import type { User } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import { isLiveInputAdminUser } from './supabase-request-auth.js';
import { isTelemetryAdmin } from '../features/telemetry/isTelemetryAdmin.js';

it('requires trusted roles for telemetry report access and navigation', () => {
  const user: User = { id: 'test-user', aud: 'authenticated', created_at: '',
    app_metadata: {}, user_metadata: { role: 'admin', roles: ['staff'] } };
  for (const check of [isLiveInputAdminUser, isTelemetryAdmin]) {
    expect(check(user)).toBe(false);
    expect(check({ ...user, app_metadata: { roles: ['staff'] } })).toBe(true);
  }
});
