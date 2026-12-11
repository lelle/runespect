import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushSync } from 'svelte';
import { helloMessage, PROTOCOL_VERSION } from '@runespect/agent/protocol/internal';
import type { Message } from '@runespect/agent/protocol/internal';
import { afterToggle, mountPanel } from './helpers/panel';

// jsdom has no layout, so the panel's width comes from a ResizeObserver stand-in that reports
// whatever width the test sets.
let width = 0;
class FixedWidthObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(): void {
    this.callback(
      [{ contentRect: { width, height: 400 } } as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', FixedWidthObserver);
});
afterEach(() => vi.unstubAllGlobals());

const hello = (id: string, url: string): Message => ({
  ...helloMessage(PROTOCOL_VERSION, 0, { url, title: url }),
  from: id,
});

const panelAt = (px: number) => {
  width = px;
  return mountPanel();
};
const q = (t: HTMLElement, id: string) => t.querySelector(`[data-testid="${id}"]`) as HTMLElement;
const menuButton = (t: HTMLElement) => q(t, 'runespect-settings');
const menu = (t: HTMLElement) => q(t, 'runespect-settings-menu');

test('wide: the toolbar holds hide, the status chip and the gear', () => {
  const { target, emit } = panelAt(900);
  emit(hello('a', '/cart'));

  expect(q(target, 'runespect-exclude')).toBeTruthy();
  expect(q(target, 'runespect-status').textContent).toBe('Live');
  expect(q(target, 'runespect-source').textContent).toContain('/cart');
  expect(menuButton(target).textContent).toBe('⚙');
  expect(q(target, 'runespect-status-dot')).toBeNull();
});

test('narrow: pick, filter and a status dot stay; the rest waits behind ☰', () => {
  const { target, emit } = panelAt(400);
  emit(hello('a', '/cart'));

  expect(q(target, 'runespect-pick')).toBeTruthy();
  expect(q(target, 'runespect-search')).toBeTruthy();
  expect(q(target, 'runespect-status-dot').title).toContain('Live');
  expect(menuButton(target).textContent).toBe('☰');
  expect(menuButton(target).getAttribute('aria-label')).toBe('Menu');
  expect(q(target, 'runespect-exclude')).toBeNull();
  expect(q(target, 'runespect-status')).toBeNull();
  expect(q(target, 'runespect-source')).toBeNull();
});

test('narrow: ☰ opens status, page, hide and the settings in one menu', () => {
  const { target, emit, click } = panelAt(400);
  emit(hello('a', '/cart'));
  click('[data-testid="runespect-settings"]');

  const m = menu(target);
  expect(q(m, 'runespect-status').textContent).toBe('Live');
  expect(q(m, 'runespect-source').textContent).toContain('/cart');
  expect(q(m, 'runespect-exclude')).toBeTruthy();
  expect(m.querySelector('[data-setting="Flash on update"]')).toBeTruthy();
  expect(m.querySelector('[data-setting="Theme"]')).toBeTruthy();
});

test('narrow: hide typed in the menu is the same filter as the wide toolbar field', () => {
  const { target, click } = panelAt(400);
  click('[data-testid="runespect-settings"]');
  const field = q(menu(target), 'runespect-exclude') as HTMLInputElement;
  field.value = 'Footer';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  flushSync();

  const wide = panelAt(900); // remembered, as the wide field is
  expect((q(wide.target, 'runespect-exclude') as HTMLInputElement).value).toBe('Footer');
});

test('narrow: with several pages, the page row in ☰ opens the page list inside the menu', () => {
  const { target, emit, click } = panelAt(400);
  emit(hello('a', '/cart'));
  emit(hello('b', '/admin'));
  click('[data-testid="runespect-settings"]');
  click('[data-testid="runespect-settings-menu"] [data-testid="runespect-source"]');

  // The menu stays open under the list, so the page row is still there to go back to.
  expect(menu(target)).toBeTruthy();
  expect(menu(target).contains(q(target, 'runespect-sources'))).toBe(true);
});

test('narrow: picking a page from the list in ☰ closes the list and the menu', async () => {
  const { target, emit, click } = panelAt(400);
  emit(hello('a', '/cart'));
  emit(hello('b', '/admin'));
  click('[data-testid="runespect-settings"]');
  click('[data-testid="runespect-settings-menu"] [data-testid="runespect-source"]');
  click('[data-testid="runespect-sources"] [data-source="b"]');
  await afterToggle();

  expect(menu(target)).toBeNull();
  expect(q(target, 'runespect-sources')).toBeNull();
});

test('narrow: the page list opened from ☰ takes focus on the page followed', async () => {
  const { target, emit, click } = panelAt(400);
  emit(hello('a', '/cart'));
  emit(hello('b', '/admin'));
  click('[data-testid="runespect-settings"]');
  click('[data-testid="runespect-settings-menu"] [data-testid="runespect-source"]');
  await afterToggle();

  const current = q(target, 'runespect-sources').querySelector('button.current');
  expect(current).toBeTruthy();
  expect(document.activeElement).toBe(current);
});
