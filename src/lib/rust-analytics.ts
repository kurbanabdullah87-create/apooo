type AnalyticsExports = {
  memory: WebAssembly.Memory;
  allocate_words: (length: number) => number;
  release_words: (pointer: number, length: number) => void;
  count_heatmap: (input: number, length: number, output: number) => void;
};

let loading: Promise<AnalyticsExports | null> | undefined;

export function loadRustAnalytics(): Promise<AnalyticsExports | null> {
  if (typeof WebAssembly === 'undefined') return Promise.resolve(null);
  return loading ??= fetch('/analytics.wasm')
    .then(async (response) => {
      if (!response.ok) return null;
      const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
      const exports = instance.exports;
      if (!(exports.memory instanceof WebAssembly.Memory) ||
          typeof exports.allocate_words !== 'function' ||
          typeof exports.release_words !== 'function' ||
          typeof exports.count_heatmap !== 'function') return null;
      return exports as unknown as AnalyticsExports;
    }).catch(() => null);
}

export function countReportHeatmap(slots: number[], engine?: AnalyticsExports | null): number[] {
  const fallback = () => {
    const counts = Array<number>(105).fill(0);
    for (const slot of slots) if (Number.isInteger(slot) && slot >= 0 && slot < 105) counts[slot] = counts[slot]! + 1;
    return counts;
  };
  // Bound allocations and preserve the JavaScript path on unsupported devices.
  if (!engine || slots.length > 1_000_000) return fallback();
  let input = 0;
  let output = 0;
  try {
    input = engine.allocate_words(Math.max(1, slots.length));
    output = engine.allocate_words(105);
    const memory = new Uint32Array(engine.memory.buffer);
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]!;
      memory[input / 4 + i] = Number.isInteger(slot) && slot >= 0 && slot < 105 ? slot : 0xffffffff;
    }
    engine.count_heatmap(input, slots.length, output);
    return Array.from(new Uint32Array(engine.memory.buffer, output, 105));
  } catch {
    return fallback();
  } finally {
    if (output) engine.release_words(output, 105);
    if (input) engine.release_words(input, Math.max(1, slots.length));
  }
}
