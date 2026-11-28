/* ===============================================================
   👥 /arama — KİŞİ SAYISI ÜST SINIRI
   ===============================================================
   Misafir N kişi aradığında yalnız kapasitesi N ile N+4 arasındaki
   villalar listelenir (2 kişi → 2–6 kişilik; 4 kişi → 4–8 kişilik).
   Çok büyük villalar küçük aramalarda çıkmaz. Alt sınır (≥ N) AYNEN.
   Tolerans değiştirilecekse yalnız bu sabit güncellenir.
   =============================================================== */
export const SEARCH_GUEST_OVERSIZE = 4;

/** Arama için izin verilen en yüksek villa kapasitesi; guests yoksa null. */
export function maxGuestsForSearch(guests: number | null | undefined): number | null {
  if (!guests || !Number.isFinite(guests) || guests <= 0) return null;
  return Math.floor(guests) + SEARCH_GUEST_OVERSIZE;
}
