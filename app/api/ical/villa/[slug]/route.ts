import "server-only";

import { dbAdminNative as dbAdmin } from "@/lib/db/native";
import { reservationRepository } from "@/lib/db/reservation.repository";
import { buildVillaIcal } from "@/lib/ical-export";
import { applyRateLimit } from "@/lib/rate-limit";

/* ===============================================================
   🗓️ /api/ical/villa/[slug] — iCAL EXPORT (public feed)
   ===============================================================
   Admin → Villa düzenle → iCal kartında gösterilen "export URL".
   Airbnb / Booking / VRBO bu adresi periyodik çeker.

   KAYNAK: `get_villa_blocked_ranges` RPC (public takvim ile AYNI):
     - reservations (pending + confirmed)
     - manual_reservations (tüm bloklar)
   external_calendar_events BİLEREK DAHİL DEĞİL: platformdan gelen
   bloğu aynı platforma geri yansıtmak "yankı" döngüsü yaratır
   (iptal edilen rezervasyon kapalı kalır).

   HATA: DB hatasında 500 döner — ASLA boş takvim dönmez. Boş takvim
   platformda tüm tarihleri açardı (overbooking riski); 500'de
   platform son başarılı veriyi korur.
   =============================================================== */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function todayMinusDays(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ slug: string }> }
): Promise<Response> {
  const limited = await applyRateLimit(req, "availability");
  if (limited) return limited;

  const { slug: rawSlug } = await ctx.params;
  /* Bazı platformlar ".ics" uzantısı ister → `/slug.ics` de kabul. */
  const slug = decodeURIComponent(String(rawSlug || ""))
    .trim()
    .replace(/\.ics$/i, "");

  if (!slug || slug.length > 200) {
    return new Response("Not found", { status: 404 });
  }

  const { data: villa, error: villaError } = await dbAdmin
    .from("villa")
    .select("id, title, deleted_at")
    .eq("slug", slug)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();

  if (villaError) {
    console.error("[ical.export] villa lookup FAILED", villaError.message);
    return new Response("Calendar temporarily unavailable", { status: 500 });
  }
  const row = villa as { id?: string; title?: string } | null;
  if (!row?.id) {
    return new Response("Not found", { status: 404 });
  }

  const { data: ranges, error } = await reservationRepository.getBlockedRanges(
    String(row.id)
  );
  if (error) {
    console.error("[ical.export] get_villa_blocked_ranges FAILED", error.message);
    return new Response("Calendar temporarily unavailable", { status: 500 });
  }

  /* Coolify reverse proxy arkasında req.url iç adres olabilir. */
  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    new URL(req.url).host ||
    "localhost";
  const body = buildVillaIcal({
    villaId: String(row.id),
    calendarName: String(row.title || slug),
    host,
    ranges: (ranges as { kind: string; start_date: string; end_date: string }[] | null) || [],
    fromYmd: todayMinusDays(30),
  });

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${slug.replace(/[^a-zA-Z0-9-_]/g, "")}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
