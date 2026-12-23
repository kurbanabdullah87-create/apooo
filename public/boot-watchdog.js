(() => {
  window.__sahaBootWatchdog = true;
  const startedAt = Date.now();
  let blankSince;
  let hadContent = false;
  let recovery;

  function showRecovery(reason) {
    if (recovery) return;
    try {
      const entry = {
        kind: reason,
        message: "Uygulama içeriği görüntülenemedi.",
        stack: "",
        date: new Date().toISOString(),
      };
      localStorage.setItem("saha-last-crash", JSON.stringify({ ...entry, events: [entry] }));
    } catch {
      // Recovery must work even when storage is unavailable.
    }

    recovery = document.createElement("main");
    recovery.setAttribute("role", "alert");
    const light = document.documentElement.dataset.appMode === "light";
    Object.assign(recovery.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483647",
      display: "grid",
      placeContent: "center",
      gap: "16px",
      padding: "24px",
      textAlign: "center",
      fontFamily: "system-ui, sans-serif",
      background: light
        ? "#f4f6f9"
        : document.documentElement.dataset.appTheme === "emerald"
          ? "#071610"
          : "#070b14",
      color: light ? "#263142" : "#e8edf5",
    });
    const heading = document.createElement("h1");
    heading.textContent = "Uygulama açılamadı";
    const message = document.createElement("p");
    message.textContent = "Sayfa yüklenemedi. Yeniden deneyebilirsiniz.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Yeniden dene";
    Object.assign(retry.style, {
      padding: "12px 20px",
      border: "0",
      borderRadius: "12px",
      background: "#267253",
      color: "#fff",
      font: "inherit",
      cursor: "pointer",
    });
    retry.addEventListener("click", () => window.location.reload());
    recovery.append(heading, message, retry);
    document.body.append(recovery);
  }

  function check() {
    const root = document.getElementById("root");
    if (!root || !document.body) return;
    const shell = root.querySelector("[data-saha-shell]");
    const main = shell?.querySelector("main.app-workspace");
    const hasContent = shell
      ? Boolean(
          main &&
          (main.textContent?.trim() ||
            main.querySelector("button, input, a[href], [role='status'], [aria-busy='true']")),
        )
      : Boolean(
          root.querySelector("main, [role='main'], [role='status'], button, input, a[href]") ||
          root.textContent?.trim(),
        );
    if (hasContent) {
      hadContent = true;
      blankSince = undefined;
      if (recovery) {
        recovery.remove();
        recovery = undefined;
      }
      return;
    }
    const now = Date.now();
    blankSince ??= now;
    const timeout = hadContent || root.childElementCount > 0 ? 3000 : 6000;
    if (
      now - blankSince >= timeout ||
      (!hadContent && root.childElementCount === 0 && now - startedAt >= 6000)
    ) {
      showRecovery(root.childElementCount ? "blank-content" : "empty-root");
    }
  }

  window.setInterval(check, 1000);
})();
