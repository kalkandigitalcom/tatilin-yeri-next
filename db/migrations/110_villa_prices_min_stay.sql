-- ============================================================================
-- Migration 110 — Fiyat dönemi bazlı minimum konaklama
-- ============================================================================
-- AMAÇ:
--   Her fiyat dönemine (villa_prices satırı) opsiyonel bir minimum gece
--   sayısı girilebilsin. Değer girilmeyen dönemlerde villanın genel
--   `villa.minimum_stay_nights` değeri geçerli kalır (uygulama katmanı:
--   lib/season-min-stay.helper.ts — giriş gününün düştüğü dönem esas).
--
-- DEĞİŞİKLİKLER:
--   1) villa_prices.minimum_stay_nights (integer, NULL = dönem için özel
--      değer yok). Mevcut satırlar NULL kalır → davranış AYNEN.
--   2) replace_villa_prices(uuid, jsonb) — yeni alanı da yazar. İmza,
--      kilit, DELETE+INSERT replace-all deseni ve diğer alanlar migration
--      002 ile BİREBİR aynı. Payload'da alan yoksa/boşsa NULL yazılır →
--      eski çağıranlar (alanı göndermeyen) etkilenmez.
--
-- GERİ ALMA:
--   ALTER TABLE villa_prices DROP COLUMN IF EXISTS minimum_stay_nights;
--   + migration 002'deki replace_villa_prices tanımını yeniden çalıştır.
-- ============================================================================

ALTER TABLE public.villa_prices
  ADD COLUMN IF NOT EXISTS minimum_stay_nights integer NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'villa_prices_minimum_stay_nights_positive'
  ) THEN
    ALTER TABLE public.villa_prices
      ADD CONSTRAINT villa_prices_minimum_stay_nights_positive
      CHECK (minimum_stay_nights IS NULL OR minimum_stay_nights >= 1);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.replace_villa_prices(
  p_villa_id uuid,
  p_prices   jsonb
) RETURNS void
AS $$
BEGIN
  -- Aynı villa için concurrent replace operasyonlarını serileştir.
  PERFORM pg_advisory_xact_lock(
    hashtext('villa_prices:' || p_villa_id::text)
  );

  DELETE FROM villa_prices WHERE villa_id = p_villa_id;

  IF p_prices IS NOT NULL
     AND jsonb_typeof(p_prices) = 'array'
     AND jsonb_array_length(p_prices) > 0
  THEN
    INSERT INTO villa_prices (
      villa_id, start_date, end_date, price, currency, minimum_stay_nights
    )
    SELECT
      p_villa_id,
      (item->>'start_date')::date,
      (item->>'end_date')::date,
      (item->>'price')::numeric,
      COALESCE(NULLIF(item->>'currency', ''), 'TRY'),
      CASE
        WHEN NULLIF(item->>'minimum_stay_nights', '') ~ '^[0-9]+$'
         AND (item->>'minimum_stay_nights')::int >= 1
          THEN (item->>'minimum_stay_nights')::int
        ELSE NULL
      END
    FROM jsonb_array_elements(p_prices) AS item;
  END IF;
END;
$$ LANGUAGE plpgsql;
