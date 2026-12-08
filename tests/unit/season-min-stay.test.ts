import { describe, it, expect } from "vitest";
import {
  resolveMinStayNights,
  normalizeMinStayNights,
} from "@/lib/season-min-stay.helper";

const prices = [
  { start_date: "2027-06-01", end_date: "2027-06-30", minimum_stay_nights: 7 },
  { start_date: "2027-07-01", end_date: "2027-07-31", minimum_stay_nights: null },
  { start_date: "2027-08-01", end_date: "2027-08-31", minimum_stay_nights: 5 },
];

describe("resolveMinStayNights", () => {
  it("giriş günü dönemde → dönemin değeri", () => {
    expect(resolveMinStayNights(prices, "2027-06-10", 3)).toBe(7);
    expect(resolveMinStayNights(prices, "2027-08-31", 3)).toBe(5);
  });
  it("dönem sınırları dahil (start/end)", () => {
    expect(resolveMinStayNights(prices, "2027-06-01", 3)).toBe(7);
    expect(resolveMinStayNights(prices, "2027-06-30", 3)).toBe(7);
  });
  it("dönemde değer yok → villa genel değeri", () => {
    expect(resolveMinStayNights(prices, "2027-07-15", 3)).toBe(3);
    expect(resolveMinStayNights(prices, "2027-07-15", null)).toBeNull();
  });
  it("hiçbir döneme düşmüyor → villa genel değeri", () => {
    expect(resolveMinStayNights(prices, "2027-09-15", 4)).toBe(4);
  });
  it("giriş yok / fiyat yok → villa genel değeri", () => {
    expect(resolveMinStayNights(prices, null, 2)).toBe(2);
    expect(resolveMinStayNights(null, "2027-06-10", 2)).toBe(2);
  });
  it("geçersiz dönem değerleri yok sayılır", () => {
    const bad = [{ start_date: "2027-06-01", end_date: "2027-06-30", minimum_stay_nights: 0 }];
    expect(resolveMinStayNights(bad, "2027-06-10", 3)).toBe(3);
  });
});

describe("normalizeMinStayNights", () => {
  it("pozitif tam sayıya çevirir, değilse null", () => {
    expect(normalizeMinStayNights("5")).toBe(5);
    expect(normalizeMinStayNights(4.7)).toBe(4);
    expect(normalizeMinStayNights("")).toBeNull();
    expect(normalizeMinStayNights(0)).toBeNull();
    expect(normalizeMinStayNights("abc")).toBeNull();
    expect(normalizeMinStayNights(null)).toBeNull();
  });
});
