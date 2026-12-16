"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

import { getDictionary } from "@/lib/i18n/get-dictionary";
import { localeOfPath } from "@/lib/i18n/routing/url";

import KalkoMascot, { type KalkoMood } from "./KalkoMascot";
import type { KalkoOverlayProps } from "./KalkoOverlay";
import { KALKO_OPEN_EVENT } from "./kalko-events";

/* ===============================================================
   🏠 KALKO — SİTEDE YOL ARKADAŞI (köşedeki mini Kalko)
   ===============================================================
   Public sayfaların sol alt köşesinde küçük bir Kalko durur:
     • Tıklanınca "Kalko ile Villa Bul" sohbeti her sayfadan açılır.
       Hero'daki düğme de `kalko:open` olayıyla burayı açar.
     • Favoriye eklenince sevinir ("Kaydettim!") — mevcut favori
       olayını (`maki:favorites:change`) yalnız DİNLER; favori kodu
       değişmez.
     • Villa sayfasında oturum başına bir kez ipucu verir.
     • Rezervasyon onay sayfasında kutlar.
     • × ile oturum boyunca gizlenir (sessionStorage).
   Ses çalmaz (otomatik ses yok); yalnız konuşma balonu ve hâl.
   Sohbet penceresinin kodu yalnız niyet edilince yüklenir.
   =============================================================== */

const FAV_KEY = "maki_favorites";
const FAV_EVENT = "maki:favorites:change";
const HIDE_KEY = "kalko-gizli";
const TIP_KEY = "kalko-ipucu";
const HELLO_KEY = "kalko-selam";

const VILLA_PATH = /\/(kiralik-villa|villa)\/[^/]+\/?$/;
const BOOKED_PATH = /\/(rezervasyon\/basarili|booking\/success|buchung\/erfolg)\/?$/;

function readFavCount(): number {
  try {
    const arr = JSON.parse(window.localStorage.getItem(FAV_KEY) || "[]");
    return Array.isArray(arr) ? arr.length : 0;
  } catch {
    return 0;
  }
}

function sessionFlag(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function setSessionFlag(key: string): void {
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    /* yok say */
  }
}

const subscribeNoop = () => () => {};

export default function KalkoCompanion({ whatsappHref }: { whatsappHref: string | null }) {
  const pathname = usePathname() ?? "/";
  const locale = localeOfPath(pathname);
  const t = getDictionary(locale).home.kalko;

  /* SSR'de gizli; istemcide oturum tercihi okunur (hydration uyumlu). */
  const storedHidden = useSyncExternalStore(subscribeNoop, () => sessionFlag(HIDE_KEY), () => true);
  const [hiddenNow, setHiddenNow] = useState(false);
  const hidden = storedHidden || hiddenNow;

  const [open, setOpen] = useState(false);
  const [Overlay, setOverlay] = useState<ComponentType<KalkoOverlayProps> | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [mood, setMood] = useState<KalkoMood>("idle");
  const timerRef = useRef(0);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(() => {
    if (Overlay) return;
    import("./KalkoOverlay")
      .then((m) => setOverlay(() => m.default))
      .catch(() => {});
  }, [Overlay]);

  const openChat = useCallback(() => {
    load();
    setBubble(null);
    setOpen(true);
  }, [load]);

  /** Kısa tepki: balon + hâl, sonra sakinleşir. */
  const react = useCallback((text: string, m: KalkoMood, ms: number) => {
    window.clearTimeout(timerRef.current);
    setBubble(text);
    setMood(m);
    timerRef.current = window.setTimeout(() => {
      setBubble(null);
      setMood("idle");
    }, ms);
  }, []);

  /* Hero (veya başka bir yer) "Kalko'yu aç" derse burası açar. */
  useEffect(() => {
    const onOpen = (e: Event) => {
      e.preventDefault();
      openChat();
    };
    window.addEventListener(KALKO_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(KALKO_OPEN_EVENT, onOpen);
  }, [openChat]);

  /* ❤️ Favoriye eklenince sevinir (yalnız dinler). */
  useEffect(() => {
    let last = readFavCount();
    const onFav = () => {
      const now = readFavCount();
      if (now > last) react(t.companionFavSaved, "found", 3500);
      last = now;
    };
    window.addEventListener(FAV_EVENT, onFav);
    return () => window.removeEventListener(FAV_EVENT, onFav);
  }, [react, t.companionFavSaved]);

  /* Sayfaya göre: rezervasyon kutlaması, villa ipucu, oturumda bir kez selam. */
  useEffect(() => {
    if (hidden) return;
    let delayTimer = 0;
    if (BOOKED_PATH.test(pathname)) {
      delayTimer = window.setTimeout(() => react(t.companionBooked, "found", 7000), 800);
    } else if (VILLA_PATH.test(pathname) && !sessionFlag(TIP_KEY)) {
      delayTimer = window.setTimeout(() => {
        setSessionFlag(TIP_KEY);
        react(t.companionVillaTip, "idle", 7000);
      }, 4000);
    } else if (!sessionFlag(HELLO_KEY)) {
      delayTimer = window.setTimeout(() => {
        setSessionFlag(HELLO_KEY);
        react(t.companionHello, "idle", 6000);
      }, 8000);
    }
    return () => window.clearTimeout(delayTimer);
  }, [pathname, hidden, react, t.companionBooked, t.companionVillaTip, t.companionHello]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const hide = () => {
    setSessionFlag(HIDE_KEY);
    setHiddenNow(true);
    setBubble(null);
  };

  return (
    <>
      {!hidden && !open && (
        <div className="fixed bottom-24 left-3 z-40 flex items-end gap-2 print:hidden md:bottom-6 md:left-5">
          <div className="relative">
            <button
              ref={buttonRef}
              type="button"
              onClick={openChat}
              onMouseEnter={load}
              onFocus={load}
              aria-haspopup="dialog"
              aria-label={t.companionOpen}
              className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-2 border-[#ffd23f] bg-white shadow-[0_14px_30px_-12px_rgba(11,31,58,0.55)] transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#02aae5]/50 motion-reduce:transition-none"
            >
              <KalkoMascot size={64} accent="#02aae5" mood={mood} />
            </button>
            <button
              type="button"
              onClick={hide}
              aria-label={t.companionHide}
              className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#1d1b33] text-white shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
            >
              <X size={12} aria-hidden />
            </button>
          </div>
          <div aria-live="polite" className="max-w-[220px]">
            {bubble && (
              <button
                type="button"
                onClick={openChat}
                className="mb-6 rounded-2xl rounded-bl-sm border border-[#1d1b33]/10 bg-white px-3.5 py-2.5 text-left text-[13.5px] font-medium leading-snug text-[#1d1b33] shadow-[0_12px_28px_-14px_rgba(11,31,58,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#02aae5]"
              >
                {bubble}
              </button>
            )}
          </div>
        </div>
      )}
      {open && Overlay && (
        <Overlay
          locale={locale}
          whatsappHref={whatsappHref}
          onClose={() => {
            setOpen(false);
            window.setTimeout(() => buttonRef.current?.focus(), 0);
          }}
        />
      )}
    </>
  );
}
