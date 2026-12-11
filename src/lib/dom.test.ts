import { beforeEach, describe, expect, it } from "vitest";
import { rnd, shuffle, store, save } from "./dom";

describe("dom helpers", () => {
  beforeEach(() => localStorage.clear());

  it("rnd stays inside [0, n)", () => {
    for (let i = 0; i < 200; i++) {
      const r = rnd(7);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(7);
      expect(Number.isInteger(r)).toBe(true);
    }
  });
  it("shuffle keeps every element exactly once", () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8];
    const s = shuffle([...a]);
    expect([...s].sort((x, y) => x - y)).toEqual(a);
  });
  it("store falls back when the key is empty or not allowed", () => {
    expect(store("t-x", "fallback")).toBe("fallback");
    save("t-x", "nope");
    expect(store("t-x", "fallback", ["ok", "other"])).toBe("fallback");
    save("t-x", "ok");
    expect(store("t-x", "fallback", ["ok", "other"])).toBe("ok");
  });
  it("save writes what store reads back", () => {
    save("t-y", "value");
    expect(store("t-y", "fallback")).toBe("value");
  });
});
