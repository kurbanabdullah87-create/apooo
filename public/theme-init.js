(() => {
  try {
    const root = document.documentElement;
    const saved = localStorage.getItem("app_theme") || localStorage.getItem("saha-app-mode");
    const theme = ["atolye", "atolye-acik", "obsidian", "emerald", "soft-light"].includes(saved || "") ? saved : "obsidian";
    root.dataset.appTheme = theme;
    root.dataset.appMode = theme === "soft-light" || theme === "atolye-acik" ? "light" : "dark";
    root.classList.toggle("dark", root.dataset.appMode === "dark");
  } catch { /* Storage can be unavailable during startup. */ }
})();
