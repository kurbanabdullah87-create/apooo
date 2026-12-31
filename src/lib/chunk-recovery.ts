const CHUNK_RELOAD_KEY = "saha:chunk-reload-attempted";
const CHUNK_ERROR = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|unable to preload css|loading chunk .* failed|chunkloaderror/i;
const RELOAD_WINDOW_MS = 60_000;

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return CHUNK_ERROR.test(message);
}

export function claimChunkReload(): boolean {
  try {
    const previous = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY));
    const now = Date.now();
    if (previous > 1 && now - previous < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export function shouldReloadAfterChunkFailure(error: unknown): boolean {
  return isChunkLoadError(error) && claimChunkReload();
}
