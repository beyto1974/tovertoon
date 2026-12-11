// Exercise scaffolding: weak-spot repetition, score keeping, feedback and toggles.

import { beforeEach, describe, expect, it } from "vitest";
import { weakTracker, makeStats, feedback, markOptions, seg } from "./practice";

describe("weakTracker", () => {
  beforeEach(() => localStorage.clear());

  it("a miss is remembered and a right answer pays it back", () => {
    const w = weakTracker("wt-test", "#wipe");
    w.track("k3", false);
    expect(w.get()).toEqual({ k3: 2 });
    w.track("k3", false);
    expect(w.get()).toEqual({ k3: 4 });
    w.track("k3", true);
    expect(w.get()).toEqual({ k3: 3 });
  });
  it("clears completely and wipes to an empty record", () => {
    const w = weakTracker("wt-test", "#wipe");
    w.track("k3", false);
    w.clear();
    expect(w.get()).toEqual({});
    expect(localStorage.getItem("wt-test")).toBe(null);
  });
  it("pick always returns an item from the list", () => {
    const w = weakTracker("wt-test", "#wipe");
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
    for (let i = 0; i < 50; i++) {
      expect(items).toContain(w.pick(items, undefined, true));
    }
  });
});

describe("makeStats", () => {
  beforeEach(() => localStorage.clear());

  it("counts score, streak and best, persisting the best", () => {
    const root = document.createElement("div");
    const s = makeStats(root, "ms-best");
    s.record(true);
    s.record(true);
    s.record(false);
    s.record(true);
    const stats = [...root.querySelectorAll(".stat b")].map((b) => b.textContent);
    expect(stats).toEqual(["3/4", "1", "2"]); // score, current streak, best streak
    expect(localStorage.getItem("ms-best")).toBe("2");
  });
});

describe("feedback", () => {
  it("renders head, explanation and a next button that fires onNext", () => {
    const fb = document.createElement("div");
    let next = 0;
    feedback(fb, false, "Bijna.", "Uitleg.", () => next++);
    expect(fb.querySelector(".msg")!.textContent).toBe("Bijna.");
    expect(fb.querySelector("p")!.textContent).toBe("Uitleg.");
    const nextBtn = [...fb.querySelectorAll("button")].find((b) => b.textContent!.includes("Volgende"))!;
    nextBtn.click();
    expect(next).toBe(1);
  });
  it("adds extra buttons before the next button", () => {
    const fb = document.createElement("div");
    let played = 0;
    feedback(fb, true, "Foutloos!", undefined, undefined, [{ label: "▶ Mijn antwoord", onClick: () => played++ }]);
    const buttons = [...fb.querySelectorAll("button")];
    expect(buttons[0].textContent).toBe("▶ Mijn antwoord");
    buttons[0].click();
    expect(played).toBe(1);
  });
});

describe("markOptions and seg", () => {
  it("marks the right and the picked option, disabling all", () => {
    const box = document.createElement("div");
    box.innerHTML = `<button data-v="a">a</button><button data-v="b">b</button><button data-v="c">c</button>`;
    markOptions(box, "b", "c");
    const [a, b, c] = box.querySelectorAll("button");
    expect(a.disabled).toBe(true);
    expect(b.classList.contains("right")).toBe(true);
    expect(c.classList.contains("wrong")).toBe(true);
  });
  it("seg presses the active button and calls back with its value", () => {
    const box = document.createElement("div");
    box.innerHTML = `<button data-v="x">x</button><button data-v="y">y</button>`;
    let got = "";
    seg(box, "x", (v) => (got = v));
    expect(box.querySelector('[data-v="x"]')!.getAttribute("aria-pressed")).toBe("true");
    box.querySelector<HTMLButtonElement>('[data-v="y"]')!.click();
    expect(got).toBe("y");
  });
});
