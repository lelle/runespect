// jsdom's window.postMessage delivers with `event.source` null; a browser sets it to the sending
// window, and the agent only hears its own window. Same clone, same task boundary, real source.
if (typeof window !== 'undefined') {
  window.postMessage = ((message: unknown) => {
    const data = structuredClone(message);
    setTimeout(
      () => window.dispatchEvent(new MessageEvent('message', { data, source: window })),
      0,
    );
  }) as typeof window.postMessage;
}

// jsdom has no Popover API; the panel's menus are popovers. Loaded only where it is missing.
// jsdom's own stylesheet hides every [popover] that does not match :popover-open, which none can
// without the API, so an open one (the polyfill's class) is shown here, or nothing in it takes focus.
if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
  await import('@oddbird/popover-polyfill');
  const shown = document.createElement('style');
  shown.textContent = '[popover].\\:popover-open { display: block; }';
  document.head.append(shown);
}

export {};
