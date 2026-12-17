// DOC-DEPS: docs/MEMBERSHIP_SPEC.md -> src/server/apple-notifications.ts
// Operator-only. Explicitly invoke with vite-node after configuring both App Store Connect URLs.
import { AppStoreServerAPIClient, Environment } from '@apple/app-store-server-library';
import { setTimeout as delay } from 'node:timers/promises';
import { appleVerifier } from './apple-notifications.js';

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('missing ' + name);
  return value;
}

async function check() {
  const env = process.argv.at(-1);
  if (env !== 'production' && env !== 'sandbox') throw new Error('choose production or sandbox');
  const bundle = process.env.APPLE_IAP_BUNDLE_ID?.trim() || 'com.seeday.app';
  if (env === 'production') required('APPLE_IAP_APP_ID');
  const client = new AppStoreServerAPIClient(required('APPLE_IAP_PRIVATE_KEY').replace(/\\n/g, '\n'),
    required('APPLE_IAP_KEY_ID'), required('APPLE_IAP_ISSUER_ID'), bundle,
    env === 'production' ? Environment.PRODUCTION : Environment.SANDBOX);
  const { testNotificationToken } = await client.requestTestNotification();
  if (!testNotificationToken) throw new Error('missing test token');
  for (let i = 0; i < 12; i++) {
    await delay(5000);
    const { sendAttempts, signedPayload } = await client.getTestNotificationStatus(testNotificationToken);
    if (!signedPayload || !sendAttempts?.length) continue;
    const result = await appleVerifier(signedPayload, env, bundle).verifyAndDecodeNotification(signedPayload);
    if (result.notificationType !== 'TEST') throw new Error('unexpected event');
    console.info(env, sendAttempts.map(attempt => attempt.sendAttemptResult));
    if (sendAttempts.some(attempt => attempt.sendAttemptResult === 'SUCCESS')) return;
    break;
  }
  throw new Error('no successful delivery');
}

check().catch(error => {
  const reason = error instanceof Error && error.message.startsWith('missing APPLE_IAP_') ? error.message : 'check credentials and delivery status';
  console.error('Apple TEST failed:', reason);
  process.exitCode = 1;
});
