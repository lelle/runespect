// Pure split-resize math for <Split>'s draggable divider. Keeping the geometry here
// (no DOM) makes the clamping unit-testable; the component just feeds it the pointer position.

export const SPLIT_MIN = 20;
export const SPLIT_MAX = 80;

// Bound a tree-pane width percentage so neither pane collapses.
export function clampSplit(pct: number): number {
  return Math.max(SPLIT_MIN, Math.min(SPLIT_MAX, pct));
}

// The tree-pane width as a % of the split container, from the pointer's clientX. width <= 0 (e.g.
// an unmeasured container) falls back to the minimum rather than dividing by zero.
export function splitPercent(clientX: number, left: number, width: number): number {
  if (width <= 0) return SPLIT_MIN;
  return clampSplit(((clientX - left) / width) * 100);
}

// The toolbar width at which pick, filter, hide, the status and page chips and the gear all fit with
// whole placeholders. Below it the toolbar keeps pick, filter and a status dot, and the rest moves
// into one menu. Checked against real layout in e2e/panel-window.spec.ts.
export const TOOLBAR_FULL_MIN = 600;

// width 0 means not measured yet (before layout, or jsdom): keep the full toolbar.
export function toolbarCollapsed(width: number): boolean {
  return width > 0 && width < TOOLBAR_FULL_MIN;
}

// Where a popover opened from a button goes: fixed just under it, its right edge on the button's,
// so it grows left into the panel rather than past the window's edge.
export function placeUnder(
  opener: { bottom: number; right: number },
  viewportWidth: number,
): { top: number; right: number } {
  return { top: opener.bottom, right: viewportWidth - opener.right };
}
