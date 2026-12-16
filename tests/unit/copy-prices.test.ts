import { describe, expect, it } from "vitest";

import {
  cleanCopyPrices,
  summarizeCopyPrices,
} from "@/app/components/admin/villa/pricing-calendar/_helpers/copy-prices";

const rows = [
  { start_date: "2027-07-01", end_date: "2027-07-31", price: 9000, currency: "TRY", minimum_stay_nights: 7 },
  { start_date: "2027-06-01", end_date: "2027-06-30", price: 7000, currency: "TRY" },
  { start_date: "", end_date: "2027-08-31", price: 5000, currency: "TRY" },
  { start_date: "2027-09-01", end_date: "2027-09-30", price: 0, currency: "TRY" },
];

describe("fiyat kopyalama", () => {
  it("boş tarihli ve 0 fiyatlı dönemleri atar, tarihe göre sıralar, min geceyi korur", () => {
    const out = cleanCopyPrices(rows);
    expect(out.map((r) => r.start_date)).toEqual(["2027-06-01", "2027-07-01"]);
    expect(out[0].minimum_stay_nights).toBeNull();
    expect(out[1].minimum_stay_nights).toBe(7);
  });

  it("önizleme özeti", () => {
    const s = summarizeCopyPrices(rows, "TRY");
    expect(s).toMatchObject({
      count: 2,
      firstDate: "2027-06-01",
      lastDate: "2027-07-31",
      minPrice: 7000,
      maxPrice: 9000,
      currencies: ["TRY"],
      currencyMismatch: false,
    });
  });

  it("para birimi farkını işaretler", () => {
    expect(summarizeCopyPrices(rows, "EUR").currencyMismatch).toBe(true);
    expect(summarizeCopyPrices(rows, null).currencyMismatch).toBe(false);
  });

  it("fiyatsız kaynak", () => {
    expect(summarizeCopyPrices([], "TRY").count).toBe(0);
  });
});
