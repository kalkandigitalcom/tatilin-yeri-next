import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import KalkoMascot from "@/app/components/kalko/KalkoMascot";
import { getKalkoAnalytics, type KalkoMonthRow, type KalkoTotals } from "@/app/services/kalko-analytics.service";

/* ===============================================================
   📊 EKLENTİLER → KALKO — KULLANIM ANALİZİ (admin, yalnız okuma)
   ===============================================================
   Kaynak: public.kalko_events (migration 111). Kişisel veri yok.
   "Kullanan kişi" yalnız çerez onayı veren ziyaretçilerin anonim
   kimliğinden sayılır; diğer sayılar bütün ziyaretçileri kapsar.
   =============================================================== */

export const dynamic = "force-dynamic";

const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const fmtInt = new Intl.NumberFormat("tr-TR");

function pct(part: number, whole: number): string {
  if (!whole) return "—";
  return `%${Math.round((part / whole) * 100)}`;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${TR_MONTHS[(m || 1) - 1]} ${y}`;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-stone-100)] bg-white p-4">
      <p className="text-[12px] font-medium text-[var(--color-stone-500)]">{label}</p>
      <p className="mt-1 font-display text-[26px] leading-none text-[var(--color-stone-900)] tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-[11.5px] text-[var(--color-stone-500)]">{hint}</p>}
    </div>
  );
}

function Funnel({ t }: { t: KalkoTotals }) {
  const steps = [
    { label: "Kalko açıldı", value: t.opens },
    { label: "Mesaj yazıldı / söylendi", value: t.messages },
    { label: "Kalko anladı", value: t.understood },
    { label: "Villalara tıklandı", value: t.results },
  ];
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="text-[var(--color-stone-700)]">{s.label}</span>
            <span className="tabular-nums text-[var(--color-stone-900)]">
              {fmtInt.format(s.value)}
              {i > 0 && (
                <span className="ml-2 text-[11.5px] text-[var(--color-stone-500)]">{pct(s.value, steps[i - 1].value)}</span>
              )}
            </span>
          </div>
          <div className="mt-1 h-2.5 rounded-full bg-[var(--color-stone-100)]">
            <div className="h-2.5 rounded-full bg-[#02aae5]" style={{ width: `${Math.max(2, (s.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function MonthTable({ rows }: { rows: KalkoMonthRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-[13px]">
        <thead>
          <tr className="border-b border-[var(--color-stone-100)] text-left text-[11.5px] uppercase tracking-[0.05em] text-[var(--color-stone-500)]">
            <th className="py-2 pr-3 font-medium">Ay</th>
            <th className="py-2 pr-3 text-right font-medium">Açılış</th>
            <th className="py-2 pr-3 text-right font-medium">Kullanan kişi*</th>
            <th className="py-2 pr-3 text-right font-medium">Mesaj</th>
            <th className="py-2 pr-3 text-right font-medium">Anlaşılma</th>
            <th className="py-2 pr-3 text-right font-medium">Sesle</th>
            <th className="py-2 pr-3 text-right font-medium">Villalara tıklama</th>
            <th className="py-2 text-right font-medium">WhatsApp</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.month} className="border-b border-[var(--color-stone-100)] last:border-0">
              <td className="py-2.5 pr-3 text-[var(--color-stone-900)]">{monthLabel(r.month)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{fmtInt.format(r.opens)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{fmtInt.format(r.visitors)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{fmtInt.format(r.messages)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{pct(r.understood, r.messages)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{fmtInt.format(r.voice)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">
                {fmtInt.format(r.results)} <span className="text-[11.5px] text-[var(--color-stone-500)]">{pct(r.results, r.opens)}</span>
              </td>
              <td className="py-2.5 text-right tabular-nums">{fmtInt.format(r.whatsapp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function KalkoPluginPage() {
  const data = await getKalkoAnalytics();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e6f6fc]">
          <KalkoMascot size={52} accent="#02aae5" />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href="/maki-admin/eklentiler"
            className="inline-flex items-center gap-1 text-[12.5px] text-[var(--color-stone-500)] hover:text-[var(--color-stone-900)]"
          >
            <ChevronLeft size={14} aria-hidden />
            Eklentiler
          </Link>
          <h1 className="font-display text-2xl text-[var(--color-stone-900)]">Kalko · kullanım analizi</h1>
          <p className="mt-1 text-sm text-[var(--color-stone-500)]">
            “Kalko ile Villa Bul” asistanı ne kadar kullanılıyor, ziyaretçiyi villalara götürüyor mu?
          </p>
        </div>
      </div>

      {!data.ok ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-[13.5px] text-amber-900">
          {data.reason === "missing_table" ? (
            <>
              Kullanım kaydı henüz başlamadı: veritabanında <code>kalko_events</code> tablosu yok. Sunucuda
              <code className="mx-1">db/migrations/111_kalko_events.sql</code>uygulandıktan sonra sayılar burada görünür.
            </>
          ) : (
            <>Analiz verisi şu an okunamadı. Sayfayı birazdan yenileyin.</>
          )}
        </div>
      ) : (
        <>
          <section aria-labelledby="kalko-30" className="space-y-3">
            <h2 id="kalko-30" className="font-display text-[17px] text-[var(--color-stone-900)]">
              Son 30 gün
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Kalko açıldı" value={fmtInt.format(data.last30.opens)} hint={`Köşedeki Kalko ${fmtInt.format(data.last30.sources.companion + data.last30.sources.bubble)} · Ana sayfa düğmesi ${fmtInt.format(data.last30.sources.hero)}`} />
              <Stat label="Kullanan kişi*" value={fmtInt.format(data.last30.visitors)} hint={`Çerez onayı olmadan açılış: ${fmtInt.format(data.last30.anonymousOpens)}`} />
              <Stat label="Anlaşılma oranı" value={pct(data.last30.understood, data.last30.messages)} hint={`${fmtInt.format(data.last30.messages)} mesajın ${fmtInt.format(data.last30.understood)} tanesi`} />
              <Stat label="Villalara yönlendirme" value={pct(data.last30.results, data.last30.opens)} hint={`${fmtInt.format(data.last30.results)} tıklama · WhatsApp ${fmtInt.format(data.last30.whatsapp)}`} />
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section aria-labelledby="kalko-funnel" className="rounded-2xl border border-[var(--color-stone-100)] bg-white p-5">
              <h2 id="kalko-funnel" className="mb-4 font-display text-[16px] text-[var(--color-stone-900)]">
                Açılıştan villalara (son 30 gün)
              </h2>
              <Funnel t={data.last30} />
            </section>

            <section aria-labelledby="kalko-daily" className="rounded-2xl border border-[var(--color-stone-100)] bg-white p-5">
              <h2 id="kalko-daily" className="mb-4 font-display text-[16px] text-[var(--color-stone-900)]">
                Günlük açılış (son 30 gün)
              </h2>
              {(() => {
                const max = Math.max(1, ...data.days.map((d) => d.opens));
                return (
                  <div className="flex h-36 items-end gap-[3px]" role="img" aria-label="Son 30 günün günlük açılış sayıları">
                    {data.days.map((d) => (
                      <div
                        key={d.day}
                        title={`${d.day}: ${d.opens} açılış, ${d.messages} mesaj, ${d.results} villalara tıklama`}
                        className="flex-1 rounded-t bg-[#02aae5]/80"
                        style={{ height: `${Math.max(2, (d.opens / max) * 100)}%` }}
                      />
                    ))}
                  </div>
                );
              })()}
              <div className="mt-2 flex justify-between text-[11px] text-[var(--color-stone-500)]">
                <span>{data.days[0]?.day}</span>
                <span>{data.days[data.days.length - 1]?.day}</span>
              </div>
            </section>

            <section aria-labelledby="kalko-how" className="rounded-2xl border border-[var(--color-stone-100)] bg-white p-5">
              <h2 id="kalko-how" className="mb-3 font-display text-[16px] text-[var(--color-stone-900)]">
                Nasıl konuşuluyor? (son 30 gün)
              </h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[13px]">
                <dt className="text-[var(--color-stone-500)]">Yazarak</dt>
                <dd className="text-right tabular-nums">{fmtInt.format(data.last30.inputs.text)}</dd>
                <dt className="text-[var(--color-stone-500)]">Sesle</dt>
                <dd className="text-right tabular-nums">{fmtInt.format(data.last30.inputs.voice)}</dd>
                <dt className="text-[var(--color-stone-500)]">Örnek düğmeleri</dt>
                <dd className="text-right tabular-nums">{fmtInt.format(data.last30.inputs.chip)}</dd>
                <dt className="text-[var(--color-stone-500)]">Hızlı cevaplar</dt>
                <dd className="text-right tabular-nums">{fmtInt.format(data.last30.inputs.quick)}</dd>
                <dt className="text-[var(--color-stone-500)]">Geçmişten devam</dt>
                <dd className="text-right tabular-nums">{fmtInt.format(data.last30.historyResume)}</dd>
              </dl>
              <h3 className="mb-2 mt-5 text-[13px] font-semibold text-[var(--color-stone-900)]">Anlaşılan mesajlarda ne söyleniyor?</h3>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[13px]">
                <dt className="text-[var(--color-stone-500)]">Bölge</dt>
                <dd className="text-right tabular-nums">{pct(data.last30.slots.region, data.last30.understood)}</dd>
                <dt className="text-[var(--color-stone-500)]">Kişi sayısı</dt>
                <dd className="text-right tabular-nums">{pct(data.last30.slots.guests, data.last30.understood)}</dd>
                <dt className="text-[var(--color-stone-500)]">Tarih</dt>
                <dd className="text-right tabular-nums">{pct(data.last30.slots.dates, data.last30.understood)}</dd>
                <dt className="text-[var(--color-stone-500)]">Villa tipi / özellik</dt>
                <dd className="text-right tabular-nums">{pct(data.last30.slots.extras, data.last30.understood)}</dd>
              </dl>
            </section>

            <section aria-labelledby="kalko-regions" className="rounded-2xl border border-[var(--color-stone-100)] bg-white p-5">
              <h2 id="kalko-regions" className="mb-3 font-display text-[16px] text-[var(--color-stone-900)]">
                En çok sorulan bölgeler (son 90 gün)
              </h2>
              {data.regions.length === 0 ? (
                <p className="text-[13px] text-[var(--color-stone-500)]">Henüz bölge sorulmadı.</p>
              ) : (
                <ol className="space-y-2 text-[13px]">
                  {data.regions.map((r, i) => (
                    <li key={r.id} className="flex items-baseline justify-between gap-3">
                      <span className="text-[var(--color-stone-700)]">
                        <span className="mr-2 tabular-nums text-[var(--color-stone-400)]">{i + 1}.</span>
                        {r.name}
                      </span>
                      <span className="tabular-nums text-[var(--color-stone-900)]">{fmtInt.format(r.count)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <section aria-labelledby="kalko-months" className="rounded-2xl border border-[var(--color-stone-100)] bg-white p-5">
            <h2 id="kalko-months" className="mb-3 font-display text-[16px] text-[var(--color-stone-900)]">
              Aylık (son 12 ay)
            </h2>
            {data.months.length === 0 ? (
              <p className="text-[13px] text-[var(--color-stone-500)]">Henüz kayıt yok. Kalko kullanıldıkça burada aylık sayılar görünür.</p>
            ) : (
              <MonthTable rows={data.months} />
            )}
          </section>

          <p className="text-[12px] leading-relaxed text-[var(--color-stone-500)]">
            * Kullanan kişi: yalnız çerez onayı veren ziyaretçilerin anonim kimliğinden sayılır; diğer sütunlar bütün
            ziyaretçileri kapsar. Sayılar olay sayısıdır (bir kişi birden fazla açabilir). Ziyaretçinin yazdığı metin, IP
            adresi veya kişisel veri kaydedilmez.
          </p>
        </>
      )}
    </div>
  );
}
