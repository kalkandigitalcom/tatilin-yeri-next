/* ===============================================================
   🔊 KALKO SES — TARAYICININ KENDİ SESİ (ÜCRETSİZ, SERVİS YOK)
   ===============================================================
   `speechSynthesis` (Web Speech API) ile konuşur; ücretli servis,
   API anahtarı veya bizim sunucumuza çağrı YOKTUR.
   • Cihazdaki dil sesleri arasından en doğal olanı seçilir (Edge'in
     ücretsiz "Natural" sesleri, Apple "Premium/Enhanced", Google).
     Bu seslerin bir kısmını tarayıcı kendi hizmetiyle üretir.
   • Ağız senkronu: harf başına ~68 ms'lik bir okuma imleci ilerler,
     tarayıcı kelime sınırı (onboundary) bildirdikçe imleç oraya
     eşitlenir. Sesli harfte ağız açılır, ünsüzde yarı, boşlukta kapanır.
   • Ses yoksa / kapalıysa: konuşma sessiz yapılır, ağız yine aynı
     zamanlamayla oynar (animasyon bozulmaz).
   Bu modül DOM'a dokunmaz; yalnız geri çağırımlar üretir.
   =============================================================== */

import { playClips } from "./kalko-audio";

const CHAR_MS = 68;
const MAX_TEXT = 600;
const VOWELS = new Set("aeıioöuüâîûäAEIİOÖUÜÄ".split(""));

export function ttsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

/** Ses listesi bazı tarayıcılarda geç yüklenir; en çok `waitMs` beklenir. */
function loadVoices(waitMs = 1200): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", done);
    window.setTimeout(done, waitMs);
  });
}

/** "tr-TR" → cihazdaki en uygun ses (yoksa null). */
export async function pickVoice(lang: string): Promise<SpeechSynthesisVoice | null> {
  const voices = await loadVoices();
  const base = lang.toLowerCase().split("-")[0];
  const same = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base));
  if (!same.length) return null;
  const exact = same.filter((v) => v.lang.toLowerCase().replace("_", "-") === lang.toLowerCase());
  const pool = exact.length ? exact : same;
  return [...pool].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

/** Ücretsiz sesler arasında en doğal olanı öne alır:
 *  "Natural/Neural" (Edge) > "Premium/Enhanced" (Apple) > Google > cihaz sesi. */
export function voiceScore(v: Pick<SpeechSynthesisVoice, "name" | "localService">): number {
  const n = v.name.toLowerCase();
  let s = 0;
  if (/natural|neural/.test(n)) s += 40;
  if (/premium|enhanced|siri/.test(n)) s += 30;
  if (/google/.test(n)) s += 20;
  if (v.localService) s += 5;
  return s;
}

/** Bir harfin ağız açıklığı (0..1). */
export function mouthFor(ch: string | undefined): number {
  if (!ch || /\s|[.,!?;:…—–-]/.test(ch)) return 0.05;
  return VOWELS.has(ch) ? 0.9 : 0.45;
}

export type SpeakHandlers = {
  /** Ağız açıklığı değiştikçe (0..1). */
  onMouth: (open: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
};

export type SpeakOptions = {
  lang: string;
  /** false → sessiz: yalnız ağız animasyonu. */
  audible: boolean;
};

/**
 * Metni söyler. Dönen fonksiyon konuşmayı hemen keser (onEnd çağrılır).
 * Hiçbir durumda hata fırlatmaz.
 */
export function speak(text: string, opts: SpeakOptions, h: SpeakHandlers): () => void {
  /* "Kalkan / Üzümlü" gibi adlardaki "/" sesli okunmasın. */
  const clean = text.replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  let cursor = 0;
  let startedAt = 0;
  let raf = 0;
  let finished = false;
  let fallbackTimer = 0;
  let utter: SpeechSynthesisUtterance | null = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(fallbackTimer);
    h.onMouth(0);
    h.onEnd?.();
  };

  const tick = () => {
    if (finished) return;
    const elapsed = performance.now() - startedAt;
    const idx = Math.max(cursor, Math.floor(elapsed / CHAR_MS));
    if (idx >= clean.length) {
      h.onMouth(0.05);
      /* Sessiz kipte bitiş imleçle belirlenir. */
      if (!utter) {
        finish();
        return;
      }
    } else {
      h.onMouth(mouthFor(clean[idx]));
    }
    raf = requestAnimationFrame(tick);
  };

  const begin = () => {
    startedAt = performance.now();
    h.onStart?.();
    raf = requestAnimationFrame(tick);
  };

  if (!clean) {
    h.onEnd?.();
    return () => {};
  }

  if (!opts.audible || !ttsSupported()) {
    begin();
    return finish;
  }

  void pickVoice(opts.lang).then((voice) => {
    if (finished) return;
    if (!voice) {
      begin();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      utter = new SpeechSynthesisUtterance(clean);
      utter.voice = voice;
      utter.lang = voice.lang;
      utter.rate = 1.05;
      utter.pitch = 1.15;
      utter.onstart = () => begin();
      utter.onboundary = (e) => {
        /* Kelime sınırı: imleci gerçek konuşma konumuna eşitle. */
        cursor = e.charIndex;
        startedAt = performance.now() - e.charIndex * CHAR_MS;
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
      /* Bazı tarayıcılarda onstart/onend hiç gelmeyebilir: emniyet. */
      fallbackTimer = window.setTimeout(finish, clean.length * CHAR_MS * 2 + 4000);
    } catch {
      utter = null;
      begin();
    }
  });

  return () => {
    if (utter) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* yok say */
      }
    }
    finish();
  };
}

/* ---------------------------------------------------------------
   🎙️ HAZIR SES DOSYALARI ÖNCE, TARAYICI SESİ YEDEK
   ---------------------------------------------------------------
   `clips` (public/kalko/ses/<dil>/<kimlik>.mp3) varsa onlar çalınır;
   o dilin dosyaları henüz yoksa `fallbackText` tarayıcı sesiyle okunur.
   Ses kapalıysa (audible:false) yalnız ağız animasyonu oynar.
   --------------------------------------------------------------- */
export function speakLines(
  clips: { urls: string[]; group: string },
  fallbackText: string,
  opts: SpeakOptions,
  h: SpeakHandlers
): () => void {
  if (!opts.audible || !clips.urls.length) return speak(fallbackText, opts, h);
  let fallbackStop: (() => void) | null = null;
  /* onUnavailable eşzamanlı da gelebilir: yedek ayrı değişkende tutulur. */
  const clipStop = playClips(clips.urls, clips.group, h, () => {
    if (!fallbackStop) fallbackStop = speak(fallbackText, opts, h);
  });
  return () => {
    clipStop();
    fallbackStop?.();
  };
}
