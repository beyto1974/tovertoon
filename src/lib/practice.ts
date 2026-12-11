// Shared scaffolding for the exercise pages: weak-spot repetition and the chip picker.
import { save } from "./music";

export interface WeakApi {
  get(): Record<string, number>;
  pick<T extends { id: string }>(items: T[], ids?: string[], again?: boolean): T;
  track(id: string, ok: boolean): void;
  clear(): void;
  syncWipe(): void;
}

/**
 * Misses come up more often: weight 1 + 3 per open miss; a right answer pays one miss back.
 * The stored misses live in localStorage under `key`; "Wis" clears them and stays disabled while empty.
 */
export function weakTracker(key: string, wipeSel: string): WeakApi {
  let weak: Record<string, number> = {};
  try { const w = JSON.parse(localStorage.getItem(key) || "{}"); if (w && typeof w === "object") weak = w as Record<string, number>; } catch (e) {}
  const syncWipe = () => { const b = document.querySelector(wipeSel) as HTMLButtonElement | null; if (b) b.disabled = !Object.keys(weak).length; };
  return {
    get: () => weak,
    /** Weighted pick from `items` (objects with id), or plain random when repetition is off. */
    pick: <T extends { id: string }>(items: T[], ids?: string[], again?: boolean): T => {
      if (!again) return items[Math.floor(Math.random() * items.length)];
      const ws = items.map((it: T) => 1 + 3 * (weak[it.id] || 0));
      let r = Math.random() * ws.reduce((a: number, b: number) => a + b, 0);
      for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r < 0) return items[i]; }
      return items[items.length - 1];
    },
    track(id: string, ok: boolean): void {
      const w = weak[id] || 0, n = ok ? Math.max(0, w - 1) : Math.min(5, w + 2);
      if (n) weak[id] = n; else delete weak[id];
      save(key, JSON.stringify(weak));
      syncWipe();
    },
    clear() { weak = {}; syncWipe(); try { localStorage.removeItem(key); } catch (e) {} },
    syncWipe,
  };
}

/**
 * Renders the toggle chips of the interval/chord picker and keeps the count up to date.
 * `onchange` runs after every toggle so the page can redraw its question.
 */
export function chipPicker(host: HTMLElement, countEl: HTMLElement, items: { id: string; name: string }[], pick: Set<string>, savePick: () => void, onchange: () => void): void {
  const draw = () => {
    host.innerHTML = "";
    items.forEach((it: { id: string; name: string }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = it.name;
      b.setAttribute("aria-pressed", String(pick.has(it.id)));
      b.onclick = () => {
        if (pick.has(it.id)) { if (pick.size === 1) return; pick.delete(it.id); } else pick.add(it.id);
        savePick();
        draw();
        onchange();
      };
      host.append(b);
    });
    countEl.textContent = `(${pick.size} van ${items.length})`;
  };
  draw();
}
