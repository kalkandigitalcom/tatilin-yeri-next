import { describe, it, expect } from "vitest";
import { maxGuestsForSearch, SEARCH_GUEST_OVERSIZE } from "@/lib/search-guests";

describe("maxGuestsForSearch", () => {
  it("N kişi → N+4 üst sınır", () => {
    expect(SEARCH_GUEST_OVERSIZE).toBe(4);
    expect(maxGuestsForSearch(2)).toBe(6);
    expect(maxGuestsForSearch(4)).toBe(8);
    expect(maxGuestsForSearch(10)).toBe(14);
  });
  it("kişi seçilmemişse sınır yok", () => {
    expect(maxGuestsForSearch(0)).toBeNull();
    expect(maxGuestsForSearch(null)).toBeNull();
    expect(maxGuestsForSearch(undefined)).toBeNull();
    expect(maxGuestsForSearch(NaN)).toBeNull();
  });
});
