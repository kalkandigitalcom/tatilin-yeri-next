/* ===============================================================
   💬 KALKO CEVABI — ANLAŞILAN KRİTERLERDEN KISA CÜMLE (SAF)
   ===============================================================
   Ayrıştırıcının sonucu + `autoResolve` kriterleri → Kalko'nun
   söyleyeceği tek paragraf. Uydurma YOK: yalnız gerçekten tanınan
   bölge / kişi / tarih / villa tipi / özellik adları kullanılır;
   tarih sorunu veya filtrelenemeyen istek varsa dürüstçe söylenir.
   DB / ağ / DOM erişimi yok; aynı girdi → aynı çıktı.
   =============================================================== */

import type { Locale } from "@/lib/i18n/config";
import type { ConfirmedCriteria, ParseResult } from "@/lib/ai-search/schema";
import { localizedName, type Vocabulary } from "@/lib/ai-search/vocabulary";

export type KalkoReplyTexts = {
  /** {parts} */
  found: string;
  /** {n} */
  guests: string;
  dateNote: string;
  unsupportedNote: string;
};

const MAX_LABELS = 4;

function ymdToDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

/** "2–8 Ağustos" / "30 Temmuz – 4 Ağustos" (yerel dilde). */
export function formatRange(start: string, end: string, locale: Locale): string {
  const s = ymdToDate(start);
  const e = ymdToDate(end);
  const dtf = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
  /* formatRange dile uygun aralığı kurar: "2–8 Ağustos", "August 2 – 8", "2.–8. August". */
  try {
    return dtf.formatRange(s, e);
  } catch {
    return `${dtf.format(s)} – ${dtf.format(e)}`;
  }
}

function joinList(items: string[], locale: Locale): string {
  if (items.length <= 1) return items[0] ?? "";
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
  } catch {
    return items.join(", ");
  }
}

function labels(ids: string[], kind: "region" | "type" | "feature", vocab: Vocabulary, locale: Locale): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const opt = vocab.options[`${kind}:${id}`];
    if (opt) out.push(localizedName(opt, locale));
  }
  return out;
}

/** Kriterlerin okunur parçaları (bölge, kişi, tarih, tip/özellik). */
export function criteriaParts(
  criteria: ConfirmedCriteria,
  vocab: Vocabulary,
  locale: Locale,
  t: Pick<KalkoReplyTexts, "guests">
): string[] {
  const parts: string[] = [];
  const regions = labels(criteria.regionIds, "region", vocab, locale);
  if (regions.length) parts.push(joinList(regions, locale));
  if (criteria.guests) parts.push(t.guests.replace("{n}", String(criteria.guests)));
  if (criteria.start && criteria.end) parts.push(formatRange(criteria.start, criteria.end, locale));
  const typeIds = criteria.typeIds && criteria.typeIds.length ? criteria.typeIds : criteria.typeId ? [criteria.typeId] : [];
  const extras = [...labels(typeIds, "type", vocab, locale), ...labels(criteria.featureIds, "feature", vocab, locale)];
  const shown = Array.from(new Set(extras)).slice(0, MAX_LABELS);
  if (shown.length) parts.push(joinList(shown, locale));
  return parts;
}

export function buildKalkoReply(
  parsed: ParseResult,
  criteria: ConfirmedCriteria,
  vocab: Vocabulary,
  locale: Locale,
  t: KalkoReplyTexts
): { text: string; parts: string[]; notes: { date: boolean; unsupported: boolean } } {
  const parts = criteriaParts(criteria, vocab, locale, t);
  const sentences = [t.found.replace("{parts}", parts.join(", "))];
  const notes = {
    date: parsed.dateIssue !== null && !(criteria.start && criteria.end),
    unsupported: parsed.unsupported.length > 0,
  };
  if (notes.date) sentences.push(t.dateNote);
  if (notes.unsupported) sentences.push(t.unsupportedNote);
  return { text: sentences.join(" "), parts, notes };
}
