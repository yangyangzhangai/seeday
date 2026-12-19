// DOC-DEPS: src/features/chat/README.md -> ios/App/App/AppDelegate.swift
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

const Keyboard = registerPlugin<{
  addListener(
    event: 'keyboardHeightChanged',
    listener: (event: { height: number }) => void,
  ): Promise<PluginListenerHandle>;
  hide(): Promise<void>;
}>('SeedayKeyboard');

const KEYBOARD_CLASS = 'keyboard-open';
const KEYBOARD_HEIGHT_VAR = '--keyboard-height';

function setKeyboardHeight(height: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty(KEYBOARD_HEIGHT_VAR, `${Math.max(0, Math.round(height))}px`);
}

// Scroll the currently focused input above the keyboard in its nearest scrollable ancestor.
// Skips elements handled by the fixed CSS-var approach (chat input bar).
function scrollFocusedInputAboveKeyboard(keyboardHeight: number): number {
  const focused = document.activeElement;
  return window.setTimeout(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el !== focused || el === document.body || el.closest('[data-chat-input-box]')) return;

    const rect = el.getBoundingClientRect();
    const safeBottom = window.innerHeight - keyboardHeight - 16;
    if (rect.bottom <= safeBottom) return;

    let scrollable: HTMLElement | null = el.parentElement;
    while (scrollable && scrollable !== document.body) {
      const { overflowY } = window.getComputedStyle(scrollable);
      if (overflowY === 'auto' || overflowY === 'scroll') break;
      scrollable = scrollable.parentElement;
    }

    if (scrollable && scrollable !== document.body) {
      scrollable.scrollTop += rect.bottom - safeBottom;
    }
  }, 150);
}

// WebKit can pan the root after focus even though the chat dock already follows UIKit.
// Leave the timeline and any other independently scrolling content untouched.
function restoreChatViewport(): void {
  if (!document.activeElement?.closest('[data-chat-input-box]')) return;
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
}

export async function setupKeyboardViewportFix(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios' || typeof document === 'undefined') return;

  const root = document.documentElement;
  root.classList.remove(KEYBOARD_CLASS);
  setKeyboardHeight(0);
  let pendingScroll: number | undefined;
  await Keyboard.addListener('keyboardHeightChanged', ({ height }) => {
    window.clearTimeout(pendingScroll);
    const visible = Number.isFinite(height) && height > 0 && height < window.innerHeight;
    root.classList.toggle(KEYBOARD_CLASS, visible);
    setKeyboardHeight(visible ? height : 0);
    if (!visible) {
      pendingScroll = window.setTimeout(() => window.scrollTo(0, 0), 16);
    } else if (document.activeElement?.closest('[data-chat-input-box]')) {
      window.requestAnimationFrame(restoreChatViewport);
    } else {
      pendingScroll = scrollFocusedInputAboveKeyboard(height);
    }
  });
  window.addEventListener('scroll', restoreChatViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', restoreChatViewport);
}

export async function dismissKeyboard(target?: HTMLElement | null): Promise<void> {
  if (typeof document !== 'undefined') {
    const activeElement = document.activeElement as HTMLElement | null;
    const elementToBlur = target ?? activeElement;
    if (elementToBlur && typeof elementToBlur.blur === 'function') {
      elementToBlur.blur();
    }
  }

  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') {
    return;
  }

  await Keyboard.hide().catch(() => {});
}
