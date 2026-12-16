-- ============================================================================
-- Migration 112 — Kiraligim eklentisinin kaldırılması (proje iptal)
-- ============================================================================
-- AMAÇ:
--   Migration 109 ile eklenen Kiraligim eklentisini veritabanından kaldırır.
--   Uygulama kodu (lib/plugins/kiraligim, webhook + cron rotaları, admin
--   sayfası) aynı sürümde silindi.
--
-- ⚠️ DİKKAT — GERİ ALINAMAZ:
--   1) Kiraligim'den senkronlanmış harici takvim kaynakları ve doluluk
--      kayıtları SİLİNİR (external_calendar_sources.source_type='kiraligim'
--      ve bu kaynaklara bağlı external_calendar_events). Bu villaların
--      takviminde Kiraligim'den gelen dolu günler AÇILIR. iCal ve diğer
--      kaynaklar ETKİLENMEZ.
--   2) kiraligim_settings / kiraligim_connections / kiraligim_webhook_events
--      tabloları silinir (şifreli webhook secret dahil).
--   Uygulamadan önce kontrol:
--     SELECT count(*) FROM public.external_calendar_sources WHERE source_type = 'kiraligim';
--     SELECT count(*) FROM public.external_calendar_events e
--       JOIN public.external_calendar_sources s ON s.id = e.source_id
--      WHERE s.source_type = 'kiraligim';
--
--   "plugins" izni KORUNUR (Eklentiler menüsü artık Kalko'yu gösterir).
--
-- SIRA: Bu migration, Kiraligim kodunu silen sürüm deploy edilmeden ÖNCE
--   uygulanmalı (aksi hâlde iCal cron'u Kiraligim kaynaklarını iCal gibi
--   çekmeye çalışır ve hata kaydı yazar; veri bozulmaz).
--   Coolify'daki "kiraligim-sync" zamanlanmış görevi silinmeli.
--
-- UYGULAMA (elle, psql):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f db/migrations/112_remove_kiraligim.sql
-- İDEMPOTENT: IF EXISTS.
-- ============================================================================

-- Önce etkinlikler (CASCADE'e güvenmeden, açıkça), sonra kaynaklar.
DELETE FROM public.external_calendar_events
 WHERE source_id IN (SELECT id FROM public.external_calendar_sources WHERE source_type = 'kiraligim');
DELETE FROM public.external_calendar_sources WHERE source_type = 'kiraligim';

DROP TABLE IF EXISTS public.kiraligim_webhook_events;
DROP TABLE IF EXISTS public.kiraligim_connections;
DROP TABLE IF EXISTS public.kiraligim_settings;
