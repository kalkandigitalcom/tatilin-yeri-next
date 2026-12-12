/* ===============================================================
   🌙 SEZON BAZLI MİNİMUM KONAKLAMA — çözümleyici (SAF / PURE)
   ===============================================================
   Her fiyat dönemine (villa_prices satırı) opsiyonel bir minimum gece
   (`minimum_stay_nights`) girilebilir (migration 110). Kural:

     - Konaklamanın GİRİŞ (check-in) günü hangi fiyat dönemine düşüyorsa
       o dönemin minimum gecesi geçerlidir.
     - O dönemde değer girilmemişse (null/boş/geçersiz) veya giriş günü
       hiçbir döneme düşmüyorsa → villanın genel `minimum_stay_nights`
       değeri geçerlidir (mevcut davranış AYNEN).

   Tarih semantiği villa_prices ile aynı: start_date ve end_date DAHİL
   (kapalı aralık); end_date null → açık uçlu. "YYYY-MM-DD" string
   karşılaştırması yeterli (sabit genişlikli ISO tarih).
   =============================================================== */

export type SeasonMinStayRange = {
  start_date?: string | null;
  end_date?: string | null;
  minimum_stay_nights?: number | string | null;
};

/** Geçerli pozitif tam sayıya çevirir; değilse null. */
export function normalizeMinStayNights(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.floor(n);
}

/**
 * Giriş gününe göre geçerli minimum gece sayısını döner.
 * Dönemde değer yoksa villanın genel değeri (ham haliyle) döner.
 */
export function resolveMinStayNights(
  prices: ReadonlyArray<SeasonMinStayRange> | null | undefined,
  checkInKey: string | null | undefined,
  villaDefault: number | null | undefined
): number | null | undefined {
  const key = (checkInKey || "").slice(0, 10);
  if (!key || !Array.isArray(prices)) return villaDefault;

  for (const p of prices) {
    const start = (p?.start_date || "").toString().slice(0, 10);
    if (!start || key < start) continue;
    const end = (p?.end_date || "").toString().slice(0, 10);
    if (end && key > end) continue;
    const seasonMin = normalizeMinStayNights(p?.minimum_stay_nights);
    return seasonMin ?? villaDefault;
  }
  return villaDefault;
}

/**
 * Arama/listeleme elemesi: aranan gece sayısı, giriş gününe göre geçerli
 * minimum konaklamadan KISA mı? Rezervasyon motoruyla aynı eşik: minimum
 * < 2 ise sınır yok (false). Gece sayısı geçersizse (≤0) eleme yapılmaz.
 * Boşluk doldurma istisnası burada UYGULANMAZ (yalnız rezervasyonda).
 */
export function isBelowMinStay(
  nights: number,
  prices: ReadonlyArray<SeasonMinStayRange> | null | undefined,
  checkInKey: string | null | undefined,
  villaDefault: number | null | undefined
): boolean {
  if (!Number.isFinite(nights) || nights <= 0) return false;
  const min = normalizeMinStayNights(
    resolveMinStayNights(prices, checkInKey, villaDefault)
  );
  if (min === null || min < 2) return false;
  return nights < min;
}
