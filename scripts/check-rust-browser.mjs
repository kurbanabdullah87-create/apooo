import { chromium, webkit } from 'playwright';

const base = process.argv[2];
if (!base) throw new Error('Pass the application base URL.');
for (const [name, browserType] of Object.entries({ chromium, webkit })) {
  const browser = await browserType.launch();
  try {
    const local = /^https:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(base);
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: local });
    const response = await page.goto(`${base.replace(/\/$/, '')}/auth`, { waitUntil: 'domcontentloaded' });
    if (!response?.ok()) throw new Error(`Auth HTTP ${response?.status()}`);
    const result = await page.evaluate(async () => {
      const response = await fetch('/analytics.wasm');
      if (!response.ok) throw new Error(`Wasm HTTP ${response.status}`);
      const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
      const e = instance.exports;
      const input = e.allocate_words(3), output = e.allocate_words(105);
      try {
        const memory = new Uint32Array(e.memory.buffer);
        memory.set([0, 0, 104], input / 4);
        e.count_heatmap(input, 3, output);
        return [memory[output / 4], memory[output / 4 + 104]];
      } finally {
        e.release_words(input, 3);
        e.release_words(output, 105);
      }
    });
    if (result[0] !== 2 || result[1] !== 1) throw new Error('Unexpected heatmap counts');
    console.log(`${name}: auth 200, CSP-compatible Wasm and counts OK`);
  } finally {
    await browser.close();
  }
}
