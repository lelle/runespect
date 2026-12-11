<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { SettingItem } from './settings';
  import { placeUnder } from './layout';

  // A gear button that opens a dropdown of settings rows (boolean toggles + selects). The host passes
  // `items` and owns their state + persistence; this only presents them. Used in the panel toolbar
  // and overlay header. `footer` holds inert lines (the panel's build identity), set apart from the
  // rows above so it never reads as another setting. A narrow panel shows it as ☰ (`glyph`, `label`)
  // with toolbar controls above the settings: `head` renders those rows and gets `close`.
  let {
    items,
    footer = [],
    glyph = '⚙',
    label = 'Settings',
    head,
  }: {
    items: SettingItem[];
    footer?: string[];
    glyph?: string;
    label?: string;
    head?: Snippet<[close: () => void]>;
  } = $props();

  // A popover: the browser closes it on Escape or a click outside, and gives focus back to the
  // gear. Its rows render only while it is open: from beforetoggle, so they are there when it shows,
  // until toggle, so focus is back on the gear before they go.
  const id = $props.id();
  let open = $state(false);
  let gearEl: HTMLButtonElement;
  let popoverEl: HTMLElement;
  // Fixed under the gear, in the top layer, so no scrolling or clipping ancestor cuts it off.
  let top = $state(0);
  let right = $state(0);

  function onBeforeToggle(e: ToggleEvent): void {
    if (e.newState !== 'open') return;
    ({ top, right } = placeUnder(
      gearEl.getBoundingClientRect(),
      document.documentElement.clientWidth,
    ));
    open = true;
  }
  const close = (): void => popoverEl.hidePopover();
  // The browser's Escape closes it; it goes no further, to the search or the page around the overlay.
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' && open) e.stopPropagation();
  }
</script>

<svelte:window onresize={() => open && close()} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="rs-settings" onkeydown={onKey}>
  <button
    bind:this={gearEl}
    type="button"
    class="gear"
    data-testid="runespect-settings"
    aria-label={label}
    aria-expanded={open}
    popovertarget={id}
  >
    {glyph}
  </button>
  <div
    bind:this={popoverEl}
    {id}
    class="rs-popover"
    popover="auto"
    style="top:{top}px;right:{right}px"
    onbeforetoggle={onBeforeToggle}
    ontoggle={(e) => (open = e.newState === 'open')}
  >
    {#if open}
      <ul class="rs-settings-menu" data-testid="runespect-settings-menu" aria-label={label}>
        {@render head?.(close)}
        {#each items as item (item.label)}
          <li>
            {#if item.kind === 'select'}
              <label>
                {item.label}
                <select
                  data-setting={item.label}
                  value={item.value}
                  onchange={(e) => item.onChange(e.currentTarget.value)}
                >
                  {#each item.options as opt (opt)}
                    <option value={opt}>{opt}</option>
                  {/each}
                </select>
              </label>
            {:else}
              <label>
                <input
                  type="checkbox"
                  data-setting={item.label}
                  checked={item.checked}
                  onchange={(e) => item.onChange(e.currentTarget.checked)}
                />
                {item.label}
              </label>
            {/if}
          </li>
        {/each}
        {#if footer.length}
          <li class="rs-settings-footer" data-testid="runespect-build-info">
            {#each footer as line (line)}
              <div>{line}</div>
            {/each}
          </li>
        {/if}
      </ul>
    {/if}
  </div>
</div>

<style>
  .rs-settings-footer {
    margin-top: 4px;
    padding-top: 4px;
    border-top: 1px solid var(--rs-border-soft);
    color: var(--rs-muted);
    font-size: 11px;
    white-space: nowrap;
  }
  .rs-settings {
    position: relative;
    display: inline-flex;
  }
  .gear {
    background: transparent;
    color: inherit;
    border: 1px solid var(--rs-border);
    cursor: pointer;
    font: inherit;
    padding: 0 6px;
  }
  /* The browser's popover box, reset: it only places the menu. */
  .rs-popover {
    position: fixed;
    inset: auto;
    margin: 2px 0 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
  }
  .rs-settings-menu {
    min-width: 180px;
    margin: 0;
    padding: 4px 0;
    list-style: none;
    background: var(--rs-bg-elev);
    border: 1px solid var(--rs-border);
    border-radius: 4px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
    color: var(--rs-fg);
  }
  .rs-settings-menu label {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 12px;
    cursor: pointer;
    white-space: nowrap;
  }
  .rs-settings-menu label:hover {
    background: var(--rs-accent);
    color: var(--rs-on-accent);
  }
  .rs-settings-menu select {
    margin-left: auto;
    background: var(--rs-bg-elev);
    color: var(--rs-fg);
    border: 1px solid var(--rs-border);
    font: inherit;
  }
</style>
