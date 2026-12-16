/* ===============================================================
   🔈 KALKO SES DOSYASI OYNATICI — HAZIR MP3 + AĞIZ SENKRONU
   ===============================================================
   Önceden üretilmiş mp3 kliplerini (public/kalko/ses/…) sırayla çalar.
   • Ağız: Web Audio `AnalyserNode` ile anlık ses yüksekliği ölçülür,
     0..1 ağız açıklığına çevrilir (sessizlikte kapanır).
   • Bir klip yüklenemezse (dosya henüz yok, ağ hatası) o DOSYA oturum
     boyunca "yok" sayılır ve çağıran o konuşma için tarayıcı sesine
     döner; aynı eksik dosya için tekrar istek atılmaz. Diğer dosyalar
     etkilenmez (ör. yalnız greeting.mp3 eksikse diğerleri çalar).
   • Hiçbir durumda hata fırlatmaz.
   =============================================================== */

const unavailable = new Set<string>();
let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx ??= new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Ses yüksekliği (RMS, 0..~0.5) → ağız açıklığı (0..1). */
export function mouthFromLevel(rms: number): number {
  if (!Number.isFinite(rms) || rms < 0.02) return 0.05;
  return Math.min(1, 0.15 + rms * 3.2);
}

export type ClipHandlers = {
  onMouth: (open: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
};

/**
 * Klipleri sırayla çalar. İlk klip yüklenemezse `onUnavailable` çağrılır
 * (hiç ses çıkmadan) ve o dosya oturum boyunca yok sayılır. Listede
 * önceden eksik bilinen bir dosya varsa doğrudan `onUnavailable`.
 * `group` yalnız çağıranın kaydı içindir (ör. dil).
 * Dönen fonksiyon çalmayı hemen durdurur.
 */
export function playClips(
  urls: string[],
  group: string,
  h: ClipHandlers,
  onUnavailable: () => void
): () => void {
  if (typeof window === "undefined" || !urls.length || urls.some((u) => unavailable.has(u))) {
    onUnavailable();
    return () => {};
  }
  let stopped = false;
  let started = false;
  let current: HTMLAudioElement | null = null;
  let raf = 0;
  let analyser: AnalyserNode | null = null;
  let source: MediaElementAudioSourceNode | null = null;
  const buf = new Float32Array(1024);
  /* Ağız titremesin: hedefe yumuşak yaklaşır. */
  let smooth = 0;

  const cleanupNode = () => {
    try {
      source?.disconnect();
      analyser?.disconnect();
    } catch {
      /* yok say */
    }
    source = null;
    analyser = null;
  };

  const finish = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    if (current) {
      current.pause();
      current.src = "";
    }
    cleanupNode();
    h.onMouth(0);
    if (started) h.onEnd?.();
  };

  const meter = () => {
    if (stopped) return;
    if (analyser) {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      smooth += (mouthFromLevel(Math.sqrt(sum / buf.length)) - smooth) * 0.45;
      h.onMouth(Math.round(smooth * 20) / 20);
    } else if (current) {
      /* Web Audio yoksa: basit açılıp kapanma. */
      h.onMouth(Math.floor(current.currentTime * 8) % 2 ? 0.75 : 0.2);
    }
    raf = requestAnimationFrame(meter);
  };

  const playAt = (i: number) => {
    if (stopped) return;
    if (i >= urls.length) {
      finish();
      return;
    }
    const audio = new Audio();
    audio.preload = "auto";
    current = audio;
    cleanupNode();
    const ac = audioContext();
    if (ac) {
      try {
        source = ac.createMediaElementSource(audio);
        analyser = ac.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        analyser.connect(ac.destination);
      } catch {
        cleanupNode();
      }
    }
    audio.onended = () => playAt(i + 1);
    audio.onerror = () => {
      if (!started) {
        /* İlk klip yok: bu dosya henüz eklenmemiş. */
        unavailable.add(urls[i]);
        stopped = true;
        cleanupNode();
        onUnavailable();
        return;
      }
      unavailable.add(urls[i]);
      playAt(i + 1);
    };
    audio.src = urls[i];
    void audio
      .play()
      .then(() => {
        if (stopped) return;
        if (!started) {
          started = true;
          h.onStart?.();
          raf = requestAnimationFrame(meter);
        }
      })
      .catch(() => {
        /* Tarayıcı oynatmayı engelledi (kullanıcı etkileşimi yok vb.). */
        if (!started && !stopped) {
          stopped = true;
          cleanupNode();
          onUnavailable();
        }
      });
  };

  playAt(0);
  return finish;
}
