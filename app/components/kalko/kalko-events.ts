/* 🏠 Kalko olayları — sayfa içi iletişim (bağımlılıksız).
   `kalko:open`: köşedeki Kalko (KalkoCompanion) dinler ve sohbeti açar;
   olayı yakalayan `preventDefault()` çağırır. Yakalayan yoksa çağıran
   kendi sohbet penceresini açabilir. */
export const KALKO_OPEN_EVENT = "kalko:open";

/** Kalko sohbetini açmayı ister; köşedeki Kalko açtıysa true döner. */
export function requestKalkoOpen(): boolean {
  if (typeof window === "undefined") return false;
  const ev = new CustomEvent(KALKO_OPEN_EVENT, { cancelable: true });
  window.dispatchEvent(ev);
  return ev.defaultPrevented;
}
