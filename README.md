# MTAL Açık Kampüs

Türkiye Mesleki ve Teknik Anadolu Liseleri (MTAL) için **sunucusuz**, **çevrimdışı çalışabilen (PWA)**, **aşırı hafif** ve **çoklu bölüm destekli** açık kaynak çalışma kampüsü altyapısı.

## Desteklenen Alanlar (9–12. Sınıf)

- **Sağlık Hizmetleri** (`saglik-hizmetleri`)
- **Elektrik-Elektronik Teknolojisi** (`elektrik-elektronik`)
- **Muhasebe ve Finansman** (`muhasebe-finansman`)
- **Bilişim Teknolojileri** (`bilisim`)
- **Ortak Dersler** (`ortak` — örn. 9. sınıf *Mesleki Gelişim Atölyesi*)

## Temel Mimari Özellikler

- **Sıfır Sunucu / Tam Gizlilik:** Tüm ilerleme, notlar, çalışma listeleri ve PDF kaynakları kullanıcının cihazında (`localStorage` + `IndexedDB`) tutulur.
- **Konuk & İsimli Profil:** Ad (zorunlu) + Soyad (opsiyonel) ile kişisel profil veya tek tıkla Konuk profili; Konuk modundan isimli profile veri kaybı olmadan geçiş.
- **Hareket & Tema Tercihi:** `animated` / `none` (animasyonlu/animasyonsuz) mod desteği; sistem `prefers-reduced-motion` tercihine saygı duyar ve `data-motion` özniteliğiyle yönetilir.
- **Taşınabilir Yedek (`PortableBackupBundle`):** Tüm ilerleme, önbellek ve isteğe bağlı PDF kaynakları tek `.json` dosyası olarak dışa/içe aktarılabilir (`replace` veya `merge` modu).
- **Zengin Öğrenme Şeması (`RawUnit`):** `summaryCards`, `quickCheck`, `trueFalse`, `fillBlanks`, `matchingPairs`, `flashcards`, `ordering`, `caseStudies`, `activities` ve `glossaryTerms`.
- **PWA & Çevrimdışı Önbellek:** `public/sw.js` ile navigasyon ve statik JSON/sözlük varlıkları için çevrimdışı çalışma desteği.

## Komutlar

```bash
npm install          # Bağımlılıkları kur
npm run typecheck    # TypeScript tip kontrolü (tsc --noEmit)
npm test             # Vitest birim ve entegrasyon testleri
npm run build:manifest # public/data/* klasörlerinden manifest.json üret
npm run build:glossary # public/glossary.json terim sözlüğünü üret
npm run validate:data  # Tüm manifest ve ünite JSON'larını doğrula
npm run build:data   # manifest + glossary + validate tek seferde
npm run build        # Tip kontrolü ve üretim derlemesi
```

## Lisans

[MIT](./LICENSE)
