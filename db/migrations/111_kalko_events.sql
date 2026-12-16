-- ============================================================================
-- Migration 111 — Kalko kullanım olayları (Eklentiler → Kalko analizi)
-- ============================================================================
-- AMAÇ:
--   "Kalko ile Villa Bul" asistanının ne kadar kullanıldığını ölçmek:
--   açılış, mesaj, sesle konuşma, anlaşılma, sonuçlara ve WhatsApp'a tıklama,
--   en çok sorulan bölgeler. Admin: /maki-admin/eklentiler/kalko
--
-- GİZLİLİK (KİŞİSEL VERİ YOK):
--   • Ziyaretçinin yazdığı METİN, IP adresi, tarayıcı bilgisi KAYDEDİLMEZ.
--   • Yalnız olay türü, dil, anlaşılan kriter TÜRLERİ (bölge/kişi/tarih/özellik
--     var mı) ve bölge kimlikleri (taksonomi kayıtları) tutulur.
--   • `visitor`: tarayıcıda üretilen rastgele, anonim bir kimlik; YALNIZ
--     çerez onayı vermiş ziyaretçilerde gönderilir (tekil kişi sayısı için).
--     Onay yoksa NULL — olay yine sayılır, tekil kişiye girmez.
--
-- SAKLAMA (öneri, elle):
--   DELETE FROM public.kalko_events WHERE created_at < now() - interval '13 months';
--
-- UYGULAMA (elle, psql):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f db/migrations/111_kalko_events.sql
-- İDEMPOTENT: IF NOT EXISTS.
--
-- GERİ ALMA:
--   DROP TABLE IF EXISTS public.kalko_events;
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.kalko_events (
  id          bigserial PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now(),
  event       text NOT NULL,
  locale      text NOT NULL,
  visitor     text NULL,
  source      text NULL,
  input       text NULL,
  understood  boolean NULL,
  has_region  boolean NULL,
  has_guests  boolean NULL,
  has_dates   boolean NULL,
  has_extras  boolean NULL,
  region_ids  text[] NULL,
  CONSTRAINT kalko_events_event_chk CHECK (
    event IN ('open', 'message', 'voice', 'results_click', 'whatsapp_click', 'history_resume')
  ),
  CONSTRAINT kalko_events_locale_chk CHECK (locale IN ('tr', 'en', 'de')),
  CONSTRAINT kalko_events_visitor_chk CHECK (visitor IS NULL OR visitor ~ '^[a-z0-9]{16,40}$'),
  CONSTRAINT kalko_events_source_chk CHECK (source IS NULL OR source IN ('companion', 'hero', 'bubble')),
  CONSTRAINT kalko_events_input_chk CHECK (input IS NULL OR input IN ('text', 'voice', 'chip', 'quick')),
  CONSTRAINT kalko_events_regions_chk CHECK (region_ids IS NULL OR cardinality(region_ids) <= 10)
);

CREATE INDEX IF NOT EXISTS kalko_events_created_idx ON public.kalko_events (created_at);
CREATE INDEX IF NOT EXISTS kalko_events_event_created_idx ON public.kalko_events (event, created_at);
