(() => {
  window.__sahaBootWatchdog = true;
  let ready = false;
  let overlay;
  let recoveryTimer;
  const retryKey = "saha:chunk-reload-attempted";
  const style = document.createElement("style");
  style.textContent = `
    .saha-boot { position:fixed; inset:0; z-index:2147483647; display:grid; place-items:center;
      padding:24px; box-sizing:border-box; background:#0b171a; color:#e5f4ef;
      font:16px/1.5 system-ui,sans-serif; text-align:center; opacity:1; transition:opacity 180ms ease; }
    .saha-boot-light { background:#f4f6f9; color:#18332e; }
    .saha-boot-inner { width:min(100%,360px); display:grid; justify-items:center; gap:12px; }
    .saha-boot-mark { width:72px; height:72px; display:grid; place-items:center; border-radius:22px;
      background:#173d35; border:1px solid #31705e; animation:saha-boot-arrive 420ms ease both; }
    .saha-boot-mark svg { width:42px; height:42px; }
    .saha-boot h1 { margin:0; font-size:25px; font-weight:650; letter-spacing:-.025em; }
    .saha-boot p { margin:0; font-size:15px; opacity:.78; }
    .saha-boot-progress { width:112px; height:3px; border-radius:9px; overflow:hidden; background:#29453e; }
    .saha-boot-progress::after { content:""; display:block; width:42%; height:100%; border-radius:9px;
      background:#54d5b7; animation:saha-boot-progress 1.4s ease-in-out infinite; }
    .saha-boot button { min-height:48px; padding:0 22px; border:0; border-radius:12px;
      background:#54d5b7; color:#102b24; font:600 16px system-ui,sans-serif; cursor:pointer; }
    @keyframes saha-boot-arrive { from { opacity:0; transform:translateY(6px) scale(.96) } to { opacity:1; transform:none } }
    @keyframes saha-boot-progress { 0% { transform:translateX(-105%) } 100% { transform:translateX(245%) } }
    @media (prefers-reduced-motion:reduce) { .saha-boot, .saha-boot-mark, .saha-boot-progress::after { animation:none; transition:none; } }
  `;
  document.head.append(style);
  function show(failed) {
    if (ready || !document.body) return;
    if (overlay) overlay.remove();
    overlay = document.createElement("main");
    overlay.className = "saha-boot" + (document.documentElement.dataset.appMode === "light" ? " saha-boot-light" : "");
    overlay.setAttribute("role", failed ? "alert" : "status");
    const inner = document.createElement("div");
    inner.className = "saha-boot-inner";
    const mark = document.createElement("div");
    mark.className = "saha-boot-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="#baf3dc" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 12c-5-4-12-5-19-3v27c7-2 14-1 19 3 5-4 12-5 19-3V9c-7-2-14-1-19 3v27"/><path d="M10 17h8m-8 6h8m-8 6h5m15 0v-5m5 5V19m5 10V14"/></svg>';
    const title = document.createElement("h1");
    title.textContent = failed ? "Bağlantı kurulamadı" : "Yevmiyelerim";
    const message = document.createElement("p");
    message.textContent = failed ? (navigator.onLine ? "Sayfa şu anda açılamadı. Yeniden deneyebilirsiniz." : "İnternet bağlantınızı kontrol edip yeniden deneyin.")
      : location.pathname === "/auth" ? "Giriş ekranı hazırlanıyor…" : "Çalışma alanınız hazırlanıyor…";
    inner.append(mark, title, message);
    if (failed) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Yeniden dene";
      button.addEventListener("click", () => { button.disabled = true; location.reload(); });
      inner.append(button);
    } else {
      const progress = document.createElement("div");
      progress.className = "saha-boot-progress";
      progress.setAttribute("aria-hidden", "true");
      inner.append(progress);
    }
    overlay.append(inner);
    document.body.append(overlay);
  }
  function recover() {
    if (ready) return;
    try {
      const previous = Number(sessionStorage.getItem(retryKey));
      if (!previous || Date.now() - previous >= 60000) {
        sessionStorage.setItem(retryKey, String(Date.now()));
        location.reload();
        return;
      }
    } catch { /* Storage may be unavailable. */ }
    show(true);
  }
  function finish() {
    ready = true;
    window.__sahaAppReady = true;
    clearTimeout(recoveryTimer);
    if (overlay) {
      const current = overlay;
      current.style.opacity = "0";
      setTimeout(() => current.remove(), 190);
    }
  }
  window.addEventListener("saha-app-ready", finish, { once: true });
  if (window.__sahaAppReady) finish();
  window.addEventListener("error", event => {
    const target = event.target;
    if (!ready && event instanceof ErrorEvent && /failed to fetch|importing a module|module script|chunkloaderror/i.test(event.message)) {
      clearTimeout(recoveryTimer);
      recoveryTimer = setTimeout(recover, 800);
      return;
    }
    if (ready || !(target instanceof HTMLScriptElement) || !target.src || new URL(target.src).origin !== location.origin) return;
    clearTimeout(recoveryTimer);
    recoveryTimer = setTimeout(recover, 800);
  }, true);
  window.addEventListener("unhandledrejection", event => {
    if (!ready && /failed to fetch|importing a module|module script|chunkloaderror/i.test(String(event.reason?.message ?? event.reason))) {
      clearTimeout(recoveryTimer);
      recoveryTimer = setTimeout(recover, 800);
    }
  });
  setTimeout(() => { if (!ready && !overlay) show(false); }, 700);
  setTimeout(() => { if (!ready && !overlay?.querySelector("button")) recover(); }, 45000);
})();
