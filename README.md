<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/bozkiredu-white.png" />
  <source media="(prefers-color-scheme: light)" srcset="public/brand/bozkiredu-black.png" />
  <img src="public/brand/bozkiredu-black.png" alt="BozkırEdu" width="260" />
</picture>

# BozkırEdu MTAL+

**Türkiye Mesleki ve Teknik Anadolu Liseleri (9–12. sınıf) için ücretsiz, açık kaynaklı (MIT), sunucusuz ve çevrimdışı (PWA) bağımsız çalışma kampüsü.**

[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-blue.svg)](LICENSE)
![Ders Modülleri](https://img.shields.io/badge/Ders%20Mod%C3%BCl%C3%BC-93%20Mod%C3%BCl%20%C2%B7%20535%20%C3%9Cnite-1d4ed8)
![Terim Sözlüğü](https://img.shields.io/badge/Terim%20S%C3%B6zl%C3%BC%C4%9F%C3%BC-7.031%20Kavram-0f766e)
![Temalar](https://img.shields.io/badge/Tema-10%20Haz%C4%B1r%20Tema-4ade80)
![Gizlilik](https://img.shields.io/badge/Verileriniz-Sadece%20Cihaz%C4%B1n%C4%B1zda-111318)

<br />

<img src="docs/assets/demo.gif" alt="BozkırEdu MTAL+ canlı arayüz önizlemesi" width="880" />

</div>

---

## Neden BozkırEdu MTAL+?

- **Tamamen Cihazınızda (Sunucusuz Gizlilik):** Adınız, ilerlemeniz, notlarınız, bilgi kartı kutularınız ve PDF kaynaklarınız yalnızca tarayıcınızdaki `localStorage + IndexedDB` hibrit deposunda saklanır; hiçbir sunucuya gönderilmez, hesap veya kayıt gerekmez.
- **Taşınabilir `.json` Yedekleme:** İstediğiniz zaman tüm verilerinizi tek bir `.json` dosyası olarak dışa aktarabilir, başka bir cihazda **Birleştir** veya **Üzerine Yaz** seçeneğiyle geri yükleyebilirsiniz.
- **Esnek Giriş:** Açılışta **İsimle Giriş** (Ad zorunlu, Soyad isteğe bağlı) veya tek tıkla **Konuk Girişi**; Konuk kullanıcılar ilerlemelerini kaybetmeden Ayarlar'dan isimli profile geçebilir.
- **Varsayılan Sade Siyah-Beyaz & 10 Tema:** Varsayılan olarak saf siyah-beyaz (`Klasik Aydınlık` / `Klasik Karanlık`) minimalist görünümle açılır; istenirse tek tıkla 10 hazır çalışma temasından birine geçilebilir (`Defter Kâğıdı`, `Gece Laciverti`, `Atölye Koyu`, `Kuzey Mavisi`, `Orman Tahtası`, `Sütlü Kahve`, `Grafit Stüdyo`, `Gece Kehribarı`).
- **Hafif GPU Animasyonları + Animasyonsuz Mod:** `Animasyonlu` modda 3D perspektifli bilgi kartı çevirme (`rotateY(180deg)` + `Boşluk`/`←`/`→` klavye kısayolları), akıcı sekme/akordeon geçişleri ve doğru/yanlış mikro geri bildirimleri yalnızca compositor (`transform` & `opacity`) katmanında çalışır. Düşük donanımlı okul bilgisayarları için tek tıkla **Animasyonsuz** moda geçilebilir.
- **Kolay Ünite Gezinmesi:** Dersler ekranında ilk ders açık başlar, daraltılmış derslerin altında bile tek tıkla geçilebilen ünite rozetleri (`Ü1`, `Ü2`, ...) görünür; anlık ders/ünite filtresi, **Tüm Üniteleri Aç** düğmesi ve ünite içi `Ü1 · Ü2 · Ü3` geçiş çubuğu vardır.
- **Çalışma Atölyesi & Pomodoro:** Üst çubukta yerleşik **Pomodoro Odak Zamanlayıcı** (Web Audio API ile sıfır dosya boyutlu çevrimdışı odak sesi), **60 Saniye Hızlı Sprint**, **Karne & 14 Günlük Çalışma Grafiği**, **Sınav Takvimi (Geri Sayım)**, 3 alana özel **Mesleki Hesaplayıcı** (Ohm Kanunu + 4-Bant Direnç Renk Kodu, VKİ + Serum Damla/Dk, KDV `%1/%10/%20`) ve çevrimdışı **PDF Kitaplığım** (IndexedDB).
- **Yerel Barındırılan Yazı Tipleri & Çevrimdışı PWA:** `Bricolage Grotesque`, `Atkinson Hyperlegible Next` ve `JetBrains Mono` (Türkçe `latin-ext` destekli WOFF2) doğrudan `public/fonts/` içinden sunulur; harici CDN gerektirmez ve Service Worker ile çevrimdışı çalışır.

---

## Kapsam ve Doğrulanmış Müfredat İçeriği

Toplam **93 ders modülüyle uyumlu bağımsız çalışma özetleri**, **535 ünite** ve **16 mesleki alan ve dal** tam şema doğrulamasından geçirilmiş şekilde tek uygulamada toplanmıştır:

| Alan | Ders Modülü | Ünite | Mesleki Dallar |
| :--- | :---: | :---: | :--- |
| **Elektrik-Elektronik Teknolojisi** | 44 ders modülü | 245 | 10 dal (`elektrik-tesisatlari-ve-dagitim`, `endustriyel-bakim-onarim`, `otomasyon-sistemleri`, `elektrikli-ev-aletleri`, `asansor-sistemleri`, `guvenlik-sistemleri`, `haberlesme-sistemleri`, `goruntu-ve-ses-sistemleri`, `savunma-elektronik`, `yuksek-gerilim-sistemleri`) |
| **Sağlık Hizmetleri** | 23 ders modülü | 142 | 3 dal (`hemsire-yardimciligi`, `ebe-yardimciligi`, `saglik-bakim-teknisyenligi`) |
| **Muhasebe ve Finansman** | 24 ders modülü | 136 | 3 dal (`muhasebe`, `dis-ticaret-ofis-hizmetleri`, `finans-ve-borsa-hizmetleri`) |
| **Ortak Alan Dersleri** | 2 ders modülü | 12 | Tüm alanlarda otomatik dahil (*Mesleki Gelişim Atölyesi 9* & *Ahilik Kültürü ve Girişimcilik 12*) |
| **Toplam** | **93 ders modülü** | **535** | **16 mesleki alan ve dal + Ortak** |

### Etkileşimli Çalışma Modülleri
- **2.650** derin konu anlatım kartı (`detailedExplanation`, ASCII `textDiagram`, kod/formül örnekleri, sınav ipuçları, yaygın hatalar, kişisel notlar ve yazdırma görünümü)
- **7.031** Türkçe terim sözlüğü maddesi (`public/glossary.json` — `tr-TR` İ/i, I/ı duyarlı anlık arama ve harf filtresi)
- **3.706** Leitner 5-kutulu aralıklı tekrar bilgi kartı (`flashcards`)
- **3.460** çoktan seçmeli soru (`quickCheck`) + rastgele **Deneme Sınavı** oluşturucu ve **Tekrar Kutusu**
- **3.112** Doğru / Yanlış (`trueFalse`), **2.825** Boşluk Doldurma (`fillBlanks`), **3.212** Eşleştirme (`matchingPairs`), **1.109** İşlem Sıralama (`ordering`) ve **1.118** Mesleki Vaka Çalışması (`caseStudies`)
- **Çevrimdışı Cep Referans Tabloları:** İSG güvenlik işaretleri, direnç renk kodları, Ohm/güç formülleri, normal vital değerler, Tek Düzen Hesap Planı (TDHP) ve daha fazlası.

---

## Proje Yapısı

```text
├── DESIGN.md                      # 10 tema, tipografi ve arayüz tasarım sistemi
├── docs/
│   ├── SCHEMA.md                  # JSON veri şeması ve doğrulama kuralları
│   └── assets/demo.gif            # Canlı arayüz önizleme GIF'i
├── public/
│   ├── brand/                     # BozkırEdu açık/koyu logo ve PWA ikonu
│   ├── fonts/ & fonts.css         # Yerel WOFF2 yazı tipleri (Bricolage, Atkinson, JetBrains Mono)
│   ├── manifest.webmanifest       # PWA manifesti
│   ├── sw.js                      # Çevrimdışı Service Worker
│   ├── glossary.json              # 7.031 maddelik terim sözlüğü
│   └── data/                      # manifest.json, extras/ ve 535 ünite JSON dosyası
├── scripts/
│   ├── build-manifest.mjs         # public/data/manifest.json üreticisi
│   ├── build-glossary.mjs         # public/glossary.json üreticisi
│   └── validate-data.mjs          # UTF-8, şema ve hijyen doğrulayıcı
└── src/
    ├── App.tsx & main.tsx         # Uygulama kökü, rota bazlı kod bölme, Tema sarmalayıcı
    ├── components/                # Astryx tabanlı sade arayüz bileşenleri
    ├── lib/                       # Depolama (localStorage + IndexedDB), 10 tema, etkinlik, Leitner, sözlük
    ├── styles/app.css             # Katmanlı (@layer) yerleşim, hareket ve yazdırma stilleri
    └── types/curriculum.ts        # Çekirdek TypeScript tipleri
```

---

## Yerel Geliştirme ve Komutlar

```bash
npm install
npm run dev            # Geliştirme sunucusunu başlatır (http://localhost:5173)
npm run typecheck      # TypeScript tip kontrolü (tsc --noEmit)
npm test               # Vitest birim ve depolama testleri
npm run test:e2e       # Playwright uçtan uca tarayıcı testleri (Chromium)
npm run build:data     # manifest.json + glossary.json üretimi ve 535 ünite doğrulaması
npm run build          # Tip kontrolü + üretim derlemesi (dist/)
npm run preview        # Derlenen uygulamayı yerelde önizler
```

---

## Yasal Uyarı, KVKK ve Üçüncü Taraf Lisanslar

- **Resmî Bağımsızlık ve 5846 FSEK Şerhi:** BozkırEdu MTAL+, T.C. Millî Eğitim Bakanlığı (MEB) veya herhangi bir resmi kurum ile bağlantılı değildir; 5580 sayılı Kanun kapsamında özel öğretim kurumu değildir. Telifli MEB ders kitaplarının kopyasını değil, 2026 mesleki eğitim öğretim programlarıyla uyumlu özgün çalışma özetleri ve alıştırmalar sunar. Ücretsiz, reklamsız ve MIT lisanslıdır; tüm veriler yalnızca cihazınızda (`localStorage / IndexedDB`) saklanır (**0 KB dış veri çıkışı**).
- **Lisans Kapsamı:** Kaynak kodu [MIT Lisansı](LICENSE) kapsamındadır. Özgün çalışma özetleri, alıştırmalar ve test soruları 5846 sayılı FSEK kapsamında bağımsız eğitim materyali olarak sunulur; MEB adı yalnızca öğretim programı uyumluluğunu belirtmek amacıyla referans olarak anılır.
- **KVKK ve Yerel Gizlilik:** Uygulama hiçbir kişisel veri toplamaz, takip çerezi veya analitik kullanmaz; tüm ilerleme ve notlar yalnızca kullanıcının kendi cihazında (`localStorage + IndexedDB`) saklanır.
- **Eğitim Amaçlı Kullanım:** Sağlık, elektrik/İSG ve muhasebe/vergi içerik ve hesaplayıcıları yalnızca eğitim amaçlıdır; tıbbi tanı, yetkisiz tesisat uygulaması veya mali müşavirlik yerine geçmez.
- **İletişim ve Uyar-Kaldır:** Düzeltme veya içerik bildirimleri için [bozkiredu.org](https://bozkiredu.org) üzerinden ya da [GitHub Issues](https://github.com/BozkirAI/mtal-plus/issues) aracılığıyla iletişime geçebilirsiniz.

---

## Lisans

Bu proje kamu yararı gözetilerek [MIT Lisansı](LICENSE) altında açık kaynak olarak geliştirilmektedir. Paketlenen yazı tipleri (`SIL OFL 1.1`) ve açık kaynak bağımlılık bildirimleri [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) dosyasında yer alır.
