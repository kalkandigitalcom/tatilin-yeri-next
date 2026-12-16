/* ===============================================================
   🧪 KALKO — CEVAP CÜMLESİ (SAF)
   ===============================================================
   • Yalnız gerçekten tanınan kriterler söylenir (uydurma yok).
   • Tarih sorunu ve filtrelenemeyen istek dürüstçe eklenir.
   • TR / EN / DE sözlük metinleriyle çalışır.
   =============================================================== */
import { describe, it, expect } from "vitest";

import { buildVocabulary } from "@/lib/ai-search/vocabulary";
import { parseNaturalQuery } from "@/lib/ai-search/parse";
import { autoResolve } from "@/lib/ai-search/auto-resolve";
import { ParseResultSchema } from "@/lib/ai-search/schema";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { buildKalkoReply, formatRange } from "@/app/components/kalko/kalko-reply";
import { mouthFor } from "@/app/components/kalko/kalko-voice";

import { LIVE_TAXONOMY } from "./ai-search-live-fixture";

const TODAY = "2026-11-06";
const vocab = buildVocabulary(LIVE_TAXONOMY);
const reply = (q: string, locale: Locale = "tr") => {
  const parsed = ParseResultSchema.parse(parseNaturalQuery(q, vocab, { today: TODAY, locale }));
  const { criteria, hasCriteria } = autoResolve(parsed, vocab);
  return { hasCriteria, ...buildKalkoReply(parsed, criteria, vocab, locale, getDictionary(locale).home.kalko) };
};

describe("Kalko cevabı", () => {
  it("bölge, kişi, tarih ve villa tipini söyler", () => {
    const r = reply("Üzümlü'de 2 kişilik balayı villası arıyorum tarihlerim 20 25 haziran");
    expect(r.hasCriteria).toBe(true);
    expect(r.parts).toHaveLength(4);
    expect(r.parts[1]).toBe("2 kişilik");
    expect(r.parts[2]).toBe(formatRange("2027-06-20", "2027-06-25", "tr"));
    expect(r.text.startsWith("Tamamdır! ")).toBe(true);
    expect(r.text).toContain(r.parts.join(", "));
    expect(r.text).not.toContain("Tarihi tam anlayamadım");
  });

  it("tarih anlaşılmazsa bunu söyler, tarih uydurmaz", () => {
    const r = reply("Üzümlü'de 4 kişilik villa haziranda");
    expect(r.hasCriteria).toBe(true);
    expect(r.parts.some((p) => /Haziran/i.test(p))).toBe(false);
    expect(r.text).toContain(getDictionary("tr").home.kalko.dateNote);
  });

  it.each(["en", "de"] as const)("%s sözlüğüyle çalışır", (locale) => {
    const q = locale === "en" ? "Honeymoon villa in Uzumlu for 2 adults, June 20-25" : "Flitterwochen-Villa in Üzümlü für 2 Personen vom 20. bis 25. Juni";
    const r = reply(q, locale);
    const t = getDictionary(locale).home.kalko;
    expect(r.text.startsWith(t.found.split("{parts}")[0])).toBe(true);
    expect(r.parts).toContain(t.guests.replace("{n}", "2"));
  });
});

describe("Kalko ağız senkronu", () => {
  it("sesli harfte açık, ünsüzde yarı, boşlukta kapalı", () => {
    expect(mouthFor("a")).toBeGreaterThan(mouthFor("k"));
    expect(mouthFor("k")).toBeGreaterThan(mouthFor(" "));
    expect(mouthFor("İ")).toBe(mouthFor("e"));
    expect(mouthFor(undefined)).toBe(mouthFor("."));
  });
});
