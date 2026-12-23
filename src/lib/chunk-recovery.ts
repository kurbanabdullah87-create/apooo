const CHUNK_RELOAD_KEY = "saha:chunk-reload-attempted";
const CHUNK_ERROR = /failed to fetch dynamically imported module|loading chunk .* failed|chunkloaderror/i;

export function shouldReloadAfterChunkFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (!CHUNK_ERROR.test(message)) return false;
  try {
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY) === "1") return false;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
    return true;
  } catch {
    return false;
  }
}
