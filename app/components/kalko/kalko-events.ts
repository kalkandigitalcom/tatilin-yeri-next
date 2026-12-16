/* 🏠 Kalko olayları — sayfa içi iletişim (bağımlılıksız).
   `kalko:open`: köşedeki Kalko (KalkoCompanion) dinler ve sohbeti açar;
   olayı yakalayan `preventDefault()` çağırır. Yakalayan yoksa çağıran
   kendi sohbet penceresini açabilir. */
export const KALKO_OPEN_EVENT = "kalko:open";

export type KalkoOpenSource = "companion" | "hero" | "bubble";

/** Kalko sohbetini açmayı ister; köşedeki Kalko açtıysa true döner. */
export function requestKalkoOpen(source: KalkoOpenSource = "hero"): boolean {
  if (typeof window === "undefined") return false;
  const ev = new CustomEvent<{ source: KalkoOpenSource }>(KALKO_OPEN_EVENT, { cancelable: true, detail: { source } });
  window.dispatchEvent(ev);
  return ev.defaultPrevented;
}
