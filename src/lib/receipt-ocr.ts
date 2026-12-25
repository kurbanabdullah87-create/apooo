export async function recognizeReceipt(image: HTMLImageElement) {
  const { createWorker } = await import("tesseract.js");
  const base = new URL("/ocr/", window.location.origin).href;
  const worker = await createWorker("tur+eng", 1, {
    workerPath: base + "worker.min.js",
    corePath: base + "tesseract-core-lstm.wasm.js",
    langPath: base,
    workerBlobURL: false,
  });
  try {
    const result = await worker.recognize(image);
    return result.data.text.trim().slice(0, 12000);
  } finally { await worker.terminate(); }
}
