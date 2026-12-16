import "server-only";

import { getPgPool } from "@/lib/db/pg.client";

/* ===============================================================
   📊 KALKO ANALİZİ — admin okuma katmanı (yalnız SELECT)
   ===============================================================
   Kaynak: public.kalko_events (migration 111). Tüm zaman gruplamaları
   Europe/Istanbul saatine göre. Kişisel veri yok: tekil kişi sayısı
   yalnız çerez onayı veren ziyaretçilerin anonim kimliğinden.
   Tablo yoksa (migration uygulanmadı) `missing_table` döner.
   =============================================================== */

const TZ = "Europe/Istanbul";

export type KalkoMonthRow = {
  month: string; // YYYY-MM
  opens: number;
  visitors: number;
  messages: number;
  understood: number;
  voice: number;
  results: number;
  whatsapp: number;
};

export type KalkoDayRow = { day: string; opens: number; messages: number; results: number };

export type KalkoTotals = {
  opens: number;
  visitors: number;
  anonymousOpens: number;
  messages: number;
  understood: number;
  voice: number;
  results: number;
  whatsapp: number;
  historyResume: number;
  sources: { companion: number; hero: number; bubble: number };
  inputs: { text: number; voice: number; chip: number; quick: number };
  slots: { region: number; guests: number; dates: number; extras: number };
};

export type KalkoRegionRow = { id: string; name: string; count: number };

export type KalkoAnalytics =
  | { ok: true; months: KalkoMonthRow[]; days: KalkoDayRow[]; last30: KalkoTotals; regions: KalkoRegionRow[] }
  | { ok: false; reason: "missing_table" | "error" };

const n = (v: unknown) => Number(v ?? 0) || 0;

/** Son 30 günü (bugün dahil) boş günlerle doldurur. */
export function fillDays(rows: KalkoDayRow[], today: Date = new Date()): KalkoDayRow[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  const out: KalkoDayRow[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = fmt.format(new Date(today.getTime() - i * 86400000));
    out.push(byDay.get(d) ?? { day: d, opens: 0, messages: 0, results: 0 });
  }
  return out;
}

export async function getKalkoAnalytics(): Promise<KalkoAnalytics> {
  const pool = getPgPool();
  try {
    const [months, days, totals, regions] = await Promise.all([
      pool.query(
        `SELECT to_char(date_trunc('month', created_at AT TIME ZONE '${TZ}'), 'YYYY-MM') AS month,
                count(*) FILTER (WHERE event = 'open') AS opens,
                count(DISTINCT visitor) AS visitors,
                count(*) FILTER (WHERE event = 'message') AS messages,
                count(*) FILTER (WHERE event = 'message' AND understood) AS understood,
                count(*) FILTER (WHERE event = 'voice') AS voice,
                count(*) FILTER (WHERE event = 'results_click') AS results,
                count(*) FILTER (WHERE event = 'whatsapp_click') AS whatsapp
           FROM public.kalko_events
          WHERE created_at >= (date_trunc('month', now() AT TIME ZONE '${TZ}') - interval '11 months') AT TIME ZONE '${TZ}'
          GROUP BY 1
          ORDER BY 1 DESC`
      ),
      pool.query(
        `SELECT to_char((created_at AT TIME ZONE '${TZ}')::date, 'YYYY-MM-DD') AS day,
                count(*) FILTER (WHERE event = 'open') AS opens,
                count(*) FILTER (WHERE event = 'message') AS messages,
                count(*) FILTER (WHERE event = 'results_click') AS results
           FROM public.kalko_events
          WHERE created_at >= now() - interval '30 days'
          GROUP BY 1`
      ),
      pool.query(
        `SELECT count(*) FILTER (WHERE event = 'open') AS opens,
                count(DISTINCT visitor) AS visitors,
                count(*) FILTER (WHERE event = 'open' AND visitor IS NULL) AS anonymous_opens,
                count(*) FILTER (WHERE event = 'message') AS messages,
                count(*) FILTER (WHERE event = 'message' AND understood) AS understood,
                count(*) FILTER (WHERE event = 'voice') AS voice,
                count(*) FILTER (WHERE event = 'results_click') AS results,
                count(*) FILTER (WHERE event = 'whatsapp_click') AS whatsapp,
                count(*) FILTER (WHERE event = 'history_resume') AS history_resume,
                count(*) FILTER (WHERE event = 'open' AND source = 'companion') AS src_companion,
                count(*) FILTER (WHERE event = 'open' AND source = 'hero') AS src_hero,
                count(*) FILTER (WHERE event = 'open' AND source = 'bubble') AS src_bubble,
                count(*) FILTER (WHERE event = 'message' AND input = 'text') AS in_text,
                count(*) FILTER (WHERE event = 'message' AND input = 'voice') AS in_voice,
                count(*) FILTER (WHERE event = 'message' AND input = 'chip') AS in_chip,
                count(*) FILTER (WHERE event = 'message' AND input = 'quick') AS in_quick,
                count(*) FILTER (WHERE event = 'message' AND understood AND has_region) AS s_region,
                count(*) FILTER (WHERE event = 'message' AND understood AND has_guests) AS s_guests,
                count(*) FILTER (WHERE event = 'message' AND understood AND has_dates) AS s_dates,
                count(*) FILTER (WHERE event = 'message' AND understood AND has_extras) AS s_extras
           FROM public.kalko_events
          WHERE created_at >= now() - interval '30 days'`
      ),
      pool.query(
        `SELECT r.id AS id, coalesce(l.name, r.id) AS name, r.cnt AS count
           FROM (
             SELECT rid AS id, count(*) AS cnt
               FROM public.kalko_events, unnest(region_ids) AS rid
              WHERE event = 'message' AND understood AND created_at >= now() - interval '90 days'
              GROUP BY rid
              ORDER BY cnt DESC
              LIMIT 10
           ) r
           LEFT JOIN public.villa_locations l ON l.id::text = r.id
          ORDER BY r.cnt DESC`
      ),
    ]);

    const t = totals.rows[0] ?? {};
    return {
      ok: true,
      months: months.rows.map((r) => ({
        month: String(r.month),
        opens: n(r.opens),
        visitors: n(r.visitors),
        messages: n(r.messages),
        understood: n(r.understood),
        voice: n(r.voice),
        results: n(r.results),
        whatsapp: n(r.whatsapp),
      })),
      days: fillDays(
        days.rows.map((r) => ({ day: String(r.day), opens: n(r.opens), messages: n(r.messages), results: n(r.results) }))
      ),
      last30: {
        opens: n(t.opens),
        visitors: n(t.visitors),
        anonymousOpens: n(t.anonymous_opens),
        messages: n(t.messages),
        understood: n(t.understood),
        voice: n(t.voice),
        results: n(t.results),
        whatsapp: n(t.whatsapp),
        historyResume: n(t.history_resume),
        sources: { companion: n(t.src_companion), hero: n(t.src_hero), bubble: n(t.src_bubble) },
        inputs: { text: n(t.in_text), voice: n(t.in_voice), chip: n(t.in_chip), quick: n(t.in_quick) },
        slots: { region: n(t.s_region), guests: n(t.s_guests), dates: n(t.s_dates), extras: n(t.s_extras) },
      },
      regions: regions.rows.map((r) => ({ id: String(r.id), name: String(r.name), count: n(r.count) })),
    };
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    return { ok: false, reason: code === "42P01" ? "missing_table" : "error" };
  }
}
