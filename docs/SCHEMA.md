# MTAL Açık Kampüs — Veri ve Ünite Şeması (`SCHEMA.md`)

Bu doküman, içerik yazarlarının (`@elektrik-author`, `@saglik-author`, `@muhasebe-author`, `@ortak-author`) `public/data/` altında üreteceği tüm JSON dosyalarının kesin şemasını ve doğrulama kurallarını tanımlar.

TypeScript kaynak tipi: [`src/types/curriculum.ts`](../src/types/curriculum.ts)

---

## 1. Dizin Yapısı

```text
public/data/
├── manifest.json                 # `node scripts/build-manifest.mjs` ile otomatik üretilir
├── extras/                       # İsteğe bağlı alan referans tabloları (reference-tables.json vb.)
└── <grade>/                      # 9 | 10 | 11 | 12
    └── <fieldSlug>/              # saglik-hizmetleri | elektrik-elektronik | muhasebe-finansman | bilisim | ortak
        └── <subjectSlug>/        # kebab-case ders klasörü (ör. temel-elektrik-atolyesi)
            ├── unite-1.json
            ├── unite-2.json
            └── ...
```

---

## 2. `RawUnit` JSON Şeması

Her `unite-<n>.json` dosyası aşağıdaki yapıda **geçerli UTF-8 JSON** olmalıdır:

```json
{
  "id": "9-elektrik-elektronik-temel-elektrik-u1",
  "grade": 9,
  "field": "elektrik-elektronik",
  "fieldName": "Elektrik-Elektronik Teknolojisi",
  "subject": "Temel Elektrik-Elektronik Atölyesi",
  "subjectSlug": "temel-elektrik-atolyesi",
  "unitNumber": 1,
  "title": "İş Sağlığı, Güvenliği ve Temel Ölçme",
  "estimatedMinutes": 25,
  "summaryCards": [
    {
      "heading": "Ohm Kanunu",
      "coreIdea": "Bir iletkenden geçen akım, uçları arasındaki gerilimle doğru, dirençle ters orantılıdır (I = V / R).",
      "bulletPoints": [
        "Gerilim (V) birimi Volt (V) ile ölçülür.",
        "Akım (I) birimi Amper (A) ile ölçülür.",
        "Direnç (R) birimi Ohm (Ω) ile ölçülür."
      ],
      "examTip": "Üçgen yöntemini hatırla: V üstte, I ve R alttadır.",
      "commonMistakes": [
        "kΩ değerini Ω'a çevirmeden hesaplama yapmak."
      ],
      "realWorldExample": "12 V aküye bağlı 4 Ω'luk bir lamba devresinden I = 12 / 4 = 3 A akım geçer.",
      "textDiagram": "+---[ R = 4 Ω ]---+\n|                 |\n(+) 12 V         (I = 3 A)\n|                 |\n+-----------------+"
    }
  ],
  "glossaryTerms": [
    {
      "term": "Ohm Kanunu",
      "definition": "Gerilim, akım ve direnç arasındaki temel doğrusal ilişkiyi tanımlayan kanun.",
      "note": "Georg Simon Ohm tarafından 1827'de formüle edilmiştir."
    }
  ],
  "flashcards": [
    {
      "front": "V = 24 V ve R = 6 Ω ise akım (I) kaç Amperdir?",
      "back": "4 Amper (I = 24 / 6 = 4 A)",
      "hint": "I = V / R",
      "tag": "Hesaplama"
    }
  ],
  "trueFalse": [
    {
      "statement": "Ampermetre devreye paralel bağlanır.",
      "isTrue": false,
      "explanation": "Ampermetre akım ölçtüğü için devreye seri bağlanır; paralel bağlanırsa kısa devre oluşabilir."
    }
  ],
  "fillBlanks": [
    {
      "prompt": "Elektrik akımının birimi ____ olup ____ sembolü ile gösterilir.",
      "answer": "Amper",
      "acceptableAnswers": ["amper", "Amper (A)"],
      "hint": "A harfi ile kısaltılır.",
      "explanation": "SI birim sisteminde akım şiddeti birimi Amperdir."
    }
  ],
  "matchingPairs": [
    { "left": "Gerilim (V)", "right": "Voltmetre (Paralel)", "hint": "Birim: Volt" },
    { "left": "Akım (I)", "right": "Ampermetre (Seri)", "hint": "Birim: Amper" }
  ],
  "quickCheck": [
    {
      "question": "12 V gerilim altında 2 A akım çeken bir direncin değeri kaç Ω'dur?",
      "options": ["4 Ω", "6 Ω", "10 Ω", "24 Ω"],
      "correctIndex": 1,
      "explanation": "R = V / I = 12 / 2 = 6 Ω bulunur."
    }
  ],
  "ordering": [
    {
      "prompt": "Multimetre ile direnç ölçüm adımlarını doğru sıraya diziniz.",
      "items": [
        "Devrenin enerjisini tamamen kes.",
        "Probları COM ve Ω/V yuvalarına tak.",
        "Seçici anahtarı Ohm (Ω) kademesine getir.",
        "Probları ölçülecek elemanın iki ucuna değdir."
      ],
      "explanation": "Enerjili devrede direnç ölçümü ölçü aletine zarar verir."
    }
  ],
  "caseStudies": [
    {
      "title": "Atölyede Yanık Sigorta Vakası",
      "scenario": "Bir öğrenci 24 V güç kaynağında paralel bağlı iki direnci ölçmek isterken ampermetreyi kaynağa doğrudan paralel bağlamıştır.",
      "question": "Bu durumda devrede ilk olarak ne gerçekleşmesi beklenir?",
      "options": [
        "Gerilim iki katına çıkar",
        "Ampermetre iç sigortası atar veya kısa devre oluşur",
        "Direnç değeri sıfıra düşer",
        "Hiçbir değişiklik olmaz"
      ],
      "correctIndex": 1,
      "explanation": "Ampermetrenin iç direnci çok küçüktür; paralel bağlandığında aşırı akım çeker ve koruma sigortasını attırır."
    }
  ]
}
```

---

## 3. Zorunlu ve Opsiyonel Alanlar

### Zorunlu Ünite Alanları
- `id` (string): Benzersiz ünite kimliği (`<grade>-<fieldSlug>-<subjectSlug>-u<unitNumber>`).
- `grade` (number): `9`, `10`, `11` veya `12`.
- `field` (string): `saglik-hizmetleri` | `elektrik-elektronik` | `muhasebe-finansman` | `bilisim` | `ortak`.
- `subject` (string): Dersin görünen Türkçe adı.
- `unitNumber` (number): `>= 1` tam sayı.
- `title` (string): Ünite başlığı (MEB ders kitabındaki öğrenme birimi / ünite adıyla birebir uyumlu).
- `estimatedMinutes` (number): Tahmini çalışma süresi (`>= 1`).
- `summaryCards` (array, en az 1 öğe):
  - `heading` (string, zorunlu)
  - `coreIdea` (string, zorunlu)
  - `examTip` (string, zorunlu)
  - `bulletPoints` (string[], önerilen)
  - `commonMistake` / `commonMistakes` (string / string[], opsiyonel)
  - `realWorldExample`, `codeExample`, `textDiagram` (string, opsiyonel)
- `quickCheck` (array, en az 1 öğe):
  - `question` (string)
  - `options` (4 elemanlı string dizisi)
  - `correctIndex` (`0 | 1 | 2 | 3`)
  - `explanation` (string)

### Zengin Etkinlik Alanları (İçerik Kalitesi İçin Önerilen)
- `glossaryTerms`: `{ term, definition, note? }[]`
- `flashcards`: `{ front, back, hint?, tag? }[]`
- `trueFalse`: `{ statement, isTrue, explanation }[]`
- `fillBlanks`: `{ prompt, answer, acceptableAnswers?, hint?, explanation? }[]`
- `matchingPairs`: `{ left, right, hint? }[]`
- `ordering`: `{ prompt, items: string[], explanation? }[]`
- `caseStudies`: `{ title, scenario, question, options: [4], correctIndex: 0..3, explanation }[]`
- `activities`: İstenirse karma etkinlik blokları dizisi.

> **Not:** `scripts/validate-data.mjs` tüm zorunlu alanları, Türkçe UTF-8 karakter bütünlüğünü ve şema uyumluluğunu kontrol eder. Tek bir alanı doğrulamak için:
> `node scripts/validate-data.mjs --field elektrik-elektronik`

---

## 5. Opsiyonel Kaynak Kitap ve Genişletilmiş Anlatım Alanları

- **`RawUnit.sourceBook`** *(opsiyonel)*: Ünitenin dayandığı güncel MEB ders kitabını kayıt altına alır:
  ```json
  "sourceBook": {
    "title": "Temel Elektrik-Elektronik Atölyesi 9",
    "editionYear": "2024",
    "publisher": "MEB",
    "url": "https://meslek.meb.gov.tr/...",
    "pages": "14-48",
    "chapter": "1. Öğrenme Birimi"
  }
  ```
- **`RawSummaryCard.detailedExplanation`** *(opsiyonel)*: `coreIdea` (1-2 cümlelik öz) dışında kısıtlamasız, çok paragraflı kapsamlı konu anlatımı alanıdır.
- **`RawUnit.branches`** *(opsiyonel)*: Dersin/ünitenin ait olduğu resmi MEB alt dal slug listesi (`string[]`). Boş veya tanımsızsa **alan ortak dersi** kabul edilir ve alanın tüm alt dallarında görünür.
