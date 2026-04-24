import '@testing-library/jest-dom/vitest';

// polyfill for ResizeObserver used by some libs
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
