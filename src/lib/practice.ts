// Shared scaffolding for the exercise pages: weak-spot repetition, the chip picker,
// score keeping, feedback and the segmented toggle control.
import { save, store } from "./dom";

export interface ExtraButton { label: string; onClick: () => void; }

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

// ---- score, feedback and toggles ----
export function makeStats(root: HTMLElement, bestKey: string): { record(ok: boolean): void } {
  let score = 0, rounds = 0, streak = 0, best = Number(store(bestKey, "0")) || 0;
  const draw = () => {
    root.innerHTML = `<div class="stat"><small>Score</small><b>${score}/${rounds}</b></div><div class="stat"><small>Reeks</small><b>${streak}</b></div><div class="stat"><small>Beste reeks</small><b>${best}</b></div>`;
  };
  draw();
  return {
    record(ok) {
      rounds++;
      if (ok) { score++; streak++; best = Math.max(best, streak); save(bestKey, String(best)); } else streak = 0;
      draw();
    },
  };
}
/** Shows right/wrong feedback with an explanation, optional extra buttons (e.g. "play what you picked") and a next button inside `fb`. */
export function feedback(fb: HTMLElement, ok: boolean, head: string, explain?: string, onNext?: () => void, extras: ExtraButton[] = []): void {
  fb.innerHTML = "";
  const m = document.createElement("div");
  m.className = "msg";
  m.style.color = ok ? "var(--good)" : "var(--bad)";
  m.textContent = head;
  fb.append(m);
  if (explain) {
    const e = document.createElement("p");
    e.className = "muted";
    e.textContent = explain;
    fb.append(e);
  }
  const bar = document.createElement("div");
  bar.className = "bar";
  extras.forEach((x) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "go sec";
    b.textContent = x.label;
    b.onclick = x.onClick;
    bar.append(b);
  });
  const n = document.createElement("button");
  n.type = "button";
  n.className = "go";
  n.textContent = "Volgende  →";
  n.onclick = onNext;
  bar.append(n);
  fb.append(bar);
  n.focus({ preventScroll: true });
}
/** Marks option buttons (data-v) after an answer. */
export function markOptions(box: HTMLElement, correct: string | number, picked: string | number | null): void {
  ([...box.children] as HTMLButtonElement[]).forEach((b) => {
    b.disabled = true;
    if (b.dataset.v === String(correct)) b.classList.add("right");
    else if (b.dataset.v === String(picked)) b.classList.add("wrong");
  });
}
export function seg(box: HTMLElement, value: string, fn: (v: string) => void): void {
  const sync = (v: string): void => box.querySelectorAll<HTMLElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  box.querySelectorAll("button").forEach((b) => {
    b.onclick = () => { sync(b.dataset.v); fn(b.dataset.v); };
  });
  sync(value);
}
