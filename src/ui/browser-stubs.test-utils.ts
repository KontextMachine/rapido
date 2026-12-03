/**
 * Stubs for the browser APIs that jsdom does not supply. Only the tests use this
 * file, and the build does not include it.
 */

class NoResizeObserver {
  observe(): void {
    // jsdom has no layout, so no element changes its size.
  }
  unobserve(): void {
    // See observe().
  }
  disconnect(): void {
    // See observe().
  }
}

/** Add `matchMedia`, `ResizeObserver` and the pointer capture functions to jsdom. */
export function stubBrowserApis(): void {
  if (typeof window.matchMedia !== "function") {
    window.matchMedia = (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as Partial<MediaQueryList> as MediaQueryList;
  }
  if (typeof globalThis.ResizeObserver !== "function") {
    globalThis.ResizeObserver = NoResizeObserver;
  }
  const proto = Element.prototype as Partial<Element>;
  proto.hasPointerCapture ??= () => false;
  proto.releasePointerCapture ??= () => undefined;
  proto.scrollIntoView ??= () => undefined;
}
