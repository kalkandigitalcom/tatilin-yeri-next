/* ===============================================================
   🏠 KALKO KULLANIM OLAYI — ŞEMA (client + server ortak, saf)
   ===============================================================
   Kişisel veri İÇERMEZ: yazılan metin, IP, tarayıcı bilgisi yok.
   `visitor` yalnız çerez onayı verilmişse gelen rastgele anonim
   kimliktir. Tablo: public.kalko_events (migration 111).
   =============================================================== */

import { z } from "zod";

export const KALKO_EVENTS = ["open", "message", "voice", "results_click", "whatsapp_click", "history_resume"] as const;
export const KALKO_SOURCES = ["companion", "hero", "bubble"] as const;
export const KALKO_INPUTS = ["text", "voice", "chip", "quick"] as const;

export const KalkoEventSchema = z
  .object({
    event: z.enum(KALKO_EVENTS),
    locale: z.enum(["tr", "en", "de"]),
    visitor: z
      .string()
      .regex(/^[a-z0-9]{16,40}$/)
      .nullable()
      .optional(),
    source: z.enum(KALKO_SOURCES).nullable().optional(),
    input: z.enum(KALKO_INPUTS).nullable().optional(),
    understood: z.boolean().nullable().optional(),
    hasRegion: z.boolean().nullable().optional(),
    hasGuests: z.boolean().nullable().optional(),
    hasDates: z.boolean().nullable().optional(),
    hasExtras: z.boolean().nullable().optional(),
    regionIds: z
      .array(z.string().regex(/^[A-Za-z0-9:_-]{1,64}$/))
      .max(10)
      .nullable()
      .optional(),
  })
  .strict();

export type KalkoEvent = z.infer<typeof KalkoEventSchema>;
