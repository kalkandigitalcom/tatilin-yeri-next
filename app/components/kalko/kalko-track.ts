/* ===============================================================
   📊 KALKO KULLANIM KAYDI — tarayıcı tarafı (sessiz, engellemez)
   ===============================================================
   `navigator.sendBeacon` ile /api/public/kalko-event'e anonim olay
   gönderir; cevap beklenmez, hata yutulur, sitenin akışı etkilenmez.
   • Yazılan metin GÖNDERİLMEZ; yalnız olay türü + anlaşılan kriter
     türleri + bölge kimlikleri.
   • Tekil kişi sayısı için rastgele anonim kimlik (`kalko-ziyaretci`)
     YALNIZ çerez onayı verilmişse (`cookie_consent=accepted`) üretilir
     ve gönderilir; onay yoksa kimliksiz sayılır.
   =============================================================== */

import type { KalkoEvent } from "@/lib/kalko/event-schema";

const ENDPOINT = "/api/public/kalko-event";
const VISITOR_KEY = "kalko-ziyaretci";

function visitorId(): string | null {
  try {
    if (window.localStorage.getItem("cookie_consent") !== "accepted") return null;
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id || !/^[a-z0-9]{16,40}$/.test(id)) {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function trackKalko(e: Omit<KalkoEvent, "visitor">): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({ ...e, visitor: visitorId() });
    const blob = new Blob([body], { type: "application/json" });
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(ENDPOINT, blob)) return;
    void fetch(ENDPOINT, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(
      () => {}
    );
  } catch {
    /* sessiz */
  }
}
