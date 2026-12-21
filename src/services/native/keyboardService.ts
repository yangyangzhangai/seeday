// DOC-DEPS: src/features/chat/README.md -> ios/App/App/AppDelegate.swift
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

interface KeyboardFrame { height: number; viewHeight?: number }

const Keyboard = registerPlugin<{
  addListener(
    event: 'keyboardHeightChanged',
    listener: (event: KeyboardFrame) => void,
  ): Promise<PluginListenerHandle>;
  hide(): Promise<void>;
  restoreViewport(): Promise<void>;
}>('SeedayKeyboard');

const KEYBOARD_CLASS = 'keyboard-open';
const KEYBOARD_HEIGHT_VAR = '--keyboard-height';

function setKeyboardHeight(height: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty(KEYBOARD_HEIGHT_VAR, `${Math.max(0, Math.round(height))}px`);
}

const MANAGED_INPUT = '[data-chat-input-box], [data-diary-editor]';

// The native overlap is measured from the full WebView bottom. Only subtract
// the part still covering the layout if WebKit has already reduced its height.
function keyboardInset({ height, viewHeight }: KeyboardFrame): number {
  const layout = document.documentElement.clientHeight || window.innerHeight;
  const full = viewHeight && Number.isFinite(viewHeight) ? viewHeight : layout;
  if (!Number.isFinite(height) || height <= 0 || height >= full) return 0;
  return Math.max(0, height - Math.max(0, full - layout));
}

// Ordinary forms use their nearest scroll container.
function scrollFocusedInputAboveKeyboard(keyboardHeight: number): number {
  const focused = document.activeElement;
  return window.setTimeout(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el !== focused || el === document.body || el.closest(MANAGED_INPUT)) return;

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

function fitDiaryEditor(input: Element, bottom: number): void {
  const detail = input.closest<HTMLElement>('[data-diary-detail]');
  if (detail) {
    const bounds = detail.getBoundingClientRect();
    const covered = Math.max(0, bounds.bottom - bottom);
    // The full date header and observation leave too little room for text
    // and the save control on a small phone with a tall keyboard.
    detail.toggleAttribute('data-compact-editor', bounds.height - covered < 300);
    detail.style.setProperty('--diary-overlap', `${covered}px`);
    return;
  }
  const scroller = input.closest<HTMLElement>('[data-diary-scroll]');
  const group = input.parentElement;
  if (!scroller || !group) return;
  const bounds = scroller.getBoundingClientRect();
  const top = bounds.top + 8;
  const limit = Math.min(bounds.bottom, bottom) - 12;
  const controls = group.getBoundingClientRect().height - input.getBoundingClientRect().height;
  group.style.setProperty('--diary-max-height', `${Math.max(44, limit - top - controls)}px`);
  const box = group.getBoundingClientRect();
  if (box.top < top) scroller.scrollTop += box.top - top;
  else if (box.bottom > limit) scroller.scrollTop += Math.min(box.bottom - limit, box.top - top);
}

function restoreEditor(frame: KeyboardFrame, layoutOnly: boolean): void {
  const input = document.activeElement;
  if (!input?.closest(MANAGED_INPUT) || (window.visualViewport?.scale ?? 1) !== 1) return;
  if (!layoutOnly) {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    void Keyboard.restoreViewport().catch(() => {});
  }
  if (frame.height <= 0) return;
  const inset = keyboardInset(frame);
  setKeyboardHeight(inset);
  if (input.matches('[data-diary-editor]')) {
    fitDiaryEditor(input, (document.documentElement.clientHeight || window.innerHeight) - inset);
  }
}

function listenForEditorChanges(current: () => KeyboardFrame) {
  let scheduled = false;
  let needsReset = false;
  const restore = (event?: Event) => {
    if (!document.activeElement?.closest(MANAGED_INPUT)) return;
    const typing = event?.type === 'input';
    if (typing && !document.activeElement.closest('[data-diary-scroll]')) return;
    needsReset ||= !typing;
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(() => {
      scheduled = false;
      const layoutOnly = !needsReset;
      needsReset = false;
      restoreEditor(current(), layoutOnly);
    });
  };
  window.addEventListener('focusin', restore);
  window.addEventListener('input', restore);
  window.addEventListener('scroll', restore, { passive: true });
  window.visualViewport?.addEventListener('resize', restore);
  window.visualViewport?.addEventListener('scroll', restore);
  return restore;
}

export async function setupKeyboardViewportFix(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios' || typeof document === 'undefined') return;

  const root = document.documentElement;
  root.classList.remove(KEYBOARD_CLASS);
  setKeyboardHeight(0);
  let pendingScroll: number | undefined;
  let frame: KeyboardFrame = { height: 0 };
  const restore = listenForEditorChanges(() => frame);
  await Keyboard.addListener('keyboardHeightChanged', (next) => {
    window.clearTimeout(pendingScroll);
    const visible = Number.isFinite(next.height) && next.height > 0 && next.height < (next.viewHeight || window.innerHeight);
    frame = visible ? next : { height: 0 };
    root.classList.toggle(KEYBOARD_CLASS, visible);
    setKeyboardHeight(keyboardInset(frame));
    if (!visible) {
      pendingScroll = window.setTimeout(() => window.scrollTo(0, 0), 16);
    } else if (document.activeElement?.closest(MANAGED_INPUT)) {
      restore();
    } else {
      pendingScroll = scrollFocusedInputAboveKeyboard(keyboardInset(frame));
    }
  });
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
