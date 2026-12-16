"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, Loader2, Search, X } from "lucide-react";

import {
  listPriceCopySources,
  loadPricingData,
  type PriceCopySource,
} from "../../pricing.action";
import { normalizeMinStayNights } from "@/lib/season-min-stay.helper";
import { summarizeCopyPrices } from "../_helpers/copy-prices";
import type { PricingCanvasRange } from "../_types/pricing-calendar";

/* ===============================================================
   🛡️ FİYAT KOPYALAMA PENCERESİ
   ===============================================================
   Aynı fiyatlı iki villa için: kaynak villayı seç → fiyat dönemlerini
   önizle → onayla. Pencere yalnız okur; yazmayı parent
   (PricingCalendarCanvas.handleCopyFrom) mevcut persistAndNotify ile
   yapar (replace-all, eski fiyat kayıt yolu AYNEN). İndirimler
   kopyalanmaz.
=============================================================== */

const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function CopyPricesDialog({
  targetVillaId,
  targetCurrency,
  currentCount,
  saving,
  error,
  onConfirm,
  onClose,
}: {
  targetVillaId?: string;
  targetCurrency: string | null;
  currentCount: number;
  saving: boolean;
  error: string;
  onConfirm: (prices: PricingCanvasRange[], sourceLabel: string) => void;
  onClose: () => void;
}) {
  const [sources, setSources] = useState<PriceCopySource[] | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<PriceCopySource | null>(null);
  const [sourcePrices, setSourcePrices] = useState<
    PricingCanvasRange[] | null
  >(null);
  const [loadingPrices, setLoadingPrices] = useState(false);

  useEffect(() => {
    let alive = true;
    listPriceCopySources(targetVillaId)
      .then((list) => {
        if (alive) setSources(list);
      })
      .catch(() => {
        if (alive) setSources([]);
      });
    return () => {
      alive = false;
    };
  }, [targetVillaId]);

  const pick = async (v: PriceCopySource) => {
    setSelected(v);
    setSourcePrices(null);
    setLoadingPrices(true);
    try {
      const { prices } = await loadPricingData(v.id);
      setSourcePrices(
        (prices || []).map((p) => ({
          start_date: (p.start_date || "").toString().split("T")[0],
          end_date: (p.end_date || "").toString().split("T")[0],
          price: Number(p.price) || 0,
          currency: p.currency || "TRY",
          minimum_stay_nights: normalizeMinStayNights(
            (p as { minimum_stay_nights?: unknown }).minimum_stay_nights
          ),
        }))
      );
    } catch {
      setSourcePrices([]);
    } finally {
      setLoadingPrices(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    const list = sources || [];
    return q
      ? list.filter((v) => v.label.toLocaleLowerCase("tr").includes(q))
      : list;
  }, [sources, query]);

  const summary = sourcePrices
    ? summarizeCopyPrices(sourcePrices, targetCurrency)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Başka villadan fiyat kopyala"
      onClick={() => !saving && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-[rgba(27,26,23,0.45)] backdrop-blur-md fade-in"
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[var(--color-stone-100)] flex flex-col overflow-hidden scale-fade-in max-h-[90vh]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-stone-100)]">
          <div>
            <p className="eyebrow">Fiyat Kopyala</p>
            <h2 className="font-display text-base text-[var(--color-stone-900)] tracking-[-0.015em] mt-0.5">
              Başka villadan fiyatları al
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="admin-icon-btn"
            aria-label="Kapat"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {!selected ? (
            <>
              <label className="relative block">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-stone-400)]"
                />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Villa ara…"
                  className="input !py-2 !pl-8 w-full"
                />
              </label>
              {sources === null ? (
                <p className="py-6 text-center text-sm text-[var(--color-stone-500)]">
                  <Loader2 size={14} className="animate-spin inline mr-2 -mt-0.5" />
                  Villalar yükleniyor…
                </p>
              ) : filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--color-stone-500)]">
                  Villa bulunamadı.
                </p>
              ) : (
                <ul className="max-h-72 overflow-y-auto -mx-1">
                  {filtered.map((v) => (
                    <li key={v.id}>
                      <button
                        type="button"
                        onClick={() => void pick(v)}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm text-[var(--color-stone-800)] hover:bg-[var(--color-sand-50)] transition flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{v.label}</span>
                        {!v.isActive && (
                          <span className="shrink-0 text-[10px] uppercase tracking-wide text-[var(--color-stone-400)]">
                            pasif
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div>
                <p className="text-[10px] tracking-[0.16em] uppercase font-bold text-[var(--color-stone-400)]">
                  Kaynak villa
                </p>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <p className="text-[14px] font-semibold text-[var(--color-stone-900)] truncate">
                    {selected.label}
                  </p>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setSelected(null);
                      setSourcePrices(null);
                    }}
                    className="text-xs font-medium text-[var(--color-stone-600)] underline underline-offset-2"
                  >
                    Değiştir
                  </button>
                </div>
              </div>

              {loadingPrices || !summary ? (
                <p className="py-4 text-center text-sm text-[var(--color-stone-500)]">
                  <Loader2 size={14} className="animate-spin inline mr-2 -mt-0.5" />
                  Fiyatlar okunuyor…
                </p>
              ) : summary.count === 0 ? (
                <p className="rounded-xl bg-[var(--color-sand-50)] px-3 py-2.5 text-sm text-[var(--color-stone-700)]">
                  Bu villada girilmiş fiyat yok. Başka bir villa seçin.
                </p>
              ) : (
                <>
                  <div className="rounded-xl bg-[var(--color-sand-50)] px-3 py-2.5 text-sm text-[var(--color-stone-700)] space-y-1 tabular-nums">
                    <p>
                      <strong>{summary.count}</strong> fiyat dönemi
                    </p>
                    <p>
                      {fmtDate(summary.firstDate)} → {fmtDate(summary.lastDate)}
                    </p>
                    <p>
                      Gecelik {summary.minPrice.toLocaleString("tr-TR")} –{" "}
                      {summary.maxPrice.toLocaleString("tr-TR")}{" "}
                      {summary.currencies.join(" / ")}
                    </p>
                  </div>
                  {summary.currencyMismatch && (
                    <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                      Dikkat: kaynak fiyatlar {summary.currencies.join(" / ")},
                      bu villanın para birimi {targetCurrency}. Fiyatlar
                      olduğu gibi (aynı para biriminde) kopyalanır.
                    </p>
                  )}
                  <p className="text-xs text-[var(--color-stone-500)] leading-relaxed">
                    {currentCount > 0
                      ? `Bu villadaki ${currentCount} fiyat dönemi silinip yerine bunlar yazılacak. `
                      : "Bu villaya bu fiyatlar yazılacak. "}
                    Minimum geceler de kopyalanır; indirimler kopyalanmaz.
                  </p>
                </>
              )}

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        {selected && summary && summary.count > 0 && (
          <div className="px-5 py-4 border-t border-[var(--color-stone-100)] flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--color-stone-700)] hover:bg-[var(--color-sand-50)] transition"
            >
              Vazgeç
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onConfirm(sourcePrices || [], selected.label)}
              className="btn-primary inline-flex items-center gap-2"
            >
              {saving ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Copy size={14} />
              )}
              Fiyatları kopyala
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
