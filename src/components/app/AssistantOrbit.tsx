import {OrbitDust} from "@/core/OrbitDust";
import { useEffect, useRef, useState, type ComponentType, type PointerEvent } from "react";
import { Sparkles } from "lucide-react";
import type { AssistantScope } from "@/lib/assistant-planning";

type Tab = { id: AssistantScope; label: string; icon: ComponentType<{ className?: string }>; prompts: string[] };

export function AssistantOrbit({ tabs, selected, busy, listening, onSelect, onCommand }: {
  tabs: Tab[]; selected: AssistantScope; busy: boolean; listening: boolean; onSelect: (scope: AssistantScope) => void; onCommand: (prompt: string) => void;
}) {
  const [dragged, setDragged] = useState<AssistantScope | null>(null);
  const pointer = useRef<{ id: AssistantScope; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [menu, setMenu] = useState<AssistantScope | null>(null);
  const clearHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); holdTimer.current = null; };
  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);
  const active = tabs.find((tab) => tab.id === selected);
  function move(event: PointerEvent<HTMLDivElement>) {
    for (const node of event.currentTarget.querySelectorAll<HTMLElement>(".assistant-orbit-node")) {
      const rect = node.getBoundingClientRect();
      const distance = Math.hypot(event.clientX - rect.x - rect.width / 2, event.clientY - rect.y - rect.height / 2);
      node.style.setProperty("--proximity", String(1 + Math.max(0, 1 - distance / 100) * .045));
    }
    const current = pointer.current;
    if (current && Math.hypot(event.clientX - current.x, event.clientY - current.y) > 9) {
      clearHold();
      current.moved = true;
      setDragged(current.id);
      const node = event.currentTarget.querySelector<HTMLElement>(`[data-scope="${current.id}"]`);
      node?.style.setProperty("--drag-x", `${event.clientX - current.x}px`);
      node?.style.setProperty("--drag-y", `${event.clientY - current.y}px`);
    }
  }
  function finish(event: PointerEvent<HTMLDivElement>) {
    clearHold();
    const current = pointer.current;
    if (current?.moved) {
      suppressClick.current = true;
      const core = event.currentTarget.querySelector(".assistant-orbit-core")?.getBoundingClientRect();
      if (core && event.clientX >= core.left && event.clientX <= core.right && event.clientY >= core.top && event.clientY <= core.bottom) onSelect(current.id);
      window.setTimeout(() => { suppressClick.current = false; }, 0);
    }
    pointer.current = null;
    for (const node of event.currentTarget.querySelectorAll<HTMLElement>(".assistant-orbit-node")) {
      node.style.removeProperty("--drag-x"); node.style.removeProperty("--drag-y");
    }
    setDragged(null);
  }
  return <div data-scope={selected} className="assistant-orbit" aria-label="Asistan konu seçimi" onPointerMove={move} onPointerUp={finish}
    onPointerCancel={() => { clearHold(); pointer.current = null; setDragged(null); }}
    onPointerLeave={(event) => { for (const node of event.currentTarget.querySelectorAll<HTMLElement>(".assistant-orbit-node")) node.style.removeProperty("--proximity"); }}>
    <OrbitDust busy={busy} listening={listening}/>
    <div role="status" aria-live="polite" className={`assistant-orbit-core ${listening ? "is-listening" : busy ? "is-busy" : ""}`}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); if (dragged) onSelect(dragged); setDragged(null); }}>
      <Sparkles className="size-5" aria-hidden="true" />
      <span>{listening ? "Dinliyor" : busy ? "İşliyor" : active?.label ?? "Asistan"}</span>
    </div>
    {tabs.map((tab, index) => {
      const angle = (index * 360 / tabs.length - 90) * Math.PI / 180;
      const current = selected === tab.id;
      return <button key={tab.id} type="button" data-scope={tab.id} aria-pressed={current}
        onPointerDown={(event) => { clearHold(); pointer.current = { id: tab.id, x: event.clientX, y: event.clientY, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); holdTimer.current = setTimeout(() => { suppressClick.current = true; setMenu(tab.id); }, 550); }}
        onContextMenu={(event) => { event.preventDefault(); clearHold(); setMenu(tab.id); }}
        onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } onSelect(tab.id); }} className={`assistant-orbit-node ${current ? "is-selected" : ""} ${dragged === tab.id ? "is-dragging" : ""}`}
        style={{ left: `${50 + 37 * Math.cos(angle)}%`, top: `${50 + 38 * Math.sin(angle)}%` }}>
        <tab.icon className="size-4" aria-hidden="true" /><span>{tab.label}</span>
      </button>;
    })}
    {menu && <div className="assistant-orbit-menu" role="group" aria-label="Hızlı komutlar">
      <button type="button" className="text-xs underline" onClick={() => { setMenu(null); suppressClick.current = false; }}>Kapat</button>
      {tabs.find((tab) => tab.id === menu)?.prompts.map((prompt) => <button key={prompt} type="button" onClick={() => { setMenu(null); suppressClick.current = false; onCommand(prompt); }}>{prompt}</button>)}
    </div>}
  </div>;
}
