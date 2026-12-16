/* ===============================================================
   🌅 KALKO SAHNESİ — GÜNÜN SAATİNE GÖRE GÖRÜNÜM (SAF)
   ===============================================================
   Ziyaretçinin yerel saatine göre dört sahne:
     sabah (06–11) · öğlen (11–17) · akşamüstü (17–20) · gece (20–06)
   Arka plan denize değil tepelere bakar: denize sıfır olmayan
   villalarda da yerinde durur. Gece Kalko'nun pencereleri ışık yakar.
   Ses değişmez (yalnız görsel).
   =============================================================== */

export type KalkoPhase = "morning" | "noon" | "sunset" | "night";

export function phaseForHour(hour: number): KalkoPhase {
  if (hour >= 6 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "noon";
  if (hour >= 17 && hour < 20) return "sunset";
  return "night";
}

export function currentPhase(now: Date = new Date()): KalkoPhase {
  return phaseForHour(now.getHours());
}

export type SceneTheme = {
  sky: string;
  hills: [string, string, string];
  /** Güneş / ay: konum (yüzde) ve renk. */
  orb: { x: number; y: number; r: number; color: string; glow: string; moon: boolean };
  stars: boolean;
  /** Kalko'nun pencereleri yanar mı. */
  night: boolean;
};

export const SCENES: Record<KalkoPhase, SceneTheme> = {
  morning: {
    sky: "linear-gradient(180deg,#3a9fdc 0%,#7cc7ef 50%,#f9dfb3 100%)",
    hills: ["#9cc36b", "#6f9f45", "#4e7a2f"],
    orb: { x: 18, y: 30, r: 46, color: "#ffe07a", glow: "rgba(255,224,122,0.55)", moon: false },
    stars: false,
    night: false,
  },
  noon: {
    sky: "linear-gradient(180deg,#1b8fd8 0%,#5bbcf0 55%,#bfe8ff 100%)",
    hills: ["#8bc34a", "#5f9b36", "#3f7426"],
    orb: { x: 80, y: 14, r: 40, color: "#fff3b0", glow: "rgba(255,243,176,0.6)", moon: false },
    stars: false,
    night: false,
  },
  sunset: {
    sky: "linear-gradient(180deg,#2f2f7a 0%,#9b4a86 38%,#ee7a52 70%,#ffc27a 100%)",
    hills: ["#7a6a3c", "#5a4f30", "#3d3624"],
    orb: { x: 70, y: 58, r: 64, color: "#ffb347", glow: "rgba(255,150,70,0.55)", moon: false },
    stars: false,
    night: false,
  },
  night: {
    sky: "linear-gradient(180deg,#070d2b 0%,#14225a 55%,#24386f 100%)",
    hills: ["#1f3561", "#17294d", "#0f1d39"],
    orb: { x: 80, y: 16, r: 34, color: "#f4f1d6", glow: "rgba(244,241,214,0.35)", moon: true },
    stars: true,
    night: true,
  },
};

/* ---------------------------------------------------------------
   💬 WHATSAPP'A DEVRETME — hazır mesaj (saf)
   ---------------------------------------------------------------
   Acentanın mevcut WhatsApp bağlantısına (ayarlardaki `whatsapp_link`
   ya da telefon numarasından türetilen wa.me adresi) Kalko'nun
   anladığı kriterler + arama bağlantısı `text` olarak eklenir.
   Tanınmayan bir bağlantıysa olduğu gibi bırakılır (metin eklenmez).
   --------------------------------------------------------------- */
export function whatsappWithText(base: string, text: string): string | null {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const isWa = host === "wa.me" || host === "api.whatsapp.com" || host === "whatsapp.com" || host.endsWith(".whatsapp.com");
  if (!isWa) return url.toString();
  url.searchParams.set("text", text.slice(0, 1200));
  return url.toString();
}
