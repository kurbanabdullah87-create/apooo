import { RATE_WASM } from "./rate-math-wasm";

let kernel: Promise<((base: number, quote: number) => number) | null> | undefined;

export async function crossRate(base: number, quote: number): Promise<number> {
  kernel ??= (async () => {
    try {
      const bytes = Uint8Array.from(atob(RATE_WASM), (c) => c.charCodeAt(0));
      const { instance } = await WebAssembly.instantiate(bytes);
      const fn = instance.exports.cross_rate;
      return typeof fn === "function" ? (fn as (a: number, b: number) => number) : null;
    } catch { return null; }
  })();
  const fn = await kernel;
  if (fn) return fn(base, quote);
  const rate = quote / base;
  return Number.isFinite(base) && Number.isFinite(quote) && base > 0 && quote > 0 &&
    Number.isFinite(rate) && rate > 0 ? rate : 0;
}
