// names.ts keeps its mode in module state, so every test imports it fresh
// after setting localStorage to the mode under test.

import { beforeEach, describe, expect, it, vi } from "vitest";

const importNames = async () => {
  vi.resetModules();
  return await import("./names");
};

describe("note names", () => {
  beforeEach(() => localStorage.clear());

  it("letters with accidentals become solfège names by default", async () => {
    const { nm } = await importNames();
    expect(nm("F♯")).toBe("Fa♯");
    expect(nm("B♭")).toBe("Si♭");
    expect(nm("C")).toBe("Do");
  });

  it("in ABC mode names stay letters", async () => {
    localStorage.setItem("tt-names", "abc");
    const { nm } = await importNames();
    expect(nm("F♯")).toBe("F♯");
    expect(nm("B♭")).toBe("B♭");
  });

  it("bindNames switches the mode on click and stores the choice", async () => {
    const { nm, bindNames } = await importNames();
    const box = document.createElement("div");
    box.innerHTML = `<button type="button" data-n="do">Do Re Mi</button><button type="button" data-n="abc">ABC</button>`;
    document.body.append(box);
    let changed = 0;
    bindNames(box, () => changed++);
    const abc = box.querySelector<HTMLButtonElement>('[data-n="abc"]')!;
    abc.click();
    expect(changed).toBe(1);
    expect(nm("F♯")).toBe("F♯");
    expect(localStorage.getItem("tt-names")).toBe("abc");
    expect(abc.getAttribute("aria-pressed")).toBe("true");
    box.remove();
  });
});
