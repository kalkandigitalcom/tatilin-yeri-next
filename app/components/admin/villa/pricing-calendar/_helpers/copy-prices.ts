import type { PricingCanvasRange } from "../_types/pricing-calendar";

/* ===============================================================
   🛡️ FİYAT KOPYALAMA — saf yardımcılar
   ===============================================================
   Kopyalanacak dönemleri temizler (boş tarih / 0 fiyat atılır, tarihe
   göre sıralanır) ve önizleme özetini çıkarır. DB veya UI bağımlılığı
   yok → birim testli. */

export function cleanCopyPrices(
  prices: PricingCanvasRange[]
): PricingCanvasRange[] {
  return prices
    .filter((p) => p.start_date && p.end_date && Number(p.price) > 0)
    .map((p) => ({
      start_date: p.start_date,
      end_date: p.end_date,
      price: Number(p.price),
      currency: p.currency || "TRY",
      minimum_stay_nights: p.minimum_stay_nights ?? null,
    }))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}

export type CopyPricesSummary = {
  count: number;
  firstDate: string;
  lastDate: string;
  minPrice: number;
  maxPrice: number;
  currencies: string[];
  currencyMismatch: boolean;
};

export function summarizeCopyPrices(
  prices: PricingCanvasRange[],
  targetCurrency: string | null
): CopyPricesSummary {
  const rows = cleanCopyPrices(prices);
  if (rows.length === 0) {
    return {
      count: 0,
      firstDate: "",
      lastDate: "",
      minPrice: 0,
      maxPrice: 0,
      currencies: [],
      currencyMismatch: false,
    };
  }
  const currencies = [...new Set(rows.map((r) => r.currency || "TRY"))];
  const amounts = rows.map((r) => r.price);
  return {
    count: rows.length,
    firstDate: rows[0].start_date,
    lastDate: rows.reduce(
      (max, r) => (r.end_date > max ? r.end_date : max),
      rows[0].end_date
    ),
    minPrice: Math.min(...amounts),
    maxPrice: Math.max(...amounts),
    currencies,
    currencyMismatch:
      !!targetCurrency && currencies.some((c) => c !== targetCurrency),
  };
}
