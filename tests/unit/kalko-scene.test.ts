/* ===============================================================
   🧪 KALKO — SAHNE, WHATSAPP DEVRİ, ÖRNEK DÜĞMELERİ (SAF)
   =============================================================== */
import { describe, it, expect } from "vitest";

import { buildVocabulary } from "@/lib/ai-search/vocabulary";
import { parseNaturalQuery } from "@/lib/ai-search/parse";
import { autoResolve } from "@/lib/ai-search/auto-resolve";
import { ParseResultSchema } from "@/lib/ai-search/schema";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { SCENES, phaseForHour, whatsappWithText } from "@/app/components/kalko/kalko-scene";
import { hasAnyCriteria, mergeCriteria } from "@/app/components/kalko/kalko-conversation";
import { requestKalkoOpen } from "@/app/components/kalko/kalko-events";

import { LIVE_TAXONOMY } from "./ai-search-live-fixture";

describe("Kalko sahnesi", () => {
  it.each([
    [6, "morning"], [10, "morning"], [11, "noon"], [16, "noon"],
    [17, "sunset"], [19, "sunset"], [20, "night"], [0, "night"], [5, "night"],
  ] as const)("saat %i → %s", (h, phase) => {
    expect(phaseForHour(h)).toBe(phase);
  });

  it("yalnız gece pencereler yanar", () => {
    expect(SCENES.night.night).toBe(true);
    expect([SCENES.morning, SCENES.noon, SCENES.sunset].every((s) => !s.night)).toBe(true);
  });
});

describe("WhatsApp'a devretme", () => {
  it("wa.me bağlantısına mesaj eklenir", () => {
    const u = new URL(whatsappWithText("https://wa.me/905551112233", "Merhaba Kalko & villa")!);
    expect(u.hostname).toBe("wa.me");
    expect(u.searchParams.get("text")).toBe("Merhaba Kalko & villa");
  });

  it("api.whatsapp.com'daki eski metin değişir, numara korunur", () => {
    const u = new URL(whatsappWithText("https://api.whatsapp.com/send?phone=905551112233&text=eski", "yeni")!);
    expect(u.searchParams.get("phone")).toBe("905551112233");
    expect(u.searchParams.get("text")).toBe("yeni");
  });

  it("tanınmayan bağlantı olduğu gibi kalır, bozuk ya da güvensiz olan reddedilir", () => {
    expect(whatsappWithText("https://ornek.com/iletisim", "x")).toBe("https://ornek.com/iletisim");
    expect(whatsappWithText("bozuk", "x")).toBeNull();
    expect(whatsappWithText("javascript:alert(1)", "x")).toBeNull();
  });
});

describe("Kalko olayı", () => {
  it("dinleyen yoksa false, dinleyen açarsa true", () => {
    expect(requestKalkoOpen()).toBe(false);
    const on = (e: Event) => e.preventDefault();
    window.addEventListener("kalko:open", on);
    expect(requestKalkoOpen()).toBe(true);
    window.removeEventListener("kalko:open", on);
  });
});

describe("Örnek düğmeleri anlaşılır", () => {
  const vocab = buildVocabulary(LIVE_TAXONOMY);
  it.each(["tr", "en", "de"] as const)("%s", (locale: Locale) => {
    const t = getDictionary(locale).home.kalko;
    for (const q of [t.chip1Query, t.chip2Query, t.chip3Query, t.chip4Query]) {
      const parsed = ParseResultSchema.parse(parseNaturalQuery(q, vocab, { today: "2026-11-06", locale }));
      const merged = mergeCriteria(null, autoResolve(parsed, vocab).criteria, parsed, vocab);
      expect(hasAnyCriteria(merged), q).toBe(true);
    }
  });
});
