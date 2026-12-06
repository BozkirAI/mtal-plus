---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Surface Brief — Bozkıredu MTAL+

- **Scope & Mode:** Landing + Onboarding + Çalışma Kampüsü + Ünite Stüdyosu (`operate` mode; landing üst bölümü ikna ve güven odaklı, ana yüzey görev/okuma odaklı).
- **Audience & Job:** MTAL 9–12. sınıf öğrencileri; kısıtlı internet/eski okul bilgisayarı veya telefonda bölüm/alt dal/sınıf seçip 93 MEB ders kitabının 535 ünitesini kesintisiz okuyup etkinlik/test çözmek.
- **Constraints:** Sade tasarım, tam 10 tema, Animasyonlu / Animasyonsuz iki mod, self-hosted WOFF2 fontlar (`Bricolage Grotesque`, `Atkinson Hyperlegible Next`, `JetBrains Mono`), %100 yerel (`localStorage` + `IndexedDB`) + `.json` yedekleme, ad + opsiyonel soyad / konuk girişi, Astryx bileşen disiplini.

## Direction contract
- **THESIS:** Bozkıredu MTAL+, gürültülü oyunlaştırma/kart yığını yerine **sade bir teknik atölye çalışma defteri ve müfredat rehberi** olarak tasarlanır; ilk ekranda bölüm/alt dal/sınıf + konuk veya isimli girişi ve yerel veri güvencesini doğrudan çalışır halde sunar.
- **OWN-WORLD:** 10 yüksek kontrastlı tema (`bw-light`, `bw-dark`, `paper`, `midnight`, `terminal`, `nordic`, `forest`, `latte`, `slate`, `amber`), `Bricolage Grotesque` başlıklar + `Atkinson Hyperlegible Next` gövde + `JetBrains Mono` formül/ASCII diyagramlar, 1px yapısal çizgiler, sıfır dekoratif gradient/glow, bölüm/alt dal yön bulma disiplini (transit diagram raise) ve damgalı ilerleme takibi (coupon wallet raise).
- **STORY:** Öğrenci sayfanın açık kaynaklı, reklamsız ve %100 cihaz içi olduğunu anında görür; tek ekranda bölüm/alt dal/sınıf seçip (ad/opsiyonel soyad veya konukla) doğrudan derslerine, 8 etkileşimli ünite sekmesine, 7.031 kavramlık sözlüğe ve `.json` yedeğine geçer.
- **FIRST VIEWPORT:** Üstte sade marka/tema/animasyon çubuğu, solda net başlık ("Bozkıredu MTAL+"), gerçek MEB kapsam kanıtı ve yerel veri güvencesi; sağda doğrudan çalışır Bölüm → Alt Dal → Sınıf + Ad/Konuk giriş formu.
- **FORM:** Candidate 6 — "Sade Teknik Atölye Çalışma Defteri" (Astryx bileşen primitives + 10 tema token katmanı); seed:25f5428419c7f25b.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
