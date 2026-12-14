/**
 * jsdom has no canvas drawing, so Chart.js could not start in the tests (and jsdom prints
 * "Not implemented" for every chart). This setup file gives each canvas a 2D context that
 * accepts every call and draws nothing, so the tests can check the chart Chart.js builds.
 */
const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

function fakeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const values: Record<string | symbol, unknown> = { canvas };
  // Properties that were set read back their value; any other name is a method that does nothing.
  const context = new Proxy(values, {
    get: (target, key) => (key in target ? target[key] : () => ({ width: 0 })),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  });
  return context as unknown as CanvasRenderingContext2D;
}

HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
  let context = contexts.get(this);
  if (!context) {
    context = fakeContext(this);
    contexts.set(this, context);
  }
  return context;
} as unknown as typeof HTMLCanvasElement.prototype.getContext;

// Chart.js watches the size of responsive charts; jsdom has no layout, so nothing changes.
globalThis.ResizeObserver ??= class {
  observe(): void {
    // Nothing to watch: sizes never change in jsdom.
  }
  unobserve(): void {
    // Nothing was watched.
  }
  disconnect(): void {
    // Nothing was watched.
  }
};
