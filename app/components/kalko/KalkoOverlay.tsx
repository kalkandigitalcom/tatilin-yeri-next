"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowRight, RotateCcw, SendHorizontal, Volume2, VolumeX, X } from "lucide-react";

import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { todayIstanbulYmd } from "@/lib/date-format";
import { parseNaturalQuery } from "@/lib/ai-search/parse";
import { autoResolve } from "@/lib/ai-search/auto-resolve";
import { ParseResultSchema } from "@/lib/ai-search/schema";

import { loadAiVocabulary } from "@/app/components/ui/hero/_components/HeroAiSearch";
import HeroVoiceButton from "@/app/components/ui/hero/_components/HeroVoiceButton";
import { buildAiSearchHref } from "@/app/components/ui/hero/_helpers/build-ai-search-query";
import { speechLangFor, type VoiceErrorKind } from "@/app/components/ui/hero/_helpers/speech-recognition";
import { useSpeechRecognition } from "@/app/components/ui/hero/_hooks/useSpeechRecognition";

import KalkoMascot, { type KalkoMood } from "./KalkoMascot";
import { buildKalkoReply } from "./kalko-reply";
import { speak } from "./kalko-voice";

/* ===============================================================
   🏠 KALKO İLE VİLLA BUL — TAM EKRAN SOHBET (ÜCRETSİZ)
   ===============================================================
   Hiçbir ücretli servis yoktur:
     • Anlama: mevcut kural tabanlı ayrıştırıcı (`parseNaturalQuery` +
       `autoResolve`), TARAYICIDA çalışır; metin sunucuya gönderilmez.
     • Dinleme: mevcut `useSpeechRecognition` (Web Speech API). Metin
       yalnız kutuya yazılır; arama kullanıcı gönderince başlar.
     • Konuşma: tarayıcının kendi sesi (`speechSynthesis`), kapatılabilir.
   Sonuç: mevcut `/arama` adresi (`buildAiSearchHref`) — arama, fiyat ve
   rezervasyon akışına dokunulmaz. Kalko yalnız anlaşılanı söyler ve
   "Villaları göster" bağlantısını sunar.
   =============================================================== */

export type KalkoOverlayProps = {
  locale?: Locale;
  onClose: () => void;
  /** Acentanın marka rengi (çatı, panjur, kapı). */
  accent?: string;
};

type Phase = "ready" | "thinking" | "talking" | "found" | "nothing" | "error";

const MAX_QUERY = 300;
const THINK_MS = 900;
const SOUND_KEY = "kalko-ses";

function readSoundPref(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "0";
  } catch {
    return true;
  }
}

const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

export default function KalkoOverlay({ locale = DEFAULT_LOCALE, onClose, accent = "#02aae5" }: KalkoOverlayProps) {
  const dict = getDictionary(locale).home;
  const t = dict.kalko;
  const ai = dict.aiSearch;
  const titleId = useId();
  const statusId = useId();
  const voiceStatusId = useId();

  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState<Phase>("ready");
  const [mood, setMood] = useState<KalkoMood>("idle");
  const [bubble, setBubble] = useState(t.greeting);
  const [parts, setParts] = useState<string[]>([]);
  const [href, setHref] = useState<string | null>(null);
  const [mouth, setMouth] = useState(0);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [sound, setSound] = useState(readSoundPref);
  const [typing, setTyping] = useState(false);

  const stopSpeechRef = useRef<() => void>(() => {});
  const moodTimerRef = useRef(0);
  const mascotRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const runSeqRef = useRef(0);
  const today = useMemo(() => todayIstanbulYmd(), []);
  const lang = speechLangFor(locale);

  /* 🔊 Konuşma: bitince `after` hâline geçer. */
  const say = useCallback(
    (text: string, after: KalkoMood) => {
      stopSpeechRef.current();
      setBubble(text);
      setMood("talk");
      setPhase((p) => (p === "thinking" ? "talking" : p));
      stopSpeechRef.current = speak(
        text,
        { lang, audible: sound },
        {
          onMouth: setMouth,
          onEnd: () => {
            setMood(after);
            setPhase((p) => (p === "talking" ? (after === "found" ? "found" : after === "sad" ? "nothing" : "ready") : p));
          },
        }
      );
    },
    [lang, sound]
  );

  /* 🎙️ Dinleme: yalnız kutuyu doldurur (otomatik arama yok). */
  const onVoiceText = useCallback((text: string) => setQuery(text), []);
  const voice = useSpeechRecognition({ lang, enabled: true, maxLength: MAX_QUERY, onText: onVoiceText });
  const listening = voice.status === "starting" || voice.status === "listening";

  const voiceErrorText: Record<VoiceErrorKind, string> = {
    "no-speech": ai.voiceNoSpeech,
    denied: ai.voiceDenied,
    "service-off": ai.voiceServiceOff,
    "mic-unavailable": ai.voiceMicUnavailable,
    network: ai.voiceNetwork,
    language: ai.voiceLanguage,
    unsupported: ai.voiceUnsupported,
    generic: ai.voiceError,
  };
  const voiceMessage =
    voice.status === "starting"
      ? ai.voiceStarting
      : voice.status === "listening"
        ? ai.voiceListening
        : voice.status === "done"
          ? t.voiceDone
          : voice.status === "error" && voice.error
            ? voiceErrorText[voice.error]
            : null;

  /* İlk açılış: odak + kaydırma kilidi; kapanışta konuşma susar. */
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      stopSpeechRef.current();
      window.clearTimeout(moodTimerRef.current);
    };
  }, []);

  const close = useCallback(() => {
    stopSpeechRef.current();
    voice.cancel();
    onClose();
  }, [onClose, voice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (voice.active) {
        voice.cancel();
        return;
      }
      close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, voice]);

  const run = async (text: string) => {
    voice.detach();
    const q = text.trim();
    if (q.length < 2) {
      say(t.emptyQuery, "idle");
      return;
    }
    const seq = ++runSeqRef.current;
    stopSpeechRef.current();
    setHref(null);
    setParts([]);
    setPhase("thinking");
    setMood("think");
    setBubble(t.statusThinking);
    try {
      const [vocab] = await Promise.all([loadAiVocabulary(), new Promise((r) => window.setTimeout(r, THINK_MS))]);
      if (seq !== runSeqRef.current) return;
      const parsed = ParseResultSchema.parse(parseNaturalQuery(q, vocab, { today, locale }));
      const { criteria, hasCriteria } = autoResolve(parsed, vocab);
      if (!hasCriteria) {
        say(pick([t.nothing1, t.nothing2]), "sad");
        return;
      }
      const reply = buildKalkoReply(parsed, criteria, vocab, locale, t);
      setParts(reply.parts);
      setHref(buildAiSearchHref(criteria, vocab, locale));
      say(reply.text, "found");
    } catch {
      if (seq !== runSeqRef.current) return;
      setPhase("error");
      say(t.error, "sad");
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (phase === "thinking") return;
    void run(query);
  };

  const reset = () => {
    runSeqRef.current++;
    stopSpeechRef.current();
    voice.cancel();
    setQuery("");
    setHref(null);
    setParts([]);
    setPhase("ready");
    setMood("idle");
    setBubble(t.greeting);
    inputRef.current?.focus();
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    if (!next) stopSpeechRef.current();
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      /* yok say */
    }
  };

  /* 👀 Gözler fareyi izler; yazarken yazının ilerlediği yere bakar. */
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || typing) return;
    const r = mascotRef.current?.getBoundingClientRect();
    if (!r) return;
    setLook({
      x: (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2.2),
      y: (e.clientY - (r.top + r.height * 0.55)) / (window.innerHeight / 2.4),
    });
  };
  const typingLook = { x: -0.6 + Math.min(1.2, query.length / 38), y: 0.9 };

  /* 🖐️ Kalko'ya dokununca kısa bir tepki. */
  const poke = () => {
    if (phase === "thinking" || mood === "talk") return;
    const prev = mood;
    setMood("ouch");
    setBubble(pick([t.ouch1, t.ouch2, t.ouch3]));
    window.clearTimeout(moodTimerRef.current);
    moodTimerRef.current = window.setTimeout(() => setMood(prev === "ouch" ? "idle" : prev), 1100);
  };

  const shownMood: KalkoMood = mood === "talk" || mood === "ouch" || phase === "thinking" ? mood : listening ? "listen" : mood;
  const statusText =
    phase === "thinking" ? t.statusThinking : mood === "talk" ? t.statusTalking : listening ? t.statusListening : t.statusReady;
  const busy = phase === "thinking";
  const chips = [
    { label: t.chip1Label, query: t.chip1Query },
    { label: t.chip2Label, query: t.chip2Query },
    { label: t.chip3Label, query: t.chip3Query },
    { label: t.chip4Label, query: t.chip4Query },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onPointerMove={onPointerMove}
      className="fixed inset-0 z-[200] flex flex-col overflow-y-auto bg-[radial-gradient(120%_90%_at_50%_10%,#1fb8ef_0%,#0a86c4_45%,#07507e_100%)] text-white"
    >
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[radial-gradient(80%_100%_at_50%_100%,rgba(255,255,255,0.18),transparent)]" />

      <header className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
        <div className="flex items-center gap-3">
          <h2 id={titleId} className="text-[20px] font-bold tracking-tight">
            {t.name}
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[13px] text-white/85">
            <span aria-hidden className={`h-2 w-2 rounded-full ${busy ? "bg-[#ffd23f]" : "bg-[#5ef2a0]"}`} />
            <span id={statusId} role="status">
              {statusText}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/35 bg-white/10 px-4 text-[13.5px] font-medium backdrop-blur-md hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {sound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
            {sound ? t.soundOn : t.soundOff}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/35 bg-white/10 px-4 text-[13.5px] font-medium backdrop-blur-md hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <RotateCcw size={16} aria-hidden />
            {t.newSearch}
          </button>
          <button
            type="button"
            onClick={close}
            aria-label={t.close}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-white/10 backdrop-blur-md hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 pb-10">
        <button
          ref={mascotRef}
          type="button"
          onClick={poke}
          aria-label={t.poke}
          className="mt-2 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.32),rgba(255,255,255,0.08)_70%,transparent)] p-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/70"
        >
          <KalkoMascot
            mood={shownMood}
            accent={accent}
            size={300}
            lookX={typing ? typingLook.x : look.x}
            lookY={typing ? typingLook.y : look.y}
            mouth={mouth}
            className="h-auto w-[min(62vw,300px)]"
          />
        </button>

        <div
          aria-live="polite"
          className="relative mt-3 w-full rounded-3xl border border-white/25 bg-[#062f4d]/55 px-6 py-5 text-center text-[18px] font-semibold leading-snug shadow-[0_20px_50px_-24px_rgba(0,0,0,0.5)] backdrop-blur-xl md:text-[20px]"
        >
          <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l border-t border-white/25 bg-[#0a5f8f]" />
          {bubble}
        </div>

        {href && phase !== "thinking" && (
          <div className="mt-4 flex w-full flex-col items-center gap-3">
            {parts.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-2" aria-label={t.criteriaLabel}>
                {parts.map((p) => (
                  <li key={p} className="rounded-full bg-white/15 px-3 py-1 text-[13.5px] font-medium">
                    {p}
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={href}
              onClick={() => stopSpeechRef.current()}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ffd23f] px-7 text-[15px] font-bold text-[#1d1b33] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)] transition-transform hover:-translate-y-[1px] focus:outline-none focus-visible:ring-4 focus-visible:ring-white motion-reduce:transition-none"
            >
              {t.showResults}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        )}

        <form onSubmit={onSubmit} aria-busy={busy} className="mt-6 w-full">
          <label className="flex items-center gap-2 rounded-full border-2 border-white/60 bg-white py-1.5 pl-5 pr-1.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55)] focus-within:border-[#ffd23f]">
            <span className="sr-only">{t.inputLabel}</span>
            <input
              ref={inputRef}
              value={query}
              maxLength={MAX_QUERY}
              onChange={(e) => {
                if (voice.active) voice.detach();
                else if (voice.status === "done" || voice.status === "error") voice.reset();
                setQuery(e.target.value);
              }}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              placeholder={t.placeholder}
              aria-describedby={voiceStatusId}
              className="min-w-0 flex-1 !border-0 !bg-transparent py-2 text-[16px] !text-[#0b1f3a] placeholder:!text-[#64748b] focus:outline-none focus:!shadow-none"
            />
            <HeroVoiceButton
              status={voice.status}
              error={voice.error}
              speaking={voice.speaking}
              labels={{ start: ai.voiceStart, stop: ai.voiceStop }}
              describedBy={voiceStatusId}
              onToggle={() => {
                stopSpeechRef.current();
                voice.toggle(query);
              }}
            />
            <button
              type="submit"
              disabled={busy}
              aria-label={t.send}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0a86c4] text-white transition-colors hover:bg-[#07507e] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#ffd23f] disabled:opacity-60"
            >
              <SendHorizontal size={18} aria-hidden />
            </button>
          </label>
        </form>

        <div id={voiceStatusId} role="status" aria-live="polite" className={voiceMessage ? "mt-2 w-full" : "sr-only"}>
          {voiceMessage && (
            <p className="rounded-2xl bg-[#062f4d]/55 px-4 py-2.5 text-center text-[13.5px] backdrop-blur-md">
              {voiceMessage}
              {voice.active && <span className="mt-1 block text-[12px] text-white/75">{ai.voicePrivacy}</span>}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="text-[13px] font-medium text-white/85">{t.chipsLabel}</span>
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              disabled={busy}
              onClick={() => {
                setQuery(c.query);
                void run(c.query);
              }}
              className="min-h-10 rounded-full border border-white/40 bg-white/12 px-4 text-[13.5px] font-medium backdrop-blur-md hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
            >
              {c.label}
            </button>
          ))}
        </div>

        <p className="mt-auto pt-10 text-[12px] text-white/70">{t.poweredBy}</p>
      </main>
    </div>,
    document.body
  );
}
