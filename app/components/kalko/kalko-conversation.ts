/* ===============================================================
   🧠 KALKO SOHBET HAFIZASI — KRİTER BİRLEŞTİRME (SAF)
   ===============================================================
   Kalko her mesajı sıfırdan değil, önceki kriterlerin ÜSTÜNE işler:
     • bölge: yeni mesajda bölge varsa değişir, yoksa korunur
     • kişi / tarih / sıralama: yeni değer varsa onu alır
     • villa tipi + özellik: birikir ("jakuzili olsun" eklenir)
     • olumsuzlama ("jakuzi olmasın", "no pool"): eşleşen tip/özellik
       çıkarılır (yalnız önceki kriterlerden; yeni filtre üretilmez)
   Arama mantığına dokunmaz: sonuç yine `ConfirmedCriteria` olur ve
   mevcut `buildAiSearchHref` ile `/arama`'ya gider.
   DB / ağ / DOM yok; aynı girdi → aynı çıktı.
   =============================================================== */

import type { ConfirmedCriteria, ParseResult } from "@/lib/ai-search/schema";
import { localizedName, type Vocabulary } from "@/lib/ai-search/vocabulary";
import type { Locale } from "@/lib/i18n/config";

export const EMPTY_CRITERIA: ConfirmedCriteria = {
  regionIds: [],
  typeId: null,
  typeIds: [],
  featureIds: [],
  guests: null,
  start: null,
  end: null,
  flexible: null,
  sort: null,
};

const uniq = (xs: string[]) => Array.from(new Set(xs));

function typeIdsOf(c: ConfirmedCriteria): string[] {
  return c.typeIds && c.typeIds.length ? c.typeIds : c.typeId ? [c.typeId] : [];
}

/** Tanınan en az bir kriter var mı? */
export function hasAnyCriteria(c: ConfirmedCriteria): boolean {
  return (
    c.regionIds.length > 0 ||
    typeIdsOf(c).length > 0 ||
    c.featureIds.length > 0 ||
    c.guests !== null ||
    (c.start !== null && c.end !== null)
  );
}

const norm = (s: string) => s.toLocaleLowerCase("tr").trim();

/** Olumsuzlanan etiketlere karşılık gelen tip/özellik id'leri. */
function negatedIds(parsed: ParseResult, vocab: Vocabulary): Set<string> {
  const out = new Set<string>();
  const labels = new Set(parsed.negated.flatMap((n) => n.labels.map(norm)));
  if (!labels.size) return out;
  for (const opt of Object.values(vocab.options)) {
    if (opt.kind === "region") continue;
    const names = [opt.name, opt.nameByLocale.en, opt.nameByLocale.de].filter(Boolean).map((n) => norm(n as string));
    if (names.some((n) => labels.has(n))) out.add(`${opt.kind}:${opt.id}`);
  }
  return out;
}

/**
 * Önceki kriterler + yeni mesajın kriterleri → güncel kriterler.
 * `prev` null ise yeni kriterler aynen döner.
 */
export function mergeCriteria(
  prev: ConfirmedCriteria | null,
  next: ConfirmedCriteria,
  parsed: ParseResult,
  vocab: Vocabulary
): ConfirmedCriteria {
  const neg = negatedIds(parsed, vocab);
  const keepType = (id: string) => !neg.has(`type:${id}`);
  const keepFeature = (id: string) => !neg.has(`feature:${id}`);
  if (!prev) {
    const typeIds = typeIdsOf(next).filter(keepType);
    return { ...next, typeIds, typeId: typeIds[0] ?? null, featureIds: next.featureIds.filter(keepFeature) };
  }
  const hasDates = next.start !== null && next.end !== null;
  const typeIds = uniq([...typeIdsOf(prev), ...typeIdsOf(next)]).filter(keepType);
  return {
    regionIds: next.regionIds.length ? next.regionIds : prev.regionIds,
    typeIds,
    typeId: typeIds[0] ?? null,
    featureIds: uniq([...prev.featureIds, ...next.featureIds]).filter(keepFeature),
    guests: next.guests ?? prev.guests,
    start: hasDates ? next.start : prev.start,
    end: hasDates ? next.end : prev.end,
    flexible: hasDates ? (next.flexible ?? null) : (prev.flexible ?? null),
    sort: next.sort ?? prev.sort ?? null,
  };
}

/** Tek bir kriteri kaldırır (etiketteki × düğmesi). */
export type CriterionKey =
  | { kind: "region"; id: string }
  | { kind: "type"; id: string }
  | { kind: "feature"; id: string }
  | { kind: "guests" }
  | { kind: "dates" };

export function removeCriterion(c: ConfirmedCriteria, key: CriterionKey): ConfirmedCriteria {
  switch (key.kind) {
    case "region":
      return { ...c, regionIds: c.regionIds.filter((id) => id !== key.id) };
    case "type": {
      const typeIds = typeIdsOf(c).filter((id) => id !== key.id);
      return { ...c, typeIds, typeId: typeIds[0] ?? null };
    }
    case "feature":
      return { ...c, featureIds: c.featureIds.filter((id) => id !== key.id) };
    case "guests":
      return { ...c, guests: null };
    case "dates":
      return { ...c, start: null, end: null, flexible: null };
  }
}

export type CriterionChip = { key: CriterionKey; label: string };

/** Görünen etiketler (her biri tek tek kaldırılabilir). */
export function criteriaChips(
  c: ConfirmedCriteria,
  vocab: Vocabulary,
  locale: Locale,
  t: { guests: string },
  formatDates: (start: string, end: string) => string
): CriterionChip[] {
  const chips: CriterionChip[] = [];
  const label = (kind: "region" | "type" | "feature", id: string) => {
    const opt = vocab.options[`${kind}:${id}`];
    return opt ? localizedName(opt, locale) : null;
  };
  for (const id of c.regionIds) {
    const l = label("region", id);
    if (l) chips.push({ key: { kind: "region", id }, label: l });
  }
  if (c.guests) chips.push({ key: { kind: "guests" }, label: t.guests.replace("{n}", String(c.guests)) });
  if (c.start && c.end) chips.push({ key: { kind: "dates" }, label: formatDates(c.start, c.end) });
  for (const id of typeIdsOf(c)) {
    const l = label("type", id);
    if (l) chips.push({ key: { kind: "type", id }, label: l });
  }
  for (const id of c.featureIds) {
    const l = label("feature", id);
    if (l) chips.push({ key: { kind: "feature", id }, label: l });
  }
  return chips;
}

export type FollowUp = "region" | "guests" | "dates" | null;

/** Eksik en önemli bilgi: bölge → kişi → tarih. Hepsi varsa null. */
export function nextQuestion(c: ConfirmedCriteria): FollowUp {
  if (!c.regionIds.length) return "region";
  if (!c.guests) return "guests";
  if (!(c.start && c.end)) return "dates";
  return null;
}
