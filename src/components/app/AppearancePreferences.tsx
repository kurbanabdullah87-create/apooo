import { useState } from "react";
import {
  getAppearance,
  setAppearance,
  type AppearancePreferences as Preferences,
} from "@/lib/motion";
export function AppearancePreferences({ theme, onThemeChange }: {
  theme: string;
  onThemeChange: (theme: string) => void;
}) {
  const [density, setDensity] = useState(() => localStorage.getItem("saha-density") ?? "normal");
  const [readable, setReadable] = useState(
    () => localStorage.getItem("saha-readable-font") === "true",
  );
  const [reach, toggle] = useState(() => {
    try {
      return localStorage.getItem("saha-bottom-actions") === "true";
    } catch {
      return false;
    }
  });
  const [value, setValue] = useState(getAppearance);
  function change(p: Partial<Preferences>) {
    const next = { ...value, ...p };
    setValue(next);
    setAppearance(next);
  }
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 className="font-semibold">Görünüm & hareket</h2>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Arayüz teması
        <select className="rounded-lg border bg-background px-3 py-2" value={theme} onChange={(event) => onThemeChange(event.target.value)}>
          <option value="atolye">Atölye</option>
          <option value="atolye-acik">Atölye (açık)</option>
          <option value="obsidian">Obsidyen Koyu</option>
          <option value="emerald">Zümrüt Gece</option>
          <option value="soft-light">Yumuşak Açık</option>
        </select>
      </label>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Liste yoğunluğu
        <select
          value={density}
          onChange={(event) => {
            const next = event.target.value;
            setDensity(next);
            document.documentElement.dataset.density = next;
            localStorage.setItem("saha-density", next);
          }}
        >
          <option value="comfortable">Rahat</option>
          <option value="normal">Normal</option>
          <option value="compact">Sıkı</option>
        </select>
      </label>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Büyük ve okunabilir yazı
        <input
          type="checkbox"
          checked={readable}
          onChange={(event) => {
            setReadable(event.target.checked);
            document.documentElement.dataset.readableFont = String(event.target.checked);
            localStorage.setItem("saha-readable-font", String(event.target.checked));
          }}
        />
      </label>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Tek el modu · işlemler altta
        <input
          type="checkbox"
          checked={reach}
          onChange={(e) => {
            toggle(e.target.checked);
            document.documentElement.dataset.reach = String(e.target.checked);
            try {
              localStorage.setItem("saha-bottom-actions", String(e.target.checked));
            } catch {
              /* session only */
            }
          }}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Hareketli arka plan</span>
        <input
          type="checkbox"
          checked={value.aurora}
          onChange={(e) => change({ aurora: e.target.checked })}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Pil tasarrufu</span>
        <input
          type="checkbox"
          checked={value.powerSaving}
          onChange={(e) => change({ powerSaving: e.target.checked })}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>OLED koyu palet</span>
        <input
          type="checkbox"
          checked={value.oled}
          onChange={(e) => change({ oled: e.target.checked })}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Şeffaflığı azalt</span>
        <input
          type="checkbox"
          checked={value.reduceTransparency}
          onChange={(e) => change({ reduceTransparency: e.target.checked })}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Dokunsal geri bildirim</span>
        <select
          className="rounded-lg border bg-background p-2"
          value={value.haptic}
          onChange={(e) => change({ haptic: e.target.value as Preferences["haptic"] })}
        >
          <option value="off">Kapalı</option>
          <option value="light">Hafif</option>
          <option value="normal">Normal</option>
          <option value="strong">Güçlü</option>
        </select>
      </label>
    </section>
  );
}
