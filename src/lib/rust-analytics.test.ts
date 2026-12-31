import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countReportHeatmap } from './rust-analytics';

describe('Rust report heatmap', () => {
  it('matches the JavaScript fallback for valid, empty and invalid slots', async () => {
    const { instance } = await WebAssembly.instantiate(readFileSync('public/analytics.wasm'));
    const engine = instance.exports as unknown as NonNullable<Parameters<typeof countReportHeatmap>[1]>;
    for (const slots of [[], [0, 0, 104, 50, -1, 105, 1.5, NaN], Array.from({ length: 10000 }, (_, i) => i % 105)]) {
      expect(countReportHeatmap(slots, engine)).toEqual(countReportHeatmap(slots));
    }
  });
});
