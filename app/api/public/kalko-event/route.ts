import { applyRateLimit } from "@/lib/rate-limit";
import { getPgPool } from "@/lib/db/pg.client";
import { KalkoEventSchema } from "@/lib/kalko/event-schema";

/* ===============================================================
   🏠 POST /api/public/kalko-event — KALKO KULLANIM OLAYI
   ===============================================================
   Tarayıcı (navigator.sendBeacon) → hız sınırı ("kalko", IP başına
   60/dk) → zod (katı şema, bilinmeyen alan reddedilir) → tek INSERT
   (public.kalko_events, migration 111).
   Kişisel veri yazılmaz: metin, IP, user-agent SAKLANMAZ.
   Hata hâlinde de sitenin akışı etkilenmez: istemci cevabı beklemez.
   =============================================================== */

const MAX_BODY = 2048;

export async function POST(req: Request): Promise<Response> {
  const limited = await applyRateLimit(req, "kalko");
  if (limited) return limited;

  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return new Response(null, { status: 400 });
  }
  if (raw.length === 0 || raw.length > MAX_BODY) return new Response(null, { status: 400 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = KalkoEventSchema.safeParse(json);
  if (!parsed.success) return new Response(null, { status: 400 });
  const e = parsed.data;

  try {
    await getPgPool().query(
      `INSERT INTO public.kalko_events
         (event, locale, visitor, source, input, understood, has_region, has_guests, has_dates, has_extras, region_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        e.event,
        e.locale,
        e.visitor ?? null,
        e.source ?? null,
        e.input ?? null,
        e.understood ?? null,
        e.hasRegion ?? null,
        e.hasGuests ?? null,
        e.hasDates ?? null,
        e.hasExtras ?? null,
        e.regionIds && e.regionIds.length ? e.regionIds : null,
      ]
    );
  } catch {
    /* Tablo yoksa (migration 111 uygulanmadı) ya da DB geçici hata: sessiz. */
    return new Response(null, { status: 202 });
  }
  return new Response(null, { status: 204 });
}
