# MTAL Açık Kampüs

Türkiye Mesleki ve Teknik Anadolu Liseleri (**MTAL**) öğrencileri için **ücretsiz, açık kaynaklı (MIT), sunucusuz ve çevrimdışı çalışabilen (PWA)** çoklu alan çalışma kampüsü altyapısı.

## Kapsam ve Doğrulanmış İçerik Metrikleri

Toplam **93 resmi 2026 MEB ders kitabı**, **535 ünite** ve **16 resmi alt dal** tam şema doğrulamasından geçirilmiş şekilde indekslenmiştir:

| Alan | Ders / Kitap | Ünite | Alt Dallar |
| :--- | :---: | :---: | :--- |
| **Elektrik-Elektronik Teknolojisi** | 44 | 245 | 10 alt dal (`elektrik-tesisatlari-ve-dagitim`, `endustriyel-bakim-onarim`, `otomasyon-sistemleri`, `elektrikli-ev-aletleri`, `asansor-sistemleri`, `guvenlik-sistemleri`, `haberlesme-sistemleri`, `goruntu-ve-ses-sistemleri`, `savunma-elektronik`, `yuksek-gerilim-sistemleri`) |
| **Sağlık Hizmetleri** | 23 | 142 | 3 alt dal (`hemsire-yardimciligi`, `ebe-yardimciligi`, `saglik-bakim-teknisyenligi`) |
| **Muhasebe ve Finansman** | 24 | 136 | 3 alt dal (`muhasebe`, `dis-ticaret-ofis-hizmetleri`, `finans-ve-borsa-hizmetleri`) |
| **Ortak Alan Dersleri** | 2 | 12 | Tüm alanlar ortak (9. sınıf *Mesleki Gelişim Atölyesi*, 12. sınıf *Ahilik Kültürü ve Girişimcilik*) |
| **Toplam** | **93** | **535** | **16 alt dal + Ortak** |

### Etkileşimli İçerik Havuzu
- **2.650** derin konu özet kartı (`detailedExplanation`, ASCII `textDiagram`, sınav ipuçları ve yaygın hatalar)
- **7.031** Türkçe terim sözlüğü maddesi (`public/glossary.json`)
- **3.706** Leitner 5-kutulu aralıklı tekrar bilgi kartı (`flashcards`)
- **3.460** çoktan seçmeli değerlendirme sorusu (`quickCheck`)
- **3.112** Doğru / Yanlış sorusu (`trueFalse`)
- **2.825** boşluk doldurma sorusu (`fillBlanks` — `tr-TR` Türkçe duyarsız kontrol)
- **3.212** eşleştirme çifti (`matchingPairs`)
- **1.109** işlem/sıralama etkinliği (`ordering`)
- **1.118** mesleki senaryo ve vaka çalışması (`caseStudies`)

## Temel Altyapı Özellikleri

- **Sunucusuz ve Yerel Gizlilik**: Tüm kullanıcı ilerlemesi, notlar, yer imleri ve sınav kayıtları yalnızca cihazda `localStorage + IndexedDB` hibrit deposunda saklanır; hiçbir sunucuya gönderilmez.
- **Taşınabilir `.json` Yedekleme (`PortableBackupBundle`)**: İlerleme, profil, çevrimdışı ünite önbelleği ve IndexedDB PDF kaynakları tek bir `.json` dosyası olarak dışa/içe aktarılabilir (`replace` veya `merge` modu).
- **Esnek Öğrenci Profili**: Bölüm → Alt Dal → Sınıf (`9–12`) seçimi; Ad zorunlu / Soyad isteğe bağlı giriş veya tek tıkla **Konuk Öğrenci** modu (sonradan veri kaybı olmadan isimli profile yükseltilebilir).
- **Animasyonlu / Animasyonsuz Mod**: Sistem `prefers-reduced-motion` tercihini okur ve düşük donanımlı okul bilgisayarları için tek tıkla animasyonsuz (`data-animations="off"`) çalışma desteği sunar.
- **Çevrimdışı PWA**: `public/manifest.webmanifest` ve `public/sw.js` ile çevrimdışı önbellekleme.

## Dizin Yapısı

```text
├── docs/SCHEMA.md                 # JSON veri şeması ve doğrulama kuralları
├── public/
│   ├── manifest.webmanifest       # PWA manifesti
│   ├── sw.js                      # Çevrimdışı Service Worker
│   ├── glossary.json              # Otomatik üretilen terim sözlüğü
│   └── data/
│       ├── manifest.json          # Otomatik üretilen müfredat indeksi
│       ├── extras/                # Alan bazlı referans tabloları
│       └── <9|10|11|12>/<alan>/<ders>/unite-<n>.json
├── scripts/
│   ├── build-manifest.mjs         # public/data/manifest.json üreticisi
│   ├── build-glossary.mjs         # public/glossary.json üreticisi
│   └── validate-data.mjs          # UTF-8, şema ve hijyen doğrulayıcı
└── src/
    ├── types/curriculum.ts        # Çekirdek TypeScript tipleri
    └── lib/
        ├── activities.ts          # Tüm etkinlik tipleri ve deneme sınavı motoru
        ├── data.ts                # Manifest, ünite ve alt-dal filtreleme yükleyicisi
        ├── glossary.ts            # tr-TR sözlük arama ve harf gruplama
        ├── landingData.ts         # Giriş metinleri, alt-dal listesi ve doğrulama
        ├── pdfDb.ts               # IndexedDB PDF deposu (40 MB sınırı, %PDF- doğrulama)
        ├── pwa.ts                 # Service Worker ve ağ durumu yardımcıları
        ├── spacedRepetition.ts    # 5-kutulu Leitner aralıklı tekrar motoru
        ├── storage.ts             # localStorage + IndexedDB hibrit durum ve yedekleme
        └── theme.ts               # Tema önayarları ve animasyon modu yönetimi
```

## Kurulum ve Komutlar

```bash
npm install
npm run typecheck      # TypeScript tip kontrolü (tsc --noEmit)
npm test               # Vitest birim testleri
npm run build:data     # manifest.json + glossary.json üretimi ve 535 ünite doğrulaması
npm run build          # Tip kontrolü + hafif üretim derlemesi (dist/)
```

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.
