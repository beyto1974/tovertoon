// The interval catalogue and its inversion rule, checked against music-theory tables.

import { describe, expect, it } from "vitest";
import { IV, byId, omkering } from "./intervals";

describe("interval omkering", () => {
  it("grote terts keert om naar kleine sext", () => {
    const inv = omkering(byId.g3);
    expect(inv.id).toBe("k6");
    expect(inv.name).toBe("kleine sext");
  });
  it("reine kwart en reine kwint zijn elkaars omkering", () => {
    expect(omkering(byId.r4).id).toBe("r5");
    expect(omkering(byId.r5).id).toBe("r4");
  });
  it("overmatig en verminderd wisselen om", () => {
    expect(omkering(byId.o4).id).toBe("v5");
    expect(omkering(byId.v5).id).toBe("o4");
  });
  it("elk interval en zijn omkering vullen elkaar aan tot een octaaf", () => {
    for (const iv of IV) {
      const inv = omkering(iv);
      expect(inv.size).toBe(9 - iv.size);
      expect(inv.semis).toBe(12 - iv.semis);
      expect(omkering(inv)).toBe(iv); // twee keer omdraaien is het origineel
    }
  });
});
