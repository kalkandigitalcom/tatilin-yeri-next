import { describe, it, expect } from "vitest";
import { buildVillaIcal } from "@/lib/ical-export";

const base = {
  villaId: "v-1",
  calendarName: "Villa Deniz",
  host: "example.com",
  now: new Date("2026-11-28T10:00:00Z"),
};

describe("buildVillaIcal", () => {
  it("geçerli VCALENDAR + CRLF üretir", () => {
    const out = buildVillaIcal({ ...base, ranges: [] });
    expect(out.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(out.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(out).toContain("VERSION:2.0");
    expect(out).not.toContain("BEGIN:VEVENT");
  });

  it("tüm gün etkinlik, DTEND = çıkış günü (exclusive)", () => {
    const out = buildVillaIcal({
      ...base,
      ranges: [{ kind: "reservation", start_date: "2026-12-01", end_date: "2026-12-05" }],
    });
    expect(out).toContain("DTSTART;VALUE=DATE:20261201");
    expect(out).toContain("DTEND;VALUE=DATE:20261205");
    expect(out).toContain("SUMMARY:Not available");
    expect(out).toContain("UID:res-20261201-20261205-v-1@example.com");
  });

  it("manuel blok ayrı UID öneki alır, geçersiz/kopya satırlar atlanır", () => {
    const out = buildVillaIcal({
      ...base,
      ranges: [
        { kind: "manual", start_date: "2026-12-10", end_date: "2026-12-12" },
        { kind: "manual", start_date: "2026-12-10", end_date: "2026-12-12" },
        { kind: "reservation", start_date: "2026-12-12", end_date: "2026-12-12" },
        { kind: "reservation", start_date: "bozuk", end_date: "2026-12-12" },
      ],
    });
    expect(out.match(/BEGIN:VEVENT/g)?.length).toBe(1);
    expect(out).toContain("UID:block-20261210-20261212-v-1@example.com");
  });

  it("fromYmd'den önce biten bloklar yazılmaz", () => {
    const out = buildVillaIcal({
      ...base,
      fromYmd: "2026-11-01",
      ranges: [
        { kind: "reservation", start_date: "2026-10-01", end_date: "2026-10-05" },
        { kind: "reservation", start_date: "2026-10-30", end_date: "2026-11-03" },
      ],
    });
    expect(out.match(/BEGIN:VEVENT/g)?.length).toBe(1);
    expect(out).toContain("DTSTART;VALUE=DATE:20261030");
  });

  it("takvim adındaki özel karakterleri kaçırır", () => {
    const out = buildVillaIcal({ ...base, calendarName: "Villa A, B; C", ranges: [] });
    expect(out).toContain("X-WR-CALNAME:Villa A\\, B\\; C");
  });
});
