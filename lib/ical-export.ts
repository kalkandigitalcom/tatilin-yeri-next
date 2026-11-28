/* ===============================================================
   🗓️ iCAL EXPORT — saf (pure) VCALENDAR üretici
   ===============================================================
   `/api/ical/villa/[slug]` route'u kullanır. Airbnb / Booking / VRBO
   gibi platformlar bu feed'i "iCal import" ile çeker.

   KURALLAR:
     - Tüm gün (VALUE=DATE) etkinlikler. DTEND HARİÇ (exclusive) =
       çıkış günü → sitedeki half-open [start, end) semantiği ile aynı;
       çıkış günü başka misafirin girişine açık kalır.
     - PII YOK: misafir adı / telefon / fiyat ASLA yazılmaz. SUMMARY
       sabit "Not available".
     - UID deterministik (kind + tarih + villa) → platform aynı bloğu
       her çekişte aynı etkinlik olarak tanır, kopya üretmez.
   =============================================================== */

export type IcalBlockedRange = {
  kind: string;
  start_date: string;
  end_date: string;
};

const YMD = /^\d{4}-\d{2}-\d{2}$/;

function toIcalDate(ymd: string): string {
  return ymd.replace(/-/g, "");
}

function toIcalStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/* RFC 5545 TEXT kaçışı. */
function escapeText(v: string): string {
  return v
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/* RFC 5545 §3.1 — 75 oktetten uzun satırlar katlanır. */
function foldLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentLen = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (currentLen + len > limit) {
      parts.push(current);
      current = "";
      currentLen = 0;
    }
    current += ch;
    currentLen += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function buildVillaIcal(params: {
  villaId: string;
  calendarName: string;
  host: string;
  ranges: IcalBlockedRange[];
  now?: Date;
  /** Bu tarihten (YYYY-MM-DD) önce biten bloklar yazılmaz. */
  fromYmd?: string;
}): string {
  const { villaId, calendarName, host, ranges, fromYmd } = params;
  const stamp = toIcalStamp(params.now ?? new Date());

  const seen = new Set<string>();
  const events: string[][] = [];

  const sorted = [...ranges].sort((a, b) =>
    a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0
  );

  for (const r of sorted) {
    const start = String(r.start_date ?? "").slice(0, 10);
    const end = String(r.end_date ?? "").slice(0, 10);
    if (!YMD.test(start) || !YMD.test(end) || !(start < end)) continue;
    if (fromYmd && end <= fromYmd) continue;

    const kind = r.kind === "manual" ? "block" : "res";
    const uid = `${kind}-${toIcalDate(start)}-${toIcalDate(end)}-${villaId}@${host}`;
    if (seen.has(uid)) continue;
    seen.add(uid);

    events.push([
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toIcalDate(start)}`,
      `DTEND;VALUE=DATE:${toIcalDate(end)}`,
      "SUMMARY:Not available",
      "TRANSP:OPAQUE",
      "STATUS:CONFIRMED",
      "END:VEVENT",
    ]);
  }

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${escapeText(host)}//Villa Calendar//TR`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    ...events.flat(),
    "END:VCALENDAR",
  ];

  return lines.map(foldLine).join("\r\n") + "\r\n";
}
