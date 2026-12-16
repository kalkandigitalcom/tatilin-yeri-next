/* ===============================================================
   🧪 KALKO SES DOSYALARI — LİSTE ↔ SÖZLÜK UYUMU + OYNATICI
   ===============================================================
   • Her ses kimliğinin TR / EN / DE metni dolu ve 300 karakterden kısa.
   • `docs/kalko-ses-listesi.md` sözlükteki metinlerle birebir aynı:
     bir cümle değişirse bu test düşer → ilgili mp3 yeniden üretilmeli.
     Listeyi yeniden yazmak için:
       KALKO_WRITE_LIST=1 npx vitest run tests/unit/kalko-voice-lines.test.ts
   =============================================================== */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";

import type { Locale } from "@/lib/i18n/config";
import {
  VOICE_BASE_PATH,
  VOICE_LINE_IDS,
  voiceLineText,
  voiceLineUrl,
  voiceLinesText,
} from "@/app/components/kalko/kalko-voice-lines";
import { mouthFromLevel } from "@/app/components/kalko/kalko-audio";
import { VOICE_MANIFEST } from "@/app/components/kalko/kalko-voice-manifest";

const LOCALES: { code: Locale; name: string }[] = [
  { code: "tr", name: "Türkçe" },
  { code: "en", name: "İngilizce" },
  { code: "de", name: "Almanca" },
];
const LIST_PATH = join(process.cwd(), "docs", "kalko-ses-listesi.md");

function buildList(): string {
  const total = VOICE_LINE_IDS.length * LOCALES.length;
  const out: string[] = [
    "# Kalko ses dosyaları — ElevenLabs üretim listesi",
    "",
    "> Bu dosya `app/components/kalko/kalko-voice-lines.ts` ve sözlükten üretilir; elle değiştirmeyin.",
    "> Yeniden üretmek: `KALKO_WRITE_LIST=1 npx vitest run tests/unit/kalko-voice-lines.test.ts`",
    "",
    `Toplam **${total} dosya** (${VOICE_LINE_IDS.length} cümle × ${LOCALES.length} dil).`,
    "",
    "## Nasıl üretilir",
    "",
    "1. ElevenLabs'te **ücretli bir planla** (Starter yeterli) üretin. Ücretsiz planda üretilen ses ticari kullanılamaz.",
    "2. Üç dil için de **aynı sesi** seçin ve çok dilli (Multilingual) bir model kullanın; Kalko her dilde aynı karakter gibi duyulsun.",
    "3. Her satırdaki metni olduğu gibi yapıştırın. Çıktı biçimi: **MP3, 44.1 kHz, 128 kbps**.",
    "4. Dosyayı tablodaki adla kaydedin ve dilin klasörüne koyun:",
    `   - Türkçe → \`public${VOICE_BASE_PATH}/tr/\``,
    `   - İngilizce → \`public${VOICE_BASE_PATH}/en/\``,
    `   - Almanca → \`public${VOICE_BASE_PATH}/de/\``,
    "5. Bir dilin dosyaları eksikse Kalko o dilde tarayıcının sesiyle konuşmaya devam eder.",
    "6. Bir mp3'ü ekledikten ya da değiştirdikten sonra sürüm kodlarını yenileyin: `KALKO_WRITE_LIST=1 npx vitest run tests/unit/kalko-voice-lines.test.ts`. Ses adresleri içerikten türeyen bir sürüm taşır; böylece tarayıcı ve Cloudflare önbelleği eski sesi çalmaz.",
    "",
  ];
  for (const { code, name } of LOCALES) {
    out.push(`## ${name} (\`public${VOICE_BASE_PATH}/${code}/\`)`, "", "| # | Dosya adı | Metin |", "|---|---|---|");
    VOICE_LINE_IDS.forEach((id, i) => {
      out.push(`| ${i + 1} | \`${id}.mp3\` | ${voiceLineText(code, id).replace(/\|/g, "\\|")} |`);
    });
    out.push("");
  }
  return out.join("\n");
}

describe("Kalko ses listesi", () => {
  it.each(LOCALES.map((l) => l.code))("%s: her kimliğin metni var", (code) => {
    for (const id of VOICE_LINE_IDS) {
      const text = voiceLineText(code, id);
      expect(text.trim().length, id).toBeGreaterThan(1);
      expect(text.length, id).toBeLessThan(300);
      expect(text, id).not.toMatch(/\{[a-z]+\}/);
    }
    expect(voiceLineUrl(code, "greeting")).toMatch(new RegExp(`^/kalko/ses/${code}/greeting\\.mp3(\\?v=[0-9a-f]{10})?$`));
    expect(voiceLinesText(code, ["found", "ask-dates"])).toContain(voiceLineText(code, "found"));
  });

  it("docs/kalko-ses-listesi.md sözlükle aynı", () => {
    const expected = buildList();
    if (process.env.KALKO_WRITE_LIST) writeFileSync(LIST_PATH, expected, "utf8");
    expect(readFileSync(LIST_PATH, "utf8")).toBe(expected);
  });
});

describe("Kalko ses dosyaları (public/kalko/ses)", () => {
  it.each(LOCALES.map((l) => l.code))("%s: klasörde ses varsa set eksiksiz ve fazlasız", (code) => {
    const dir = join(process.cwd(), "public", "kalko", "ses", code);
    const mp3s = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".mp3")) : [];
    if (mp3s.length === 0) return; // bu dil henüz seslendirilmedi → tarayıcı sesi
    const expected = VOICE_LINE_IDS.map((id) => `${id}.mp3`).sort();
    expect(mp3s.sort()).toEqual(expected);
  });

  it("Türkçe sesler eklendi", () => {
    const dir = join(process.cwd(), "public", "kalko", "ses", "tr");
    for (const id of VOICE_LINE_IDS) expect(existsSync(join(dir, `${id}.mp3`)), id).toBe(true);
  });
});

const MANIFEST_PATH = join(process.cwd(), "app", "components", "kalko", "kalko-voice-manifest.ts");

function buildManifest(): string {
  const entries: string[] = [];
  for (const { code } of LOCALES) {
    const dir = join(process.cwd(), "public", "kalko", "ses", code);
    for (const id of VOICE_LINE_IDS) {
      const file = join(dir, `${id}.mp3`);
      if (!existsSync(file)) continue;
      const hash = createHash("sha1").update(readFileSync(file)).digest("hex").slice(0, 10);
      entries.push(`  "${code}/${id}": "${hash}",`);
    }
  }
  return [
    "/* Bu dosya testle üretilir; elle değiştirmeyin.",
    "   Yeniden üretmek: KALKO_WRITE_LIST=1 npx vitest run tests/unit/kalko-voice-lines.test.ts */",
    "export const VOICE_MANIFEST: Readonly<Record<string, string>> = {",
    ...entries,
    "};",
    "",
  ].join("\n");
}

describe("Kalko ses sürümleri (önbellek)", () => {
  it("kalko-voice-manifest.ts mp3 içerikleriyle aynı", () => {
    const expected = buildManifest();
    if (process.env.KALKO_WRITE_LIST) writeFileSync(MANIFEST_PATH, expected, "utf8");
    expect(readFileSync(MANIFEST_PATH, "utf8")).toBe(expected);
  });

  it("dosyası olan her ses sürümlü adresle istenir", () => {
    expect(Object.keys(VOICE_MANIFEST).length).toBeGreaterThan(0);
    expect(voiceLineUrl("tr", "greeting")).toBe(`/kalko/ses/tr/greeting.mp3?v=${VOICE_MANIFEST["tr/greeting"]}`);
  });
});

describe("Kalko ses yüksekliği → ağız", () => {
  it("sessizlikte kapalı, yükseldikçe açılır, 1'i geçmez", () => {
    expect(mouthFromLevel(0)).toBeLessThan(0.1);
    expect(mouthFromLevel(0.1)).toBeGreaterThan(mouthFromLevel(0.03));
    expect(mouthFromLevel(5)).toBe(1);
    expect(mouthFromLevel(Number.NaN)).toBeLessThan(0.1);
  });
});
