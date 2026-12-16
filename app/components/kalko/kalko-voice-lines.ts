/* ===============================================================
   🎙️ KALKO SES DOSYALARI — SABİT CÜMLE KİMLİKLERİ (TEK KAYNAK)
   ===============================================================
   Kalko'nun SESLİ söylediği her şey bu listedeki sabit cümlelerden
   oluşur. Cümleler bir kez ElevenLabs'te seslendirilip
   `public/kalko/ses/<dil>/<kimlik>.mp3` olarak siteye konur; çalışırken
   hiçbir ses servisine istek gitmez (aylık maliyet yok).
   • Metinler sözlükten (`home.kalko.<anahtar>`) gelir; ekranda görünen
     ayrıntılar (bölge, kişi, tarih) sesli okunmaz, etiket olarak durur.
   • Dosya yoksa Kalko tarayıcının sesine döner (kalko-voice).
   • `docs/kalko-ses-listesi.md` bu tablodan üretilir; testi uyumu korur.
   =============================================================== */

import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Dictionary } from "@/lib/i18n/dictionaries/types";

import { VOICE_MANIFEST } from "./kalko-voice-manifest";

type KalkoTexts = Dictionary["home"]["kalko"];

/** Dosya adı (kimlik) → sözlük anahtarı. Sıra, listenin sırasıdır. */
export const VOICE_LINES = {
  greeting: "greeting",
  thinking: "thinkingSpoken",
  found: "foundSpoken",
  updated: "updatedSpoken",
  "ask-region": "askRegion",
  "ask-guests": "askGuests",
  "ask-dates": "askDates",
  "all-set": "allSet",
  "date-note": "dateNote",
  "unsupported-note": "unsupportedNote",
  "nothing-1": "nothing1",
  "nothing-2": "nothing2",
  "nothing-keep": "nothingKeep",
  removed: "removedSpoken",
  "empty-query": "emptyQuery",
  error: "error",
  "ouch-1": "ouch1",
  "ouch-2": "ouch2",
  "ouch-3": "ouch3",
} as const satisfies Record<string, keyof KalkoTexts>;

export type VoiceLineId = keyof typeof VOICE_LINES;

export const VOICE_LINE_IDS = Object.keys(VOICE_LINES) as VoiceLineId[];

export const VOICE_BASE_PATH = "/kalko/ses";

/** Dosya adresi + içerikten türeyen sürüm (`?v=`). Bir mp3 değişince adres de
 *  değişir → tarayıcı / Cloudflare önbelleği (max-age 4 saat) eski sesi çalmaz.
 *  Sürümler `kalko-voice-manifest.ts`'te, testle üretilir ve denetlenir. */
export function voiceLineUrl(locale: Locale, id: VoiceLineId): string {
  const v = VOICE_MANIFEST[`${locale}/${id}`];
  return `${VOICE_BASE_PATH}/${locale}/${id}.mp3${v ? `?v=${v}` : ""}`;
}

export function voiceLineText(locale: Locale, id: VoiceLineId): string {
  return getDictionary(locale).home.kalko[VOICE_LINES[id]];
}

/** Birden çok cümlenin tarayıcı sesiyle okunacak birleşik metni (yedek). */
export function voiceLinesText(locale: Locale, ids: VoiceLineId[]): string {
  return ids.map((id) => voiceLineText(locale, id)).join(" ");
}
