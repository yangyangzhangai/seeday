// DOC-DEPS: src/features/chat/README.md -> src/services/native/keyboardService.ts
import { afterEach, expect, it, vi } from 'vitest';
import { setupKeyboardViewportFix } from './keyboardService';

const subscribe = vi.hoisted(() => vi.fn());
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  registerPlugin: () => ({ addListener: subscribe }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  subscribe.mockClear();
});

async function setup(chat: boolean) {
  vi.useFakeTimers();
  const scroller = { scrollTop: 20 };
  const activeElement = {
    closest: () => chat, parentElement: scroller, getBoundingClientRect: () => ({ bottom: 650 }),
  };
  const root = { classList: { remove: vi.fn(), toggle: vi.fn() }, style: { setProperty: vi.fn() } };
  vi.stubGlobal('document', { documentElement: root, activeElement });
  vi.stubGlobal('window', {
    innerHeight: 800, scrollX: 30, scrollY: 180, scrollTo: vi.fn(),
    getComputedStyle: () => ({ overflowY: 'auto' }),
    requestAnimationFrame: (fn: () => void) => fn(),
    setTimeout, clearTimeout, addEventListener: vi.fn(),
  });
  await setupKeyboardViewportFix();
  const frame = (height: number) => subscribe.mock.calls[0][1]({ height });
  return { root, frame, scroller };
}

it('corrects WebKit page drift without scrolling the chat timeline', async () => {
  const { root, frame, scroller } = await setup(true);
  frame(330);
  vi.runAllTimers();
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  expect(scroller.scrollTop).toBe(20);
  expect(root.style.setProperty).toHaveBeenLastCalledWith('--keyboard-height', '330px');
  frame(0);
  expect(root.classList.toggle).toHaveBeenLastCalledWith('keyboard-open', false);
});

it('cancels delayed scrolling when the keyboard closes before layout settles', async () => {
  const { frame, scroller } = await setup(false);
  frame(300);
  frame(0);
  vi.runAllTimers();
  expect(scroller.scrollTop).toBe(20);
  frame(300);
  vi.runAllTimers();
  expect(scroller.scrollTop).toBe(186);
});
