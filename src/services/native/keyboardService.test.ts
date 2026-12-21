// DOC-DEPS: src/features/chat/README.md -> src/services/native/keyboardService.ts
import { afterEach, expect, it, vi } from 'vitest';
import { setupKeyboardViewportFix } from './keyboardService';

const subscribe = vi.hoisted(() => vi.fn());
const restoreViewport = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  registerPlugin: () => ({ addListener: subscribe, restoreViewport }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  subscribe.mockClear();
  restoreViewport.mockClear();
});

async function setup(chat: boolean, deferFrames = false) {
  vi.useFakeTimers();
  const events = new EventTarget();
  const scroller = { scrollTop: 20 };
  const activeElement = {
    closest: () => chat, matches: () => false,
    parentElement: scroller, getBoundingClientRect: () => ({ bottom: 650 }),
  };
  const root = { clientHeight: 800, classList: { remove: vi.fn(), toggle: vi.fn() }, style: { setProperty: vi.fn() } };
  const viewport = new EventTarget();
  vi.stubGlobal('document', { documentElement: root, activeElement });
  vi.stubGlobal('window', {
    innerHeight: 800, scrollX: 30, scrollY: 180, scrollTo: vi.fn(), visualViewport: viewport,
    getComputedStyle: () => ({ overflowY: 'auto' }),
    requestAnimationFrame: (fn: () => void) => deferFrames ? setTimeout(fn, 16) : fn(),
    setTimeout, clearTimeout, addEventListener: events.addEventListener.bind(events),
  });
  await setupKeyboardViewportFix();
  const frame = (height: number) => subscribe.mock.calls[0][1]({ height, viewHeight: 800 });
  return { root, frame, scroller, viewport, events };
}

it('corrects WebKit page drift without scrolling the chat timeline', async () => {
  const { root, frame, scroller } = await setup(true);
  frame(330);
  vi.runAllTimers();
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  expect(restoreViewport).toHaveBeenCalledOnce();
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
  expect(restoreViewport).not.toHaveBeenCalled();
});

it('keeps the dock at the same keyboard edge when layout shrinks then expands', async () => {
  const { root, frame, viewport } = await setup(true);
  frame(330);
  for (const height of [620, 470, 800]) {
    root.clientHeight = height;
    viewport.dispatchEvent(new Event('resize'));
    expect(root.style.setProperty).toHaveBeenLastCalledWith('--keyboard-height', `${height - 470}px`);
  }
  frame(0);
  viewport.dispatchEvent(new Event('scroll'));
  expect(root.style.setProperty).toHaveBeenLastCalledWith('--keyboard-height', '0px');
});

it('restores native drift even when the DOM already reports zero scroll', async () => {
  const { viewport, frame } = await setup(true);
  Object.assign(window, { scrollX: 0, scrollY: 0 });
  frame(300);
  viewport.dispatchEvent(new Event('scroll'));
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(restoreViewport).toHaveBeenCalledTimes(2);
});

it('merges keyboard and viewport events and rechecks focus before moving the page', async () => {
  const { frame, events, viewport, root } = await setup(true, true);
  events.dispatchEvent(new Event('focusin'));
  frame(295);
  viewport.dispatchEvent(new Event('scroll'));
  frame(350);
  vi.advanceTimersByTime(16);
  expect(restoreViewport).toHaveBeenCalledOnce();
  expect(root.style.setProperty).toHaveBeenLastCalledWith('--keyboard-height', '350px');
  viewport.dispatchEvent(new Event('resize'));
  Object.assign(document.activeElement!, { closest: () => null });
  vi.runAllTimers();
  expect(restoreViewport).toHaveBeenCalledOnce();
});

it('does not reopen the dock after a quick dismissal or reset it per keystroke', async () => {
  const { frame, events, root } = await setup(false, true);
  focusDiary(128);
  frame(320);
  vi.advanceTimersByTime(16);
  events.dispatchEvent(new Event('input'));
  vi.advanceTimersByTime(16);
  expect(restoreViewport).toHaveBeenCalledOnce();
  frame(350);
  frame(0);
  vi.runAllTimers();
  expect(root.style.setProperty).toHaveBeenLastCalledWith('--keyboard-height', '0px');
  expect(root.classList.toggle).toHaveBeenLastCalledWith('keyboard-open', false);
});

it('reserves only the overlap of the detail page and leaves the page swipe container alone', async () => {
  const { frame, scroller } = await setup(false);
  const detail = {
    style: { setProperty: vi.fn() }, toggleAttribute: vi.fn(),
    getBoundingClientRect: () => ({ bottom: 704, height: 640 }),
  };
  Object.assign(document.activeElement!, { closest: () => detail, matches: () => true });
  frame(330);
  vi.runAllTimers();
  expect(detail.style.setProperty).toHaveBeenCalledWith('--diary-overlap', '234px');
  expect(detail.toggleAttribute).toHaveBeenCalledWith('data-compact-editor', false);
  frame(480);
  expect(detail.toggleAttribute).toHaveBeenLastCalledWith('data-compact-editor', true);
  frame(330);
  expect(detail.toggleAttribute).toHaveBeenLastCalledWith('data-compact-editor', false);
  expect(scroller.scrollTop).toBe(20);
});

function focusDiary(length: number) {
  const scroller = { scrollTop: 0, getBoundingClientRect: () => ({ top: 80, bottom: 704 }) };
  let height = length;
  const group = {
    style: { setProperty: (_: string, px: string) => { height = Math.min(length, parseFloat(px)); } },
    getBoundingClientRect: () => {
      const top = 540 - scroller.scrollTop;
      return { top, height: height + 40, bottom: top + height + 40 };
    },
  };
  Object.assign(document.activeElement!, {
    parentElement: group, matches: () => true,
    closest: (selector: string) => selector === '[data-diary-detail]' ? null : scroller,
    getBoundingClientRect: () => ({ height }),
  });
  return group;
}

it.each([128, 900])('keeps the diary and save button visible across repeated frames (%i px)', async length => {
  const { frame } = await setup(false);
  const group = focusDiary(length);
  frame(330);
  const first = group.getBoundingClientRect();
  expect(first.top).toBeGreaterThanOrEqual(88);
  expect(first.bottom).toBe(458);
  frame(330);
  vi.runAllTimers();
  expect(group.getBoundingClientRect()).toEqual(first);
});
