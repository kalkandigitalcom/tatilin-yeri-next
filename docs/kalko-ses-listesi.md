# Kalko ses dosyaları — ElevenLabs üretim listesi

> Bu dosya `app/components/kalko/kalko-voice-lines.ts` ve sözlükten üretilir; elle değiştirmeyin.
> Yeniden üretmek: `KALKO_WRITE_LIST=1 npx vitest run tests/unit/kalko-voice-lines.test.ts`

Toplam **57 dosya** (19 cümle × 3 dil).

## Nasıl üretilir

1. ElevenLabs'te **ücretli bir planla** (Starter yeterli) üretin. Ücretsiz planda üretilen ses ticari kullanılamaz.
2. Üç dil için de **aynı sesi** seçin ve çok dilli (Multilingual) bir model kullanın; Kalko her dilde aynı karakter gibi duyulsun.
3. Her satırdaki metni olduğu gibi yapıştırın. Çıktı biçimi: **MP3, 44.1 kHz, 128 kbps**.
4. Dosyayı tablodaki adla kaydedin ve dilin klasörüne koyun:
   - Türkçe → `public/kalko/ses/tr/`
   - İngilizce → `public/kalko/ses/en/`
   - Almanca → `public/kalko/ses/de/`
5. Bir dilin dosyaları eksikse Kalko o dilde tarayıcının sesiyle konuşmaya devam eder.
6. Bir mp3'ü ekledikten ya da değiştirdikten sonra sürüm kodlarını yenileyin: `KALKO_WRITE_LIST=1 npx vitest run tests/unit/kalko-voice-lines.test.ts`. Ses adresleri içerikten türeyen bir sürüm taşır; böylece tarayıcı ve Cloudflare önbelleği eski sesi çalmaz.

## Türkçe (`public/kalko/ses/tr/`)

| # | Dosya adı | Metin |
|---|---|---|
| 1 | `greeting.mp3` | Selam, ben Kalko! Minik bir villayım ama bütün villaları tanırım. Nereye, kaç kişi, ne zaman? |
| 2 | `thinking.mp3` | Hımm, bir bakayım… |
| 3 | `found.mp3` | Tamamdır! Villaları hazırladım. |
| 4 | `updated.mp3` | Güncelledim! |
| 5 | `ask-region.mp3` | Hangi bölgeyi düşünüyorsun? |
| 6 | `ask-guests.mp3` | Kaç kişi olacaksınız? |
| 7 | `ask-dates.mp3` | Hangi tarihlerde gitmek istersin? |
| 8 | `all-set.mp3` | Her şey hazır! Başka bir isteğin varsa söyle, eklerim. |
| 9 | `date-note.mp3` | Tarihi tam anlayamadım, o yüzden tarihsiz aradım. |
| 10 | `unsupported-note.mp3` | Bazı isteklerini filtreleyemiyorum; onlara sonuçlarda birlikte bakalım. |
| 11 | `nothing-1.mp3` | Hmm, bunu tam anlayamadım. Bölge, kişi sayısı ya da tarih söyler misin? |
| 12 | `nothing-2.mp3` | Çatım karıştı! Mesela "Kaş'ta 4 kişilik havuzlu villa" gibi anlatır mısın? |
| 13 | `nothing-keep.mp3` | Bunu tam anlayamadım ama önceki aramanı koruyorum. Bir şey eklemek ister misin? |
| 14 | `removed.mp3` | Tamam, çıkardım. |
| 15 | `empty-query.mp3` | Bana biraz daha anlatır mısın? Nerede, kaç kişi, hangi tarihler? |
| 16 | `error.mp3` | Bir şeyler ters gitti, bir daha dener misin? |
| 17 | `ouch-1.mp3` | Ay, çatım! |
| 18 | `ouch-2.mp3` | Hey, orası benim bacam! |
| 19 | `ouch-3.mp3` | Hihi, gıdıklanıyorum! |

## İngilizce (`public/kalko/ses/en/`)

| # | Dosya adı | Metin |
|---|---|---|
| 1 | `greeting.mp3` | Hi, I'm Kalko! I'm a tiny villa, but I know every villa around. Where to, how many of you, and when? |
| 2 | `thinking.mp3` | Hmm, let me have a look… |
| 3 | `found.mp3` | Got it! I've prepared the villas. |
| 4 | `updated.mp3` | Updated! |
| 5 | `ask-region.mp3` | Which area do you have in mind? |
| 6 | `ask-guests.mp3` | How many of you will there be? |
| 7 | `ask-dates.mp3` | Which dates would you like to go? |
| 8 | `all-set.mp3` | All set! Tell me if you'd like anything else and I'll add it. |
| 9 | `date-note.mp3` | I couldn't quite catch the dates, so I searched without them. |
| 10 | `unsupported-note.mp3` | I can't filter some of your wishes; let's check them together in the results. |
| 11 | `nothing-1.mp3` | Hmm, I didn't quite get that. Could you tell me a region, the number of guests or dates? |
| 12 | `nothing-2.mp3` | My roof is spinning! Could you say it like "villa in Kaş for 4 people with a pool"? |
| 13 | `nothing-keep.mp3` | I didn't quite get that, but I've kept your previous search. Want to add something? |
| 14 | `removed.mp3` | Okay, I've removed it. |
| 15 | `empty-query.mp3` | Could you tell me a bit more? Where, how many people, which dates? |
| 16 | `error.mp3` | Something went wrong, could you try again? |
| 17 | `ouch-1.mp3` | Ouch, my roof! |
| 18 | `ouch-2.mp3` | Hey, that's my chimney! |
| 19 | `ouch-3.mp3` | Hehe, that tickles! |

## Almanca (`public/kalko/ses/de/`)

| # | Dosya adı | Metin |
|---|---|---|
| 1 | `greeting.mp3` | Hallo, ich bin Kalko! Ich bin eine kleine Villa, aber ich kenne alle Villen. Wohin, wie viele Personen und wann? |
| 2 | `thinking.mp3` | Hmm, mal schauen… |
| 3 | `found.mp3` | Alles klar! Ich habe die Villen vorbereitet. |
| 4 | `updated.mp3` | Aktualisiert! |
| 5 | `ask-region.mp3` | An welche Gegend denkst du? |
| 6 | `ask-guests.mp3` | Wie viele Personen seid ihr? |
| 7 | `ask-dates.mp3` | An welchen Daten möchtest du reisen? |
| 8 | `all-set.mp3` | Alles bereit! Sag mir, wenn du noch etwas möchtest, dann ergänze ich es. |
| 9 | `date-note.mp3` | Die Daten habe ich nicht ganz verstanden, deshalb habe ich ohne Datum gesucht. |
| 10 | `unsupported-note.mp3` | Einige Wünsche kann ich nicht filtern; schauen wir sie uns in den Ergebnissen an. |
| 11 | `nothing-1.mp3` | Hmm, das habe ich nicht ganz verstanden. Nennst du mir eine Region, die Personenzahl oder Daten? |
| 12 | `nothing-2.mp3` | Mein Dach dreht sich! Sag es zum Beispiel so: "Villa in Kaş für 4 Personen mit Pool". |
| 13 | `nothing-keep.mp3` | Das habe ich nicht ganz verstanden, aber deine vorherige Suche bleibt erhalten. Möchtest du etwas ergänzen? |
| 14 | `removed.mp3` | Okay, habe ich entfernt. |
| 15 | `empty-query.mp3` | Erzählst du mir etwas mehr? Wo, wie viele Personen, welche Daten? |
| 16 | `error.mp3` | Da ist etwas schiefgelaufen, versuchst du es noch einmal? |
| 17 | `ouch-1.mp3` | Aua, mein Dach! |
| 18 | `ouch-2.mp3` | Hey, das ist mein Schornstein! |
| 19 | `ouch-3.mp3` | Hihi, das kitzelt! |
