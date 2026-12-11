import { test, expect } from '@playwright/test';
import { RUNE_FAVICON, faviconOf } from './favicon';

declare global {
  interface Window {
    __runespect_tier0?: boolean;
  }
}

// The standalone panel window: <Panel> served by the app's own dev server at /__runespect/, talking
// to the page over Vite's HMR channel. No browser extension involved — the same component, a
// different Transport. See docs/explanation/architecture.md.
//
// Every page here is opened at its own url and the panel is opened *for* that url
// (`/__runespect/?source=…`). The dev server is shared with the other spec files, so anything less
// specific would be a coin flip over which page the panel follows.

test('the panel window renders the app tree over the dev-server channel', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=renders');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=renders');

  await expect(panel.locator('[data-select="Showcase"]').first()).toBeVisible();
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  await expect(panel.locator('[data-testid="runespect-status"]')).toHaveText('Live');
});

test('editing from the panel window changes the app in the other tab', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=edit');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=edit');

  await panel.locator('[data-select="Counter"]').first().click();
  const edit = panel.locator('[data-detail-edit="Counter.count"]').first();
  await expect(edit).toBeVisible();
  await edit.fill('99');
  await edit.dispatchEvent('input');

  await expect(app.locator('#app button', { hasText: '99 / 198' }).first()).toBeVisible();
});

test('the panel window works alongside the page, without an extension', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=alongside');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=alongside');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  // The app keeps its own window.postMessage broadcast for the extension — both consumers at once.
  const tier0 = await app.evaluate(() => window.__runespect_tier0 === true);
  expect(tier0).toBe(true);
});

test('history records what changed, with before and after', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=history');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=history');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  // Drive a real state change in the app, then find it in the panel's history.
  await app.locator('#app button').first().click();

  await panel.locator('[data-tab="history"]').click();
  const commit = panel.locator('[data-commit]').first();
  await expect(commit).toBeVisible();
  await commit.click();
  // The changes live in the detail pane beside the list, the same shape the tree tab has.
  const detail = panel.locator('[data-testid="runespect-history-detail"]');
  await expect(detail.locator('[data-change="Counter.count"]').first()).toBeVisible();
  await expect(detail.locator('[data-change-detail="Counter.count"]')).toContainText('1');
  await expect(detail.locator('[data-change-detail="Counter.count"]')).toContainText('2');
});

// Until a panel opens the agent reads nothing, so the history starts there: what happened before is
// not in it, and what happens after is.
test('history starts when a panel opens', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=backlog&no-overlay');
  await app.locator('#app button').first().click(); // BEFORE any panel exists
  await app.locator('#app button').first().click();

  const panel = await context.newPage();
  await panel.goto(`/__runespect/?source=${encodeURIComponent('/?case=backlog&no-overlay')}`);
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  await panel.locator('[data-tab="history"]').click();
  await expect(panel.locator('[data-commit]')).toHaveCount(0);

  await app.locator('#app button').first().click();
  await expect(panel.locator('[data-commit]')).toHaveCount(1);
  await panel.locator('[data-commit]').first().click();
  const change = panel.locator('[data-change-detail="Counter.count"]');
  await expect(change).toContainText('before 3 after 4'); // it starts at 1, clicked twice before
});

test('clicking a change in history selects that component in the tree', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=crosslink');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=crosslink');
  // History starts when a panel asks: a click before that is in no commit.
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  await app.locator('#app button').first().click();

  await panel.locator('[data-tab="history"]').click();
  await panel.locator('[data-commit]').first().click();
  await panel.locator('[data-change="Counter.count"]').first().click();
  await panel.locator('[data-tab="tree"]').click();

  await expect(panel.locator('.rs-selected')).toBeVisible();
});

// Two tabs of the same app on one dev server: the channel carries both, so the panel names the tab
// it follows and offers the other, and never answers with the wrong page's state.
test('with two app tabs open, the panel names which one it follows and can switch', async ({
  context,
}) => {
  const first = await context.newPage();
  await first.goto('/?case=two-tabs');
  const second = await context.newPage();
  await second.goto('/?case=two-tabs-second');

  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=two-tabs');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  // The chip says which page, not just which tier.
  const source = panel.locator('[data-testid="runespect-source"]');
  await expect(source).toBeVisible();
  const followed = await source.textContent();

  // …and the other tab is offered rather than silently interfering. Not an exact count: other
  // tests run against this same dev server, and their pages are legitimate sources too — which is
  // the very situation the picker exists for. The followed page's tree can arrive before the other
  // tab's hello on a slow machine, and until then there is nothing to choose: the chip is not a
  // button yet.
  await expect(panel.locator('button[data-testid="runespect-source"]')).toBeVisible();
  await source.click();
  const picker = panel.locator('[data-testid="runespect-sources"]');
  await expect(picker).toBeVisible();
  await expect(picker.locator('button', { hasText: 'two-tabs-second' })).toHaveCount(1);

  await picker.locator('button', { hasText: 'two-tabs-second' }).click();
  await expect(source).toContainText('two-tabs-second'); // now following the other tab
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  expect(followed).not.toContain('two-tabs-second'); // it was following the first one before
});

// Every page on the dev server hears every command, so a panel that follows one addresses them;
// otherwise an edit from the panel would change the same component in both open tabs.
test('an edit reaches only the page the panel follows', async ({ context }) => {
  const followed = await context.newPage();
  await followed.goto('/?case=addressed');
  const other = await context.newPage();
  await other.goto('/?case=addressed-other');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=addressed'); // opened for the first tab, not the other one
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  await panel.locator('[data-select="Counter"]').first().click();
  const edit = panel.locator('[data-detail-edit="Counter.count"]').first();
  await edit.fill('77');
  await edit.dispatchEvent('input');

  await expect(followed.locator('#app button', { hasText: '77 / 154' }).first()).toBeVisible();
  await expect(other.locator('#app button', { hasText: '77 / 154' })).toHaveCount(0);
});

// A reload is a new page in the same tab: it says which page it replaces, so the panel stays with
// that tab. Another tab opening at the same url afterwards does not take the panel (before, the
// page heard from last at a url won).
test('a reloaded tab keeps the panel, and a tab opened later at its url does not take it', async ({
  context,
}) => {
  const tab = await context.newPage();
  await tab.goto('/?case=reload');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=reload');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  await tab.reload();
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  const other = await context.newPage();
  await other.goto('/?case=reload');
  await expect(panel.locator('button[data-testid="runespect-source"]')).toBeVisible();
  await panel.locator('[data-select="Counter"]').first().click();
  const edit = panel.locator('[data-detail-edit="Counter.count"]').first();
  await edit.fill('55');
  await edit.dispatchEvent('input');

  await expect(tab.locator('#app button', { hasText: '55 / 110' }).first()).toBeVisible();
  await expect(other.locator('#app button', { hasText: '55 / 110' })).toHaveCount(0);
});

test('a closed tab leaves the list', async ({ context }) => {
  const kept = await context.newPage();
  await kept.goto('/?case=close-kept');
  const closed = await context.newPage();
  await closed.goto('/?case=close-gone');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=close-kept');
  const source = panel.locator('[data-testid="runespect-source"]');
  await expect(panel.locator('button[data-testid="runespect-source"]')).toBeVisible();
  await source.click();
  const picker = panel.locator('[data-testid="runespect-sources"]');
  await expect(picker.locator('button', { hasText: 'close-gone' })).toHaveCount(1);

  await closed.close();

  await expect(picker.locator('button', { hasText: 'close-gone' })).toHaveCount(0);
});

// An app that navigates on the client stays the same page; the panel follows it to its new url, and
// keeps showing its tree.
test('a page that navigates on the client is followed to its new url', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=navigates');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=navigates');
  const source = panel.locator('[data-testid="runespect-source"]');
  await expect(source).toHaveText(/^\/\?case=navigates\b(?!-)/);

  // The url alone, with the title left as it is: only the Navigation API can tell of this one.
  await app.evaluate(() => history.pushState(null, '', '/?case=navigates-moved'));

  await expect(source).toHaveText(/^\/\?case=navigates-moved\b/);
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
});

// A DevTools-sized panel and a long route: the toolbar fits the window, so the panel does not scroll
// sideways and `pick` stays on one line.
test('a long page url does not push the panel wider than its window', async ({ context }) => {
  const route = '/?case=orders-EU-2026-000123-checkout-lines-summary-and-details';
  const app = await context.newPage();
  await app.goto(route);
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 640, height: 600 });
  await panel.goto(`/__runespect/?source=${route}`);
  await expect(panel.locator('[data-testid="runespect-source"]')).toBeVisible();

  const overflow = await panel.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  const pick = await panel.locator('[data-testid="runespect-pick"]').boundingBox();
  const filter = await panel.locator('.toolbar .search').first().boundingBox();
  expect(pick!.height).toBeLessThanOrEqual(filter!.height);
});

test('a value preview that wraps keeps its name on the first line', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=wrapped-preview');
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 420, height: 600 });
  await panel.goto('/__runespect/?source=/?case=wrapped-preview');
  await panel.locator('[data-select="Settings"]').first().click();

  const row = panel.locator('[data-detail-row="Settings.settings"]');
  const name = await row.locator('.rs-sym').boundingBox();
  const preview = await row.locator('.rs-toggle').first().boundingBox();
  expect(preview!.height).toBeGreaterThan(name!.height * 1.5); // it does wrap
  expect(Math.abs(name!.y - preview!.y)).toBeLessThan(name!.height / 2);
});

// State in a .svelte.ts module, edited from the panel the same way as a component's.
test('module state shows under Modules and can be edited from the panel window', async ({
  context,
}) => {
  const app = await context.newPage();
  await app.goto('/?case=module');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=module');
  await expect(panel.locator('[data-select="Modules"]').first()).toBeVisible();

  await panel.locator('[data-select="cart.svelte.ts"]').first().click();
  const code = panel.locator('[data-detail-edit="cart.svelte.ts.coupon.code"]').first();
  await expect(code).toHaveValue('');
  await code.fill('WINTER');
  await code.dispatchEvent('input');

  await expect(app.locator('#app button', { hasText: 'coupon: WINTER' })).toBeVisible();
});

test('the panel window has the rune as its favicon', async ({ context }) => {
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=favicon');
  expect(await faviconOf(panel)).toBe(RUNE_FAVICON);
});

// A file type the panel build starts to emit, and the plugin's table does not know, would go out as
// application/octet-stream and might not load.
test('every file the panel window loads is served with its type', async ({ context }) => {
  const panel = await context.newPage();
  const types: Record<string, string> = {};
  panel.on('response', (response) => {
    if (new URL(response.url()).pathname.startsWith('/__runespect/')) {
      types[response.url()] = response.headers()['content-type'] ?? '';
    }
  });
  await panel.goto('/__runespect/?source=/?case=types');
  await expect(panel.locator('[data-testid="runespect-status"]')).toBeVisible();
  expect(Object.keys(types).length).toBeGreaterThan(1);
  const untyped = Object.entries(types).filter(([, type]) => type === 'application/octet-stream');
  expect(untyped).toEqual([]);
});

// A side-docked DevTools tab is narrow. Below the full-toolbar width (TOOLBAR_FULL_MIN, a 600 px
// toolbar, in packages/ui/src/layout.ts) pick, filter and a status dot stay and the rest moves behind ☰; at and
// above it every field shows its whole placeholder. Nothing may run past the toolbar's edge.
async function toolbarFits(panel: import('@playwright/test').Page) {
  return panel.locator('.toolbar').evaluate((bar) => {
    const edge = bar.getBoundingClientRect().right;
    const overflow = [...bar.children]
      .filter((el) => el.getBoundingClientRect().right > edge + 1)
      .map((el) => el.className);
    const ctx = document.createElement('canvas').getContext('2d')!;
    const clipped = [...bar.querySelectorAll('input')]
      .filter((input) => {
        const style = getComputedStyle(input);
        ctx.font = style.font;
        const inner =
          input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return ctx.measureText(input.placeholder).width > inner + 1;
      })
      .map((input) => input.placeholder);
    return { overflow, clipped };
  });
}

test('a narrow panel keeps pick, filter and a status dot, and moves the rest behind ☰', async ({
  context,
}) => {
  const app = await context.newPage();
  await app.goto('/?case=narrow');
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 400, height: 600 });
  await panel.goto('/__runespect/?source=/?case=narrow');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  await expect(panel.locator('[data-testid="runespect-status-dot"]')).toBeVisible();
  await expect(panel.locator('[data-testid="runespect-exclude"]')).toHaveCount(0);
  expect(await toolbarFits(panel)).toEqual({ overflow: [], clipped: [] });

  await panel.getByRole('button', { name: 'Menu' }).click();
  const menu = panel.locator('[data-testid="runespect-settings-menu"]');
  await expect(menu.locator('[data-testid="runespect-status"]')).toHaveText('Live');
  await expect(menu.locator('[data-testid="runespect-exclude"]')).toBeVisible();
  await expect(menu.locator('[data-setting="Theme"]')).toBeVisible();
});

// Two app tabs, so the page row becomes a button once both have said hello, and a panel of the
// given width following the first.
async function panelOverTwoTabs(
  context: import('@playwright/test').BrowserContext,
  name: string,
  width: number,
) {
  const app = await context.newPage();
  await app.goto(`/?case=${name}`);
  const other = await context.newPage();
  await other.goto(`/?case=${name}-other`);
  const panel = await context.newPage();
  await panel.setViewportSize({ width, height: 600 });
  await panel.goto(`/__runespect/?source=/?case=${name}`);
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  return panel;
}

test('in a narrow panel, the page list opened from ☰ can be used with the keyboard', async ({
  context,
}) => {
  const panel = await panelOverTwoTabs(context, 'narrow-keys', 400);

  await panel.getByRole('button', { name: 'Menu' }).focus();
  await panel.keyboard.press('Enter');
  // Until the other tab's hello arrives there is one page, and the row is not a button yet.
  const page = panel.locator(
    '[data-testid="runespect-settings-menu"] button[data-testid="runespect-source"]',
  );
  await page.focus();
  await panel.keyboard.press('Enter');

  const picker = panel.locator('[data-testid="runespect-sources"]');
  await expect(picker.locator('button.current')).toBeFocused();

  // Other tests' pages are on this dev server too, and the list is in the order pages answered, so
  // the other tab can be some Tabs away in either direction. Each Tab stays in the list.
  const buttons = picker.locator('button');
  const labels = await buttons.allTextContents();
  const from = await buttons.evaluateAll((all) => all.indexOf(document.activeElement as never));
  const to = labels.findIndex((label) => label.includes('narrow-keys-other'));
  for (let i = 0; i < Math.abs(to - from); i++) {
    await panel.keyboard.press(to > from ? 'Tab' : 'Shift+Tab');
    await expect(picker.locator('button:focus')).toHaveCount(1);
  }
  await expect(buttons.nth(to)).toBeFocused();
  await panel.keyboard.press('Enter');

  await panel.getByRole('button', { name: 'Menu' }).click();
  await expect(
    panel.locator('[data-testid="runespect-settings-menu"] [data-testid="runespect-source"]'),
  ).toContainText('narrow-keys-other');
});

test('in a narrow panel, Escape closes the page list, then the menu, giving focus back each time', async ({
  context,
}) => {
  const panel = await panelOverTwoTabs(context, 'narrow-escape', 400);
  const menuButton = panel.getByRole('button', { name: 'Menu' });
  await menuButton.focus();
  await panel.keyboard.press('Enter');
  const menu = panel.locator('[data-testid="runespect-settings-menu"]');
  const page = menu.locator('button[data-testid="runespect-source"]');
  await page.focus();
  await panel.keyboard.press('Enter');
  const picker = panel.locator('[data-testid="runespect-sources"]');
  await expect(picker.locator('button.current')).toBeFocused();

  await panel.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(menu).toBeVisible();
  await expect(page).toBeFocused();

  await panel.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(menuButton).toBeFocused();
});

test('at the full-toolbar width, Escape closes the page list and gives focus back to its chip', async ({
  context,
}) => {
  const panel = await panelOverTwoTabs(context, 'wide-escape', 616);
  const chip = panel.locator('button[data-testid="runespect-source"]');
  await chip.click();
  const picker = panel.locator('[data-testid="runespect-sources"]');
  await expect(picker.locator('button.current')).toBeFocused();

  await panel.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(chip).toBeFocused();
});

test('Escape in an open menu closes it and leaves the search as it was', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=escape-search');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=escape-search');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();
  const search = panel.locator('[data-testid="runespect-search"]');
  await search.fill('Counter');

  const gear = panel.getByTestId('runespect-settings');
  await gear.click();
  const menu = panel.locator('[data-testid="runespect-settings-menu"]');
  await expect(menu).toBeVisible();
  await panel.keyboard.press('Escape');

  await expect(menu).toBeHidden();
  await expect(search).toHaveValue('Counter');
  await expect(gear).toBeFocused();
});

test('a click outside an open menu closes it', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('/?case=click-outside');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=click-outside');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  await panel.getByTestId('runespect-settings').click();
  const menu = panel.locator('[data-testid="runespect-settings-menu"]');
  await expect(menu).toBeVisible();
  await panel.locator('[data-testid="runespect-search"]').click();
  await expect(menu).toBeHidden();
});

test('Escape closes the node menu, keeps the selection and gives focus back to the tree', async ({
  context,
}) => {
  const app = await context.newPage();
  await app.goto('/?case=node-menu-escape');
  const panel = await context.newPage();
  await panel.goto('/__runespect/?source=/?case=node-menu-escape');
  await panel.locator('[data-select="Counter"]').first().click();
  const tree = panel.getByRole('tree');
  await tree.focus();
  await panel.keyboard.press('Shift+F10');
  const menu = panel.getByTestId('runespect-context-menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem').first()).toBeFocused();

  await panel.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(tree).toBeFocused();
  await expect(panel.locator('.rs-selected')).toHaveCount(1);
});

test('at the full-toolbar width every toolbar field shows its whole placeholder', async ({
  context,
}) => {
  const app = await context.newPage();
  await app.goto('/?case=full-toolbar');
  const panel = await context.newPage();
  // A 600 px toolbar inside the panel's 8 px padding on each side.
  await panel.setViewportSize({ width: 616, height: 600 });
  await panel.goto('/__runespect/?source=/?case=full-toolbar');
  await expect(panel.locator('[data-select="Counter"]').first()).toBeVisible();

  await expect(panel.locator('[data-testid="runespect-status"]')).toHaveText('Live');
  await expect(panel.locator('[data-testid="runespect-exclude"]')).toBeVisible();
  expect(await toolbarFits(panel)).toEqual({ overflow: [], clipped: [] });
});
