"use client";

import { ShieldCheck } from "lucide-react";

import { useCurrency } from "@/app/context/CurrencyContext";
import { convertPrice, formatCurrency } from "@/lib/currency";
import { normalizeDepositCurrency } from "@/lib/damage-deposit.helper";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";

/* ===============================================================
   🛡️ VillaDepositCard — villa detay yan kolonu, harita kartının altı
   ===============================================================
   Fiyat listesindeki "Hasar Depozitosu" bilgisinin AYNISI (aynı villa
   alanı, aynı para birimi dönüşümü — bkz. PriceList). Fiyat listesindeki
   gösterim AYNEN durur; bu kart ek, daha görünür bir tekrar.
   Depozito yoksa/0 ise kart hiç render edilmez.
   =============================================================== */
export default function VillaDepositCard({
  deposit,
  depositCurrency,
  locale,
}: {
  deposit: number | null | undefined;
  depositCurrency: string | null | undefined;
  locale?: Locale;
}) {
  const { currency, rates } = useCurrency();

  const hasDeposit =
    typeof deposit === "number" && Number.isFinite(deposit) && deposit > 0;
  if (!hasDeposit) return null;

  const dict = getDictionary(locale);
  const amount = convertPrice(
    deposit as number,
    normalizeDepositCurrency(depositCurrency),
    currency,
    rates
  );

  return (
    <div
      className="
        mt-6 rounded-2xl
        border border-[var(--color-stone-100)]
        bg-gradient-to-b from-[var(--color-sand-50)]/70 to-white
        shadow-[0_10px_28px_-20px_rgba(11,31,58,0.18)]
        px-5 py-5
      "
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0973BA]/10 text-[#0973BA]">
          <ShieldCheck size={18} strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[var(--color-stone-400)]">
            {dict.villa.depositCardTitle}
          </p>
          <p className="font-display text-[22px] leading-tight text-[var(--color-stone-900)] tabular-nums">
            {formatCurrency(amount, currency, locale ?? "tr")}
          </p>
        </div>
      </div>

      {/* Alınış / iade koşulu — ince ayraçlı, sol kenar vurgulu not. */}
      <div className="mt-4 pt-4 border-t border-[var(--color-stone-100)]">
        <p className="relative pl-3 text-[12.5px] leading-relaxed text-[var(--color-stone-600)]">
          <span
            aria-hidden="true"
            className="absolute left-0 top-[3px] bottom-[3px] w-[2px] rounded-full bg-gradient-to-b from-[#ED7926] to-[#0973BA]"
          />
          {dict.villa.depositCardNote}
        </p>
      </div>
    </div>
  );
}
