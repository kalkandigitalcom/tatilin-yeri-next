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
import { History, KeyRound, MessageCircle, RotateCcw, SendHorizontal, Trash2, Volume2, VolumeX, X } from "lucide-react";

import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { todayIstanbulYmd } from "@/lib/date-format";
import { parseNaturalQuery } from "@/lib/ai-search/parse";
import { autoResolve } from "@/lib/ai-search/auto-resolve";
import { ParseResultSchema, type ConfirmedCriteria } from "@/lib/ai-search/schema";
import type { Vocabulary } from "@/lib/ai-search/vocabulary";

import { loadAiVocabulary } from "@/app/components/ui/hero/_components/HeroAiSearch";
import HeroVoiceButton from "@/app/components/ui/hero/_components/HeroVoiceButton";
import { buildAiSearchHref } from "@/app/components/ui/hero/_helpers/build-ai-search-query";
import { speechLangFor, type VoiceErrorKind } from "@/app/components/ui/hero/_helpers/speech-recognition";
import { useSpeechRecognition } from "@/app/components/ui/hero/_hooks/useSpeechRecognition";

import KalkoMascot, { type KalkoMood } from "./KalkoMascot";
import KalkoScene from "./KalkoScene";
import { SCENES, currentPhase, whatsappWithText } from "./kalko-scene";
import { buildKalkoReply, formatRange } from "./kalko-reply";
import {
  criteriaChips,
  hasAnyCriteria,
  mergeCriteria,
  nextQuestion,
  removeCriterion,
  type CriterionKey,
  type FollowUp,
} from "./kalko-conversation";
import {
  clearHistory,
  loadHistory,
  newConversationId,
  touch,
  upsertConversation,
  type KalkoConversation,
} from "./kalko-history";
import { speakLines } from "./kalko-voice";
import { unlockKalkoAudio } from "./kalko-audio";
import { trackKalko } from "./kalko-track";
import { voiceLineUrl, type VoiceLineId } from "./kalko-voice-lines";

/* ===============================================================
   🏠 KALKO İLE VİLLA BUL — TAM EKRAN SOHBET (ÜCRETSİZ)
   ===============================================================
   Hiçbir ücretli servis yoktur:
     • Anlama: mevcut kural tabanlı ayrıştırıcı (`parseNaturalQuery` +
       `autoResolve`), TARAYICIDA çalışır; metin sunucuya gönderilmez.
     • Hafıza: her mesaj önceki kriterlerin üstüne işlenir
       (`mergeCriteria`); eksik bölge / kişi / tarih sorulur.
     • Geçmiş: sohbetler YALNIZ ziyaretçinin tarayıcısında saklanır
       (`kalko-history`), istenince silinir.
     • Dinleme: mevcut `useSpeechRecognition`. Metin yalnız kutuya
       yazılır; arama kullanıcı gönderince başlar.
     • Konuşma: önceden üretilmiş sabit cümle dosyaları
       (`public/kalko/ses/<dil>/<kimlik>.mp3`, kalko-voice-lines); dosya
       yoksa tarayıcının kendi sesi. Çalışırken ses servisine istek yok.
   Sonuç: mevcut `/arama` adresi (`buildAiSearchHref`) — arama, fiyat ve
   rezervasyon mantığına dokunulmaz.
   =============================================================== */

export type KalkoOverlayProps = {
  locale?: Locale;
  onClose: () => void;
  /** Acentanın marka rengi (çatı, panjur, kapı). */
  accent?: string;
  /** Acentanın WhatsApp bağlantısı (ayarlar); varsa "WhatsApp'tan devam et". */
  whatsappHref?: string | null;
  /** Kullanım analizi: sohbet nereden açıldı. */
  source?: "companion" | "hero" | "bubble";
};

type Phase = "ready" | "thinking" | "talking" | "found" | "nothing" | "error";

const MAX_QUERY = 300;
const THINK_MS = 900;
const SOUND_KEY = "kalko-ses";
const GUEST_QUICK = [2, 4, 6, 8];

function readSoundPref(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "0";
  } catch {
    return true;
  }
}

const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

function freshConversation(): KalkoConversation {
  return { id: newConversationId(), at: Date.now(), title: "", turns: [], criteria: null, href: null };
}

export default function KalkoOverlay({
  locale = DEFAULT_LOCALE,
  onClose,
  accent = "#02aae5",
  whatsappHref = null,
  source = "hero",
}: KalkoOverlayProps) {
  const dict = getDictionary(locale).home;
  const t = dict.kalko;
  const ai = dict.aiSearch;
  const titleId = useId();
  const historyTitleId = useId();
  const voiceStatusId = useId();

  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState<Phase>("ready");
  const [mood, setMood] = useState<KalkoMood>("idle");
  const [bubble, setBubble] = useState(t.greeting);
  const [mouth, setMouth] = useState(0);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [sound, setSound] = useState(readSoundPref);
  /* "Yazıyor" yalnız son tuştan sonraki kısa süre: kutu odakta diye gözler fareyi bırakmaz. */
  const [typing, setTyping] = useState(false);
  const typingTimerRef = useRef(0);
  const [conv, setConv] = useState<KalkoConversation>(freshConversation);
  const [history, setHistory] = useState<KalkoConversation[]>(() => loadHistory());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [followUp, setFollowUp] = useState<FollowUp>(null);
  const [vocab, setVocab] = useState<Vocabulary | null>(null);
  /* 🌅 Sahne ziyaretçinin saatine göre (sabah / öğlen / akşamüstü / gece). */
  const [phaseOfDay] = useState(() => currentPhase());
  const scene = SCENES[phaseOfDay];

  const stopSpeechRef = useRef<() => void>(() => {});
  const moodTimerRef = useRef(0);
  const mascotRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const historyButtonRef = useRef<HTMLButtonElement>(null);
  const runSeqRef = useRef(0);
  const today = useMemo(() => todayIstanbulYmd(), []);
  const lang = speechLangFor(locale);

  /* Sözlük etiketler için bir kez yüklenir (aynı istek önbellekten gelir). */
  useEffect(() => {
    let alive = true;
    loadAiVocabulary()
      .then((v) => alive && setVocab(v))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  /** Sohbeti günceller ve geçmişe yazar (yalnız bu tarayıcı). */
  /* 📊 Kullanım analizi: açılış bir kez sayılır (metin gönderilmez). */
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    trackKalko({ event: "open", locale, source });
  }, [locale, source]);
  /** Son gönderilen metin sesle mi yazıldı (analiz için). */
  const voiceUsedRef = useRef(false);

  const saveConv = useCallback((next: KalkoConversation) => {
    setConv(next);
    setHistory(upsertConversation(next));
  }, []);

  /* 🔊 Konuşma: bitince `after` hâline geçer. */
  const say = useCallback(
    (text: string, after: KalkoMood, lines: VoiceLineId[]) => {
      stopSpeechRef.current();
      setBubble(text);
      setMood("talk");
      setPhase((p) => (p === "thinking" ? "talking" : p));
      stopSpeechRef.current = speakLines(
        { urls: lines.map((id) => voiceLineUrl(locale, id)), group: locale },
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
    [lang, locale, sound]
  );

  /** Kısa efekt cümlesi (düşünme, dokunma): ağız/hâl değişmez; dosya yoksa sessiz. */
  const blurb = useCallback(
    (id: VoiceLineId) => {
      if (!sound) return;
      stopSpeechRef.current();
      stopSpeechRef.current = speakLines(
        { urls: [voiceLineUrl(locale, id)], group: locale },
        "",
        { lang, audible: true },
        { onMouth: () => {} }
      );
    },
    [lang, locale, sound]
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

  /* Açılış: odak + kaydırma kilidi; kapanışta konuşma susar. */
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      stopSpeechRef.current();
      window.clearTimeout(moodTimerRef.current);
      window.clearTimeout(typingTimerRef.current);
    };
  }, []);

  /* 👋 Açılışta Kalko kendini tanıtır (ses açıksa). */
  const greetedRef = useRef(false);
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;
    say(t.greeting, "idle", ["greeting"]);
  }, [say, t.greeting]);

  /* Kapatma: ses susar, dinleme biter, pencere kapanır. Sonuç bağlantısına
     tıklanınca da çağrılır: köşedeki Kalko sayfa geçişlerinde yerinde
     kaldığı için pencere kendiliğinden kapanmaz, arama sayfasının önünde
     kalırdı. */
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
      if (historyOpen) {
        setHistoryOpen(false);
        historyButtonRef.current?.focus();
        return;
      }
      close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, voice, historyOpen]);

  const run = async (text: string, input: "text" | "voice" | "chip" | "quick" = "text") => {
    voice.detach();
    const q = text.trim();
    if (q.length < 2) {
      say(t.emptyQuery, "idle", ["empty-query"]);
      return;
    }
    const seq = ++runSeqRef.current;
    stopSpeechRef.current();
    setQuery("");
    setFollowUp(null);
    const base: KalkoConversation = touch({
      ...conv,
      title: conv.title || q,
      turns: [...conv.turns, { role: "user", text: q }],
    });
    setConv(base);
    setPhase("thinking");
    setMood("think");
    setBubble(t.statusThinking);
    blurb("thinking");
    try {
      const [vocabulary] = await Promise.all([loadAiVocabulary(), new Promise((r) => window.setTimeout(r, THINK_MS))]);
      if (seq !== runSeqRef.current) return;
      const parsed = ParseResultSchema.parse(parseNaturalQuery(q, vocabulary, { today, locale }));
      const { criteria: next, hasCriteria } = autoResolve(parsed, vocabulary);
      const prev = base.criteria;
      const usable = hasCriteria || (prev !== null && parsed.negated.length > 0);
      const merged = usable ? mergeCriteria(prev, next, parsed, vocabulary) : null;

      if (!merged || !hasAnyCriteria(merged)) {
        const [msg, line]: [string, VoiceLineId] = prev
          ? [t.nothingKeep, "nothing-keep"]
          : pick<[string, VoiceLineId]>([
              [t.nothing1, "nothing-1"],
              [t.nothing2, "nothing-2"],
            ]);
        saveConv({ ...base, turns: [...base.turns, { role: "kalko", text: msg }] });
        if (prev) setFollowUp(nextQuestion(prev));
        trackKalko({ event: "message", locale, input, understood: false });
        say(msg, "sad", [line]);
        return;
      }

      const href = buildAiSearchHref(merged, vocabulary, locale);
      const reply = buildKalkoReply(parsed, merged, vocabulary, locale, { ...t, found: prev ? t.updated : t.found });
      const fq = nextQuestion(merged);
      const [question, questionLine]: [string, VoiceLineId] =
        fq === "region"
          ? [t.askRegion, "ask-region"]
          : fq === "guests"
            ? [t.askGuests, "ask-guests"]
            : fq === "dates"
              ? [t.askDates, "ask-dates"]
              : [t.allSet, "all-set"];
      const full = `${reply.text} ${question}`;
      saveConv({ ...base, criteria: merged, href, turns: [...base.turns, { role: "kalko", text: full }] });
      setFollowUp(fq);
      /* Sesli kısım sabit cümlelerden; ayrıntılar ekranda etiket olarak. */
      const lines: VoiceLineId[] = [prev ? "updated" : "found"];
      if (reply.notes.date) lines.push("date-note");
      if (reply.notes.unsupported) lines.push("unsupported-note");
      lines.push(questionLine);
      trackKalko({
        event: "message",
        locale,
        input,
        understood: true,
        hasRegion: merged.regionIds.length > 0,
        hasGuests: merged.guests !== null,
        hasDates: merged.start !== null && merged.end !== null,
        hasExtras: (merged.typeIds?.length ?? 0) > 0 || merged.featureIds.length > 0,
        regionIds: merged.regionIds.slice(0, 10),
      });
      say(full, "found", lines);
    } catch {
      if (seq !== runSeqRef.current) return;
      setPhase("error");
      say(t.error, "sad", ["error"]);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (phase === "thinking") return;
    const input = voiceUsedRef.current ? "voice" : "text";
    voiceUsedRef.current = false;
    void run(query, input);
  };

  const startNew = () => {
    runSeqRef.current++;
    stopSpeechRef.current();
    voice.cancel();
    setQuery("");
    setConv(freshConversation());
    setFollowUp(null);
    setPhase("ready");
    setMood("idle");
    setBubble(t.greeting);
    setHistoryOpen(false);
    inputRef.current?.focus();
  };

  /** Sonuç bağlantısı: analiz + pencereyi kapat (sayfa geçişinde açık kalmasın). */
  const openResults = () => {
    trackKalko({ event: "results_click", locale });
    close();
  };

  const resume = (c: KalkoConversation) => {
    trackKalko({ event: "history_resume", locale });
    runSeqRef.current++;
    stopSpeechRef.current();
    setConv(c);
    const lastKalko = [...c.turns].reverse().find((x) => x.role === "kalko");
    setBubble(lastKalko?.text ?? t.greeting);
    setFollowUp(c.criteria ? nextQuestion(c.criteria) : null);
    setPhase(c.href ? "found" : "ready");
    setMood(c.href ? "found" : "idle");
    setHistoryOpen(false);
    inputRef.current?.focus();
  };

  /* ✖ Etiketten tek kriter kaldırma (konuşmadan, anında). */
  const dropCriterion = (key: CriterionKey, label: string) => {
    if (!conv.criteria || !vocab) return;
    const c: ConfirmedCriteria = removeCriterion(conv.criteria, key);
    const any = hasAnyCriteria(c);
    const msg = t.removed.replace("{label}", label);
    saveConv(
      touch({
        ...conv,
        criteria: any ? c : null,
        href: any ? buildAiSearchHref(c, vocab, locale) : null,
        turns: [...conv.turns, { role: "kalko", text: msg }],
      })
    );
    setFollowUp(any ? nextQuestion(c) : null);
    if (!any) setPhase("ready");
    say(msg, any ? "found" : "idle", ["removed"]);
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
      x: (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 3),
      y: (e.clientY - (r.top + r.height * 0.55)) / (window.innerHeight / 3),
    });
  };
  const typingLook = { x: -0.6 + Math.min(1.2, query.length / 38), y: 0.9 };

  /* 🖐️ Kalko'ya dokununca kısa bir tepki. */
  const poke = () => {
    if (phase === "thinking" || mood === "talk") return;
    const prev = mood;
    setMood("ouch");
    const [line, id] = pick<[string, VoiceLineId]>([
      [t.ouch1, "ouch-1"],
      [t.ouch2, "ouch-2"],
      [t.ouch3, "ouch-3"],
    ]);
    setBubble(line);
    blurb(id);
    window.clearTimeout(moodTimerRef.current);
    moodTimerRef.current = window.setTimeout(() => setMood(prev === "ouch" ? "idle" : prev), 1100);
  };

  const shownMood: KalkoMood = mood === "talk" || mood === "ouch" || phase === "thinking" ? mood : listening ? "listen" : mood;
  const statusText =
    phase === "thinking" ? t.statusThinking : mood === "talk" ? t.statusTalking : listening ? t.statusListening : t.statusReady;
  const busy = phase === "thinking";
  const started = conv.turns.length > 0;
  const lastUser = [...conv.turns].reverse().find((x) => x.role === "user");
  const chips =
    conv.criteria && vocab
      ? criteriaChips(conv.criteria, vocab, locale, t, (s, e) => formatRange(s, e, locale))
      : [];
  /* 🧱 Çatı: anlatıldıkça kiremit sıraları yerine oturur (alttan üste). */
  const c0 = conv.criteria;
  const roofTiles = [
    Boolean(c0 && c0.regionIds.length > 0),
    Boolean(c0 && c0.guests),
    Boolean(c0 && c0.start && c0.end),
    Boolean(c0 && ((c0.typeIds && c0.typeIds.length > 0) || c0.typeId || c0.featureIds.length > 0)),
  ] as const;
  const roofCount = roofTiles.filter(Boolean).length;
  /* 💬 WhatsApp'a devretme: anlaşılanlar + arama bağlantısı hazır mesajda. */
  const waHref =
    whatsappHref && conv.href && chips.length > 0
      ? whatsappWithText(
          whatsappHref,
          t.whatsappMessage
            .replace("{parts}", chips.map((c) => c.label).join(", "))
            .replace("{url}", `${window.location.origin}${conv.href}`)
        )
      : null;
  const examples = [
    { label: t.chip1Label, query: t.chip1Query },
    { label: t.chip2Label, query: t.chip2Query },
    { label: t.chip3Label, query: t.chip3Query },
    { label: t.chip4Label, query: t.chip4Query },
  ];
  const quickReplies =
    followUp === "region"
      ? t.quickRegions.split("|").map((r) => ({ label: r, query: r }))
      : followUp === "guests"
        ? GUEST_QUICK.map((n) => ({ label: t.guests.replace("{n}", String(n)), query: t.guests.replace("{n}", String(n)) }))
        : [];
  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    [locale]
  );
  const pastConversations = history.filter((c) => c.id !== conv.id);

  const pill =
    "inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-[#062f4d]/55 px-4 text-[13.5px] font-medium backdrop-blur-md hover:bg-[#062f4d]/75 focus:outline-none focus-visible:ring-2 focus-visible:ring-white";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onPointerMove={onPointerMove}
      /* Her dokunuş / tuş, ses oynatıcısının kilidini açık tutar (Safari / iOS). */
      onPointerDownCapture={unlockKalkoAudio}
      onKeyDownCapture={unlockKalkoAudio}
      className="fixed inset-0 z-[200] flex flex-col overflow-y-auto bg-[#0b1f3a] text-white"
    >
      <KalkoScene phase={phaseOfDay} />
      <style>{`.kalko-key{animation:kalkoKey .6s cubic-bezier(.3,1.5,.5,1) both}@keyframes kalkoKey{from{opacity:0;transform:translateY(-18px) scale(.8)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.kalko-key{animation:none}}`}</style>

      <header className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <button
            ref={historyButtonRef}
            type="button"
            onClick={() => {
              setConfirmClear(false);
              setHistoryOpen((o) => !o);
            }}
            aria-expanded={historyOpen}
            className={pill}
          >
            <History size={16} aria-hidden />
            {t.historyButton}
            {history.length > 0 && (
              <span className="rounded-full bg-[#ffd23f] px-1.5 text-[11px] font-bold text-[#1d1b33]">{history.length}</span>
            )}
          </button>
          <h2 id={titleId} className="rounded-full bg-[#062f4d]/55 px-3 py-1 text-[20px] font-bold tracking-tight backdrop-blur-md">
            {t.name}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#062f4d]/55 px-3 py-1.5 text-[13px] text-white/90 backdrop-blur-md">
            <span aria-hidden className={`h-2 w-2 rounded-full ${busy ? "bg-[#ffd23f]" : "bg-[#5ef2a0]"}`} />
            <span role="status">{statusText}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={toggleSound} aria-pressed={sound} className={pill}>
            {sound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
            {sound ? t.soundOn : t.soundOff}
          </button>
          <button type="button" onClick={startNew} className={pill}>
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

      {historyOpen && (
        <aside
          aria-labelledby={historyTitleId}
          className="absolute inset-y-0 left-0 z-10 flex w-full max-w-sm flex-col gap-4 overflow-y-auto bg-[#062f4d]/95 p-5 shadow-[20px_0_60px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 id={historyTitleId} className="text-[18px] font-bold">
              {t.historyTitle}
            </h3>
            <button
              type="button"
              onClick={() => {
                setHistoryOpen(false);
                historyButtonRef.current?.focus();
              }}
              aria-label={t.historyClose}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          <p className="text-[12.5px] leading-snug text-white/75">{t.historyPrivacy}</p>

          {started && (
            <section aria-label={t.historyCurrent} className="rounded-2xl bg-white/10 p-3">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/70">{t.historyCurrent}</p>
              <ol className="flex flex-col gap-1.5 text-[13.5px] leading-snug">
                {conv.turns.map((turn, i) => (
                  <li key={i} className={turn.role === "user" ? "text-[#ffd23f]" : "text-white"}>
                    <span className="font-semibold">{turn.role === "user" ? t.you : t.name}:</span> {turn.text}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {pastConversations.length === 0 ? (
            <p className="text-[14px] text-white/80">{t.historyEmpty}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pastConversations.map((c) => (
                <li key={c.id} className="rounded-2xl border border-white/15 p-3">
                  <p className="text-[14px] font-semibold leading-snug">{c.title}</p>
                  <p className="mt-0.5 text-[12px] text-white/70">{dateFmt.format(new Date(c.at))}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => resume(c)}
                      className="min-h-10 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#062f4d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
                    >
                      {t.historyResume}
                    </button>
                    {c.href && (
                      <Link
                        href={c.href}
                        onClick={openResults}
                        className="inline-flex min-h-10 items-center rounded-full border border-white/40 px-3.5 text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        {t.showResults}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {history.length > 0 &&
            (confirmClear ? (
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span>{t.historyClearConfirm}</span>
                <button
                  type="button"
                  onClick={() => {
                    clearHistory();
                    setHistory([]);
                    setConfirmClear(false);
                  }}
                  className="min-h-10 rounded-full bg-[#ff4f6d] px-3.5 font-semibold text-[#1d1b33] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t.historyClearYes}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-10 rounded-full border border-white/40 px-3.5 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t.historyClearNo}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-10 items-center gap-2 self-start rounded-full px-2 text-[13px] text-white/85 underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Trash2 size={14} aria-hidden />
                {t.historyClear}
              </button>
            ))}
        </aside>
      )}

      <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 pb-10">
        <button
          ref={mascotRef}
          type="button"
          onClick={poke}
          aria-label={t.poke}
          className="mt-1 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.32),rgba(255,255,255,0.08)_70%,transparent)] p-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/70"
        >
          <KalkoMascot
            mood={shownMood}
            accent={accent}
            size={440}
            night={scene.night}
            roofTiles={roofTiles}
            doorOpen={Boolean(conv.href) && !busy}
            running={busy}
            lookX={typing ? typingLook.x : look.x}
            lookY={typing ? typingLook.y : look.y}
            mouth={mouth}
            className="h-auto w-[min(78vw,50vh,440px)]"
          />
        </button>

        <p className="sr-only" aria-live="polite">
          {t.roofProgress.replace("{n}", String(roofCount))}
        </p>
        {!started && (
          <p className="mt-1 rounded-full bg-[#062f4d]/55 px-4 py-1.5 text-[13px] text-white/90 backdrop-blur-md">{t.roofHint}</p>
        )}

        {lastUser && (
          <p className="mt-2 max-w-full truncate rounded-full bg-white/12 px-4 py-1.5 text-[13.5px] text-white/90">
            <span className="font-semibold text-[#ffd23f]">{t.you}:</span> {lastUser.text}
          </p>
        )}

        <div
          aria-live="polite"
          className="relative mt-3 w-full rounded-3xl border border-white/25 bg-[#062f4d]/55 px-6 py-5 text-center text-[18px] font-semibold leading-snug shadow-[0_20px_50px_-24px_rgba(0,0,0,0.5)] backdrop-blur-xl md:text-[20px]"
        >
          <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l border-t border-white/25 bg-[#0a5f8f]" />
          {bubble}
        </div>

        {chips.length > 0 && !busy && (
          <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label={t.criteriaLabel}>
            {chips.map((c) => (
              <li key={c.label}>
                <button
                  type="button"
                  onClick={() => dropCriterion(c.key, c.label)}
                  aria-label={t.removeCriterion.replace("{label}", c.label)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/15 pl-3.5 pr-2.5 text-[13.5px] font-medium hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {c.label}
                  <X size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        {conv.href && !busy && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={conv.href}
              onClick={openResults}
              className="kalko-key inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ffd23f] px-7 text-[15px] font-bold text-[#1d1b33] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)] transition-transform hover:-translate-y-[1px] focus:outline-none focus-visible:ring-4 focus-visible:ring-white motion-reduce:transition-none"
            >
              <KeyRound size={18} aria-hidden />
              {t.showResults}
            </Link>
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  stopSpeechRef.current();
                  trackKalko({ event: "whatsapp_click", locale });
                }}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0f7a36] px-6 text-[15px] font-bold text-white shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)] focus:outline-none focus-visible:ring-4 focus-visible:ring-white"
              >
                <MessageCircle size={18} aria-hidden />
                {t.whatsappContinue}
              </a>
            )}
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
                setTyping(true);
                window.clearTimeout(typingTimerRef.current);
                typingTimerRef.current = window.setTimeout(() => setTyping(false), 1500);
              }}
              placeholder={started ? t.placeholderMore : t.placeholder}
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
                if (!voice.active) {
                  voiceUsedRef.current = true;
                  trackKalko({ event: "voice", locale });
                }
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

        {!busy && (quickReplies.length > 0 || followUp === "dates") && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {quickReplies.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => void run(c.query, "quick")}
                className="min-h-10 rounded-full border border-white/50 bg-white px-4 text-[13.5px] font-semibold text-[#062f4d] hover:bg-[#ffd23f] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
              >
                {c.label}
              </button>
            ))}
            {followUp === "dates" && <span className="text-[13.5px] text-white/85">{t.datesHint}</span>}
          </div>
        )}

        {!started && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[13px] font-medium text-white/85">{t.chipsLabel}</span>
            {examples.map((c) => (
              <button
                key={c.label}
                type="button"
                disabled={busy}
                onClick={() => void run(c.query, "chip")}
                className="min-h-10 rounded-full border border-white/40 bg-white/12 px-4 text-[13.5px] font-medium backdrop-blur-md hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        <p className="mt-auto pt-10 text-[12px] text-white/70">{t.poweredBy}</p>
      </main>
    </div>,
    document.body
  );
}
