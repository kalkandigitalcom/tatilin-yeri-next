/* ===============================================================
   🧪 KALKO SES OYNATICI — SİSTEM SESİNE YANLIŞ DÜŞMEME
   ===============================================================
   Sahte bir <audio> ile:
   • Bizim kestiğimiz klip (yeni cevap geldi) hata sayılmaz; dosya
     "eksik" listesine girmez, tarayıcı sesine düşülmez.
   • Tarayıcı çalmayı engellerse o konuşma yedeğe döner ama dosya
     kara listeye alınmaz (sonraki konuşmada yine mp3 denenir).
   • Gerçek yükleme hatasında (404) dosya oturum boyunca yok sayılır.
   =============================================================== */
import { describe, it, expect, vi, beforeEach } from "vitest";

type Deferred = { resolve: () => void; reject: (e: unknown) => void };

class FakeAudio {
  static last: FakeAudio | null = null;
  src = "";
  muted = false;
  paused = true;
  preload = "";
  currentTime = 0;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  plays: Deferred[] = [];
  constructor() {
    FakeAudio.last = this;
  }
  play() {
    return new Promise<void>((resolve, reject) => {
      this.plays.push({
        resolve: () => {
          this.paused = false;
          resolve();
        },
        reject,
      });
    });
  }
  pause() {
    this.paused = true;
  }
}

async function load() {
  vi.resetModules();
  vi.stubGlobal("Audio", FakeAudio);
  FakeAudio.last = null;
  return import("@/app/components/kalko/kalko-audio");
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("Kalko ses oynatıcı", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("kesilen klip hata sayılmaz, sistem sesine düşülmez", async () => {
    const { playClips } = await load();
    const fallbackA = vi.fn();
    playClips(["/a.mp3"], "tr", { onMouth: () => {} }, fallbackA);
    const audio = FakeAudio.last!;
    /* Yeni cevap: aynı öğe B'ye geçer; A'nın bekleyen çalması iptal edilir. */
    const fallbackB = vi.fn();
    playClips(["/b.mp3"], "tr", { onMouth: () => {} }, fallbackB);
    audio.plays[0].reject(new DOMException("aborted", "AbortError"));
    audio.plays[1].resolve();
    await flush();
    expect(fallbackA).not.toHaveBeenCalled();
    expect(fallbackB).not.toHaveBeenCalled();
    /* A hâlâ denenebilir (kara listede değil). */
    const fallbackA2 = vi.fn();
    playClips(["/a.mp3"], "tr", { onMouth: () => {} }, fallbackA2);
    expect(fallbackA2).not.toHaveBeenCalled();
    expect(audio.src).toBe("/a.mp3");
  });

  it("tarayıcı engellerse yedeğe döner ama dosya kara listeye girmez", async () => {
    const { playClips } = await load();
    const fb = vi.fn();
    playClips(["/c.mp3"], "tr", { onMouth: () => {} }, fb);
    FakeAudio.last!.plays[0].reject(new DOMException("not allowed", "NotAllowedError"));
    await flush();
    expect(fb).toHaveBeenCalledTimes(1);
    const fb2 = vi.fn();
    playClips(["/c.mp3"], "tr", { onMouth: () => {} }, fb2);
    expect(fb2).not.toHaveBeenCalled();
  });

  it("gerçek yükleme hatasında dosya oturum boyunca yok sayılır", async () => {
    const { playClips } = await load();
    const fb = vi.fn();
    playClips(["/yok.mp3"], "tr", { onMouth: () => {} }, fb);
    FakeAudio.last!.onerror?.();
    expect(fb).toHaveBeenCalledTimes(1);
    const fb2 = vi.fn();
    playClips(["/yok.mp3"], "tr", { onMouth: () => {} }, fb2);
    expect(fb2).toHaveBeenCalledTimes(1);
  });

  it("kilit açma çalan bir klibi bozmaz", async () => {
    const { playClips, unlockKalkoAudio } = await load();
    playClips(["/d.mp3"], "tr", { onMouth: () => {} }, () => {});
    unlockKalkoAudio();
    expect(FakeAudio.last!.src).toBe("/d.mp3");
  });
});
