// DOC-DEPS: LLM.md -> docs/SEEDAY_DEV_SPEC.md -> docs/CURRENT_TASK.md
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadEnv } from 'vite';

const iosEnv = loadEnv('ios', process.cwd(), 'VITE_');
const rawApiBase = String(process.env.VITE_API_BASE || iosEnv.VITE_API_BASE || '').trim();

if (!rawApiBase) {
  console.error(
    '[build:ios] Missing VITE_API_BASE. Set it in .env.ios or the build environment.',
  );
  process.exit(1);
}

let normalizedApiBase = rawApiBase.replace(/\/+$/, '');

if (!/^https?:\/\//i.test(normalizedApiBase)) {
  console.error(
    `[build:ios] VITE_API_BASE must be an absolute URL, got: ${rawApiBase}`,
  );
  process.exit(1);
}

// Auto-append /api if the URL looks like a bare domain (no path component beyond /)
// e.g. https://www.seedayapp.com → https://www.seedayapp.com/api
const parsedUrl = new URL(normalizedApiBase);
if (parsedUrl.pathname === '/' || parsedUrl.pathname === '') {
  normalizedApiBase = `${normalizedApiBase}/api`;
  console.warn(
    `[build:ios] VITE_API_BASE looks like a bare domain. Auto-appending /api → ${normalizedApiBase}`,
  );
}

function runStep(args, label, env) {
  const npmExecPath = process.env.npm_execpath;
  const command = npmExecPath ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
  const commandArgs = npmExecPath ? [npmExecPath, ...args] : args;
  const result = spawnSync(command, commandArgs, { stdio: 'inherit', env });
  if (result.error) {
    console.error(`[build:ios] ${label} failed: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const buildEnv = {
  ...process.env,
  VITE_API_BASE: normalizedApiBase,
  VITE_PAYMENT_MODE: 'iap',
};

runStep(['run', 'build', '--', '--mode', 'ios'], 'Vite build', buildEnv);
runStep(['exec', '--', 'cap', 'copy', 'ios'], 'Capacitor copy', buildEnv);

// Validate the actual assets embedded by Capacitor, including lazy chunks.
const publicDir = 'ios/App/App/public';
const bundle = readdirSync(publicDir, { recursive: true })
  .filter(file => file.endsWith('.js'))
  .map(file => readFileSync(join(publicDir, file), 'utf8')).join('\n');
const excluded = ['telemetry/live-input', 'telemetry/feedback', 'telemetry/user-analytics',
  'telemetry/profile-settings', 'telemetry/ai-annotation', 'telemetry/todo-decompose', 'telemetry_hub_title',
  'ua_title', 'module=feedback', 'SUPABASE_SERVICE_ROLE_KEY', 'LIVE_INPUT_ADMIN_EMAILS', 'DEEPSEEK_API_KEY'];
const required = ['/live-input-telemetry', 'metricsOptIn', 'telemetry_events', 'user_feedback'];
for (const key of excluded) {
  if (bundle.includes(key)) throw new Error('Unexpected iOS admin or server marker: ' + key);
}
for (const key of required) {
  if (!bundle.includes(key)) throw new Error('Missing iOS reporting marker: ' + key);
}
console.info('[build:ios] Dashboard exclusion and reporting markers verified.');
