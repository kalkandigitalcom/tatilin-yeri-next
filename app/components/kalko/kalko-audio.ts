/* ===============================================================
   🔈 KALKO SES DOSYASI OYNATICI — HAZIR MP3 + AĞIZ SENKRONU
   ===============================================================
   Önceden üretilmiş mp3 kliplerini (public/kalko/ses/…) sırayla çalar.
   • TEK, kalıcı bir <audio> öğesi kullanılır. Kullanıcı dokunduğunda
     (`unlockKalkoAudio`) bu öğe sessiz bir sesle "kilitten çıkarılır";
     böylece Kalko'nun cevabı dokunuştan saniyeler sonra gelse bile
     Safari / iOS gibi tarayıcılar çalmayı engellemez (otomatik çalma
     kısıtı). Engellenirse çağıran o konuşma için tarayıcı sesine döner.
   • Ağız: Web Audio `AnalyserNode` ile anlık ses yüksekliği ölçülür,
     0..1 ağız açıklığına çevrilir (yumuşatılır).
   • Bir dosya GERÇEKTEN yüklenemezse (404, bozuk) o dosya oturum boyunca
     "yok" sayılır. Bizim durdurmamız (yeni cevap, kapatma) hata SAYILMAZ.
   • Hiçbir durumda hata fırlatmaz.
   =============================================================== */

/** 0,05 saniyelik sessiz WAV (kilidi açmak için; ağ isteği yok). */
const SILENT_WAV =
  "data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";

const unavailable = new Set<string>();
let ctx: AudioContext | null = null;
let el: HTMLAudioElement | null = null;
let analyser: AnalyserNode | null = null;
let routed = false;
/** Şu an çalan oturumun kimliği; eski oturumun olayları yok sayılır. */
let session = 0;
/** Bir klip oturumu sürüyor mu (kilit açma onu bozmasın). */
let busy = false;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx ??= new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

function element(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!el) {
    el = new Audio();
    el.preload = "auto";
  }
  /* Ağız ölçümü için öğe bir kez Web Audio'ya bağlanır (öğe başına tek kez yapılabilir). */
  if (!routed) {
    const ac = audioContext();
    if (ac) {
      try {
        const source = ac.createMediaElementSource(el);
        analyser = ac.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        analyser.connect(ac.destination);
        routed = true;
      } catch {
        analyser = null;
      }
    }
  }
  return el;
}

/**
 * Kullanıcı etkileşiminin İÇİNDE (tıklama / tuş / dokunma işleyicisi)
 * çağrılır: ses bağlamını uyandırır ve kalıcı öğeyi sessizce çalıştırır.
 * Sonraki programatik çalmalara tarayıcı izin verir. Tekrar çağrılabilir.
 */
export function unlockKalkoAudio(): void {
  const a = element();
  if (!a) return;
  try {
    if (ctx && ctx.state === "suspended") void ctx.resume();
  } catch {
    /* yok say */
  }
  /* Bir klip çalıyor / yükleniyorsa ona dokunma; yalnız boştayken sessiz sesle aç. */
  if (busy || !a.paused) return;
  try {
    a.muted = true;
    a.src = SILENT_WAV;
    void a
      .play()
      .then(() => {
        a.pause();
        a.muted = false;
      })
      .catch(() => {
        a.muted = false;
      });
  } catch {
    a.muted = false;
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
 * Klipleri sırayla çalar. İlk klip çalınamazsa (dosya yok ya da tarayıcı
 * engelledi) `onUnavailable` çağrılır; yalnız GERÇEK yükleme hatasında o
 * dosya oturum boyunca yok sayılır. Dönen fonksiyon çalmayı durdurur.
 * `group` yalnız çağıranın kaydı içindir (ör. dil).
 */
export function playClips(
  urls: string[],
  _group: string,
  h: ClipHandlers,
  onUnavailable: () => void
): () => void {
  const a = element();
  if (!a || !urls.length || urls.some((u) => unavailable.has(u))) {
    onUnavailable();
    return () => {};
  }
  const my = ++session;
  busy = true;
  let stopped = false;
  let started = false;
  let raf = 0;
  let smooth = 0;
  const buf = new Float32Array(1024);
  const alive = () => !stopped && session === my;

  const detach = () => {
    a.onended = null;
    a.onerror = null;
  };

  const finish = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    if (session === my) {
      busy = false;
      detach();
      try {
        a.pause();
      } catch {
        /* yok say */
      }
    }
    h.onMouth(0);
    if (started) h.onEnd?.();
  };

  const giveUp = () => {
    if (stopped) return;
    stopped = true;
    if (session === my) {
      busy = false;
      detach();
    }
    onUnavailable();
  };

  const meter = () => {
    if (!alive()) return;
    if (analyser) {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      smooth += (mouthFromLevel(Math.sqrt(sum / buf.length)) - smooth) * 0.45;
      h.onMouth(Math.round(smooth * 20) / 20);
    } else {
      /* Web Audio yoksa: basit açılıp kapanma. */
      h.onMouth(Math.floor(a.currentTime * 8) % 2 ? 0.75 : 0.2);
    }
    raf = requestAnimationFrame(meter);
  };

  const playAt = (i: number) => {
    if (!alive()) return;
    if (i >= urls.length) {
      finish();
      return;
    }
    a.onended = () => {
      if (alive()) playAt(i + 1);
    };
    a.onerror = () => {
      /* Durdurduğumuz ya da yerini başka cevaba bıraktığımız klip hata değildir. */
      if (!alive()) return;
      unavailable.add(urls[i]);
      if (!started) giveUp();
      else playAt(i + 1);
    };
    a.muted = false;
    a.src = urls[i];
    try {
      if (ctx && ctx.state === "suspended") void ctx.resume();
    } catch {
      /* yok say */
    }
    void a
      .play()
      .then(() => {
        if (!alive() || started) return;
        started = true;
        h.onStart?.();
        raf = requestAnimationFrame(meter);
      })
      .catch(() => {
        /* Tarayıcı engelledi (kilit açılmadı) ya da biz durdurduk:
           dosya yok sayılmaz; ilk klipse bu konuşma tarayıcı sesine döner. */
        if (!alive()) return;
        if (!started) giveUp();
        else playAt(i + 1);
      });
  };

  playAt(0);
  return finish;
}
