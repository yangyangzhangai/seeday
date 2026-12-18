import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { supabase } from '../api/supabase';

const DEFAULT_CALLBACK = 'com.seeday.app://auth/callback';
let initialized = false;
let exchanging = false;

export function getNativeAuthRedirectUrl(): string {
  const configured = import.meta.env.VITE_IOS_OAUTH_REDIRECT_URL?.trim();
  if (!configured) return DEFAULT_CALLBACK;
  try {
    return new URL(configured).href;
  } catch {
    return DEFAULT_CALLBACK;
  }
}

export async function handleOAuthCallbackUrl(rawUrl: string): Promise<void> {
  if (exchanging) return;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return;
  }
  const expected = new URL(getNativeAuthRedirectUrl());
  const path = (value: URL) => value.pathname.replace(/\/+$/, '') || '/';
  if (parsed.protocol !== expected.protocol || parsed.host !== expected.host
    || path(parsed) !== path(expected) || parsed.username || parsed.password) return;

  const code = parsed.searchParams.get('code');
  if (!code) return;
  exchanging = true;
  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error && import.meta.env.DEV) console.warn('[mobileAuthBridge] PKCE exchange rejected');
  } finally {
    exchanging = false;
  }
}

export async function setupMobileAuthBridge(): Promise<void> {
  if (initialized || !Capacitor.isNativePlatform()) return;
  initialized = true;
  await App.addListener('appUrlOpen', ({ url }) => {
    void handleOAuthCallbackUrl(url);
  });
  const launch = await App.getLaunchUrl();
  if (launch?.url) await handleOAuthCallbackUrl(launch.url);
}
