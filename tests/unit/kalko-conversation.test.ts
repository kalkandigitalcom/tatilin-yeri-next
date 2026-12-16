/* ===============================================================
   🧪 KALKO — SOHBET HAFIZASI + GEÇMİŞ (SAF)
   ===============================================================
   • Yeni mesaj önceki kriterlerin üstüne işlenir (bölge değişir,
     özellik birikir, kişi/tarih güncellenir, olumsuzlama çıkarır).
   • Eksik bilgi sırası: bölge → kişi → tarih.
   • Geçmiş yalnız verilen depolamaya yazılır; bozuk veri atlanır.
   =============================================================== */
import { describe, it, expect } from "vitest";

import { buildVocabulary } from "@/lib/ai-search/vocabulary";
import { parseNaturalQuery } from "@/lib/ai-search/parse";
import { autoResolve } from "@/lib/ai-search/auto-resolve";
import { ParseResultSchema, type ConfirmedCriteria } from "@/lib/ai-search/schema";
import {
  EMPTY_CRITERIA,
  criteriaChips,
  hasAnyCriteria,
  mergeCriteria,
  nextQuestion,
  removeCriterion,
} from "@/app/components/kalko/kalko-conversation";
import {
  HISTORY_KEY,
  MAX_CONVERSATIONS,
  clearHistory,
  loadHistory,
  upsertConversation,
  type KalkoConversation,
} from "@/app/components/kalko/kalko-history";
import { voiceScore } from "@/app/components/kalko/kalko-voice";

import { LIVE_TAXONOMY } from "./ai-search-live-fixture";

const TODAY = "2026-11-06";
const vocab = buildVocabulary(LIVE_TAXONOMY);

function say(prev: ConfirmedCriteria | null, q: string): ConfirmedCriteria {
  const parsed = ParseResultSchema.parse(parseNaturalQuery(q, vocab, { today: TODAY, locale: "tr" }));
  const { criteria } = autoResolve(parsed, vocab);
  return mergeCriteria(prev, criteria, parsed, vocab);
}

describe("Kalko sohbet hafızası", () => {
  it("özellik eklenir, bölge ve kişi korunur", () => {
    const a = say(null, "Üzümlü'de 6 kişilik villa");
    const b = say(a, "jakuzili olsun");
    expect(b.regionIds).toEqual(a.regionIds);
    expect(b.guests).toBe(6);
    expect(b.featureIds.length + (b.typeIds?.length ?? 0)).toBeGreaterThan(a.featureIds.length + (a.typeIds?.length ?? 0));
  });

  it("kişi sayısı ve tarih güncellenir", () => {
    const a = say(null, "Üzümlü'de 6 kişilik villa");
    const b = say(a, "8 kişi");
    expect(b.guests).toBe(8);
    const c = say(b, "20-25 haziran");
    expect(c.start).toBe("2027-06-20");
    expect(c.end).toBe("2027-06-25");
    expect(c.regionIds).toEqual(a.regionIds);
  });

  it("olumsuzlama önceki özelliği çıkarır", () => {
    const a = say(null, "Üzümlü'de jakuzili villa");
    const before = a.featureIds.length + (a.typeIds?.length ?? 0);
    expect(before).toBeGreaterThan(0);
    const b = say(a, "jakuzi olmasın");
    expect(b.featureIds.length + (b.typeIds?.length ?? 0)).toBeLessThan(before);
    expect(b.regionIds).toEqual(a.regionIds);
  });

  it("eksik bilgi sırası bölge → kişi → tarih", () => {
    expect(nextQuestion(EMPTY_CRITERIA)).toBe("region");
    const a = say(null, "Üzümlü'de villa");
    expect(nextQuestion(a)).toBe("guests");
    const b = say(a, "4 kişilik");
    expect(nextQuestion(b)).toBe("dates");
    const c = say(b, "20-25 haziran");
    expect(nextQuestion(c)).toBeNull();
  });

  it.each(["Kalkan", "Kaş", "Fethiye", "Patara", "2 kişilik", "8 kişilik"])("hızlı cevap tek başına anlaşılır: %s", (q) => {
    expect(hasAnyCriteria(say(null, q))).toBe(true);
  });

  it("etiketten kriter kaldırma", () => {
    const a = say(null, "Üzümlü'de 4 kişilik villa 20-25 haziran");
    const chips = criteriaChips(a, vocab, "tr", { guests: "{n} kişilik" }, (s, e) => `${s}/${e}`);
    expect(chips.map((c) => c.label)).toContain("4 kişilik");
    const noGuests = removeCriterion(a, { kind: "guests" });
    expect(noGuests.guests).toBeNull();
    const noDates = removeCriterion(a, { kind: "dates" });
    expect(noDates.start).toBeNull();
    expect(noDates.end).toBeNull();
    const empty = removeCriterion(removeCriterion(noDates, { kind: "guests" }), { kind: "region", id: a.regionIds[0] });
    expect(hasAnyCriteria(empty)).toBe(false);
  });
});

function memoryStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

const conv = (id: string, at: number, withUser = true): KalkoConversation => ({
  id,
  at,
  title: `s-${id}`,
  turns: withUser ? [{ role: "user", text: "merhaba" }, { role: "kalko", text: "selam" }] : [],
  criteria: null,
  href: null,
});

describe("Kalko sohbet geçmişi", () => {
  it("ekler, günceller, en yeni önce sıralar", () => {
    const s = memoryStore();
    upsertConversation(conv("a", 1), s);
    upsertConversation(conv("b", 2), s);
    const list = upsertConversation({ ...conv("a", 3), title: "yeni" }, s);
    expect(list.map((c) => c.id)).toEqual(["a", "b"]);
    expect(loadHistory(s)[0].title).toBe("yeni");
  });

  it("boş sohbet kaydedilmez, sınır uygulanır", () => {
    const s = memoryStore();
    upsertConversation(conv("bos", 1, false), s);
    expect(loadHistory(s)).toEqual([]);
    for (let i = 0; i < MAX_CONVERSATIONS + 5; i++) upsertConversation(conv(`c${i}`, i), s);
    expect(loadHistory(s)).toHaveLength(MAX_CONVERSATIONS);
  });

  it("bozuk veri sessizce atlanır, temizle siler", () => {
    const s = memoryStore();
    s.setItem(HISTORY_KEY, JSON.stringify([{ id: 5 }, conv("ok", 1)]));
    expect(loadHistory(s).map((c) => c.id)).toEqual(["ok"]);
    s.setItem(HISTORY_KEY, "{bozuk");
    expect(loadHistory(s)).toEqual([]);
    upsertConversation(conv("x", 1), s);
    clearHistory(s);
    expect(s.raw.has(HISTORY_KEY)).toBe(false);
    expect(loadHistory(null)).toEqual([]);
  });
});

describe("Kalko ses seçimi", () => {
  it("doğal sesleri öne alır", () => {
    expect(voiceScore({ name: "Microsoft Emel Online (Natural) - Turkish", localService: false })).toBeGreaterThan(
      voiceScore({ name: "Google Türkçe", localService: false })
    );
    expect(voiceScore({ name: "Google Türkçe", localService: false })).toBeGreaterThan(
      voiceScore({ name: "Yelda", localService: true })
    );
  });
});
