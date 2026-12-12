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

import { isBelowMinStay } from "@/lib/season-min-stay.helper";

describe("isBelowMinStay (arama elemesi)", () => {
  const ranges = [
    { start_date: "2027-04-01", end_date: "2027-04-30", minimum_stay_nights: 3 },
    { start_date: "2027-05-01", end_date: "2027-05-31", minimum_stay_nights: 4 },
  ];
  it("giriş günü dönemi esas: 30 Nis–3 May (3 gece) → Nisan min 3 → elenmez", () => {
    expect(isBelowMinStay(3, ranges, "2027-04-30", 5)).toBe(false);
  });
  it("1–4 May (3 gece) → Mayıs min 4 → elenir", () => {
    expect(isBelowMinStay(3, ranges, "2027-05-01", null)).toBe(true);
  });
  it("dönem dışı → villa genel değeri", () => {
    expect(isBelowMinStay(3, ranges, "2027-06-12", 5)).toBe(true);
    expect(isBelowMinStay(5, ranges, "2027-06-12", 5)).toBe(false);
  });
  it("minimum yok/1 → elenmez", () => {
    expect(isBelowMinStay(1, [], "2027-06-12", null)).toBe(false);
    expect(isBelowMinStay(1, [], "2027-06-12", 1)).toBe(false);
  });
  it("geçersiz gece sayısı → elenmez", () => {
    expect(isBelowMinStay(0, ranges, "2027-05-01", 4)).toBe(false);
  });
});
