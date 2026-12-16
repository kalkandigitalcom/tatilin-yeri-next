/* ===============================================================
   🗂️ KALKO SOHBET GEÇMİŞİ — YALNIZ ZİYARETÇİNİN TARAYICISINDA
   ===============================================================
   Her ziyaretçinin Kalko sohbetleri kendi tarayıcısında
   (`localStorage`, anahtar `kalko-gecmis`) saklanır; sunucuya,
   veritabanına veya başka bir yere GÖNDERİLMEZ. Ziyaretçi geri
   geldiğinde eski sohbetlerini görür, kaldığı yerden devam eder
   veya geçmişi tek tıkla siler.
   • Depolama yoksa / dolu / bozuksa sessizce boş geçmişle çalışır.
   • Okunan veri zod ile doğrulanır (elle değiştirilmiş veri güvenilmez).
   • Sınırlar: en çok 15 sohbet, sohbet başına 40 mesaj.
   =============================================================== */

import { z } from "zod";

import { ConfirmedCriteriaSchema, type ConfirmedCriteria } from "@/lib/ai-search/schema";

export const HISTORY_KEY = "kalko-gecmis";
export const MAX_CONVERSATIONS = 15;
export const MAX_TURNS = 40;

const TurnSchema = z.object({
  role: z.enum(["user", "kalko"]),
  text: z.string().max(1000),
});

const ConversationSchema = z.object({
  id: z.string().min(1).max(64),
  /** Son güncelleme (ms). */
  at: z.number().int().nonnegative(),
  title: z.string().max(160),
  turns: z.array(TurnSchema).max(MAX_TURNS),
  criteria: ConfirmedCriteriaSchema.nullable(),
  href: z.string().max(2000).nullable(),
});

export type KalkoTurn = z.infer<typeof TurnSchema>;
export type KalkoConversation = {
  id: string;
  at: number;
  title: string;
  turns: KalkoTurn[];
  criteria: ConfirmedCriteria | null;
  href: string | null;
};

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Geçmişi okur (en yeni önce). Bozuk kayıtlar atlanır. */
export function loadHistory(store: StorageLike | null = storage()): KalkoConversation[] {
  if (!store) return [];
  try {
    const raw = store.getItem(HISTORY_KEY);
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: KalkoConversation[] = [];
    for (const item of arr) {
      const r = ConversationSchema.safeParse(item);
      if (r.success) out.push(r.data as KalkoConversation);
    }
    return out.sort((a, b) => b.at - a.at).slice(0, MAX_CONVERSATIONS);
  } catch {
    return [];
  }
}

function write(list: KalkoConversation[], store: StorageLike | null): void {
  if (!store) return;
  try {
    store.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {
    /* depolama dolu / kapalı: geçmiş tutulmaz, sohbet çalışmaya devam eder */
  }
}

/** Sohbeti ekler ya da günceller; listeyi (en yeni önce) döner. Boş sohbet kaydedilmez. */
export function upsertConversation(conv: KalkoConversation, store: StorageLike | null = storage()): KalkoConversation[] {
  const list = loadHistory(store).filter((c) => c.id !== conv.id);
  if (conv.turns.some((t) => t.role === "user")) {
    list.unshift({ ...conv, turns: conv.turns.slice(-MAX_TURNS), title: conv.title.slice(0, 160) });
  }
  const next = list.slice(0, MAX_CONVERSATIONS);
  write(next, store);
  return next;
}

export function clearHistory(store: StorageLike | null = storage()): void {
  try {
    store?.removeItem(HISTORY_KEY);
  } catch {
    /* yok say */
  }
}

/** Sohbetin "son güncelleme" zamanını şimdiye çeker. */
export function touch(conv: KalkoConversation): KalkoConversation {
  return { ...conv, at: Date.now() };
}

export function newConversationId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
