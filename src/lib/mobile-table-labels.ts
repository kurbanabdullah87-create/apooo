import { useEffect } from "react";

export function useMobileTableLabels() {
  useEffect(() => {
    const root = document.querySelector("main.app-workspace");
    if (!root) return;
    const media = window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-width: 1023px)");
    let frame = 0;
    const update = () => {
      if (!media.matches) return;
      root.querySelectorAll("table").forEach(table => {
        if (table.getAttribute("role") === "grid") return;
        const header = table.tHead?.rows[table.tHead.rows.length - 1];
        if (!header) return;
        const labels = Array.from(header.cells).flatMap(cell =>
          Array(cell.colSpan).fill(cell.textContent?.trim() || "İşlemler") as string[]);
        table.dataset.mobileCards = "true";
        Array.from(table.tBodies).forEach(body => Array.from(body.rows).forEach(row => {
          let column = 0;
          Array.from(row.cells).forEach(cell => {
            cell.dataset.mobileLabel = labels[column] || "İşlemler";
            column += cell.colSpan;
          });
        }));
      });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
    media.addEventListener("change", schedule);
    schedule();
    return () => { observer.disconnect(); media.removeEventListener("change", schedule); cancelAnimationFrame(frame); };
  }, []);
}
