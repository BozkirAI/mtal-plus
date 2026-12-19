import { expect, test, type Page } from "@playwright/test";

const EXPECTED_THEMES: Array<{
  id: string;
  label: string;
  mode: "light" | "dark";
}> = [
  { id: "bw-light", label: "Klasik Aydınlık", mode: "light" },
  { id: "bw-dark", label: "Klasik Karanlık", mode: "dark" },
  { id: "paper", label: "Defter Kâğıdı", mode: "light" },
  { id: "midnight", label: "Gece Laciverti", mode: "dark" },
  { id: "terminal", label: "Atölye Koyu", mode: "dark" },
  { id: "nordic", label: "Kuzey Mavisi", mode: "dark" },
  { id: "forest", label: "Orman Tahtası", mode: "dark" },
  { id: "latte", label: "Sütlü Kahve", mode: "light" },
  { id: "slate", label: "Grafit Stüdyo", mode: "light" },
  { id: "amber", label: "Gece Kehribarı", mode: "dark" },
];

function attachErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

async function enterCampusAsNamed(
  page: Page,
  options: { name?: string; grade?: "9" | "10" | "11" | "12" } = {}
) {
  const name = options.name ?? "Deniz";
  const grade = options.grade ?? "10";
  await page.goto("/");
  await page.getByPlaceholder("Örn. Deniz").fill(name);
  await page.getByRole("radio", { name: `${grade}. Sınıf` }).click();
  await page.getByRole("button", { name: "Çalışma Kampüsüne Gir" }).click();
  await expect(page.getByRole("heading", { name: `Hoş geldin, ${name}` })).toBeVisible();
}

test.describe("BozkırEdu MTAL+ E2E Suite", () => {
  test("landing renders brand logo, self-hosted fonts, live MEB counts, and 0 console errors", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.goto("/");

    await expect(page).toHaveTitle(/Meslek Lisesi \(MTAL\) Çalışma Özetleri.*BozkırEdu/);
    await expect(page.getByRole("heading", { level: 1, name: "BozkırEdu MTAL+" })).toBeVisible();
    await expect(page.getByText("93 ders modülüyle uyumlu bağımsız çalışma özetleri")).toBeVisible();
    await expect(page.getByText("535 ünite")).toBeVisible();
    await expect(page.getByText("16 mesleki alan ve dal")).toBeVisible();
    await expect(page.getByText("7.031 terim")).toBeVisible();
    await expect(page.getByText("Verileriniz Sadece Sizin Cihazınızda")).toBeVisible();

    // Verify no copyrighted textbook phrasing leaked
    const bodyText = await page.evaluate(() => document.body.innerText);
    expect(bodyText).not.toMatch(/93 güncel 2026 MEB ders kitabı|44 MEB ders kitabı|23 MEB ders kitabı|24 MEB ders kitabı|16 resmi MEB alt dalı/);
    expect(bodyText).toContain("5580 sayılı Kanun kapsamında özel öğretim kurumu değildir");

    // Verify SEO metadata & JSON-LD structured data
    const seo = await page.evaluate(() => {
      const ldRaw = document.querySelector('script[type="application/ld+json"]')?.textContent ?? "";
      let ldValid = false;
      try {
        const parsed = JSON.parse(ldRaw);
        ldValid = Array.isArray(parsed["@graph"]) && parsed["@graph"].length >= 3;
      } catch {
        ldValid = false;
      }
      return {
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
        ogLocale: document.querySelector('meta[property="og:locale"]')?.getAttribute("content"),
        ldValid,
      };
    });
    expect(seo.canonical).toContain("https://");
    expect(seo.ogImage).toContain("/brand/og-cover.png");
    expect(seo.ogLocale).toBe("tr_TR");
    expect(seo.ldValid).toBe(true);

    // Verify footer MEB independence disclaimer & Yasal Uyarı / KVKK modal
    await expect(
      page.getByRole("contentinfo").getByText(/T\.C\. Millî Eğitim Bakanlığı \(MEB\) veya herhangi bir resmi kurum ile bağlantılı değildir/)
    ).toBeVisible();
    await page.getByRole("button", { name: "Yasal Uyarı, KVKK ve İletişim" }).click();
    const legalDialog = page.locator("dialog[open]");
    await expect(legalDialog).toBeVisible();
    await expect(legalDialog.getByText(/KVKK \(6698 Sayılı Kanun\)/)).toBeVisible();
    await expect(legalDialog.getByText(/tıbbi tanı, tedavi/i)).toBeVisible();
    await expect(
      legalDialog.getByRole("link", { name: /GitHub Issues/ })
    ).toHaveAttribute("href", "https://github.com/BozkirAI/mtal-plus/issues");
    await legalDialog.getByRole("button", { name: "Anladım, Kapat" }).click();
    await expect(legalDialog).toBeHidden();

    const logo = page.locator('header img[alt="BozkırEdu"]');
    await expect(logo).toBeVisible();
    const logoInfo = await logo.evaluate((el: HTMLImageElement) => ({
      complete: el.complete,
      naturalWidth: el.naturalWidth,
      src: el.getAttribute("src"),
    }));
    expect(logoInfo.complete).toBe(true);
    expect(logoInfo.naturalWidth).toBeGreaterThan(200);
    expect(logoInfo.src).toContain("bozkiredu-black.png");

    const loadedFonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family))];
    });
    expect(loadedFonts).toEqual(
      expect.arrayContaining(["Bricolage Grotesque", "Atkinson Hyperlegible Next"])
    );

    // Default theme must be pure black & white (monochrome)
    const defaultPalette = await page.evaluate(() => {
      const root = document.querySelector(".bz-root") as HTMLElement | null;
      const submitBtn = document.querySelector('button[type="submit"]') as HTMLElement | null;
      return {
        preset: document.documentElement.dataset.preset,
        rootBg: root ? getComputedStyle(root).backgroundColor : null,
        btnBg: submitBtn ? getComputedStyle(submitBtn).backgroundColor : null,
      };
    });
    expect(defaultPalette.preset).toBe("bw-light");
    expect(defaultPalette.rootBg).toBe("rgb(255, 255, 255)");
    expect(defaultPalette.btnBg).toBe("rgb(10, 10, 10)");

    expect(errors).toEqual([]);
  });

  test("all 10 themes switch live (including logo dark/light swap) and motion preference persists", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.goto("/");

    for (const theme of EXPECTED_THEMES) {
      await page.getByRole("button", { name: new RegExp(theme.label) }).click();
      const state = await page.evaluate(() => ({
        preset: document.documentElement.dataset.preset,
        mode: document.documentElement.dataset.theme,
        colorScheme: document
          .querySelector('meta[name="color-scheme"]')
          ?.getAttribute("content"),
        logoSrc: document
          .querySelector('header img[alt="BozkırEdu"]')
          ?.getAttribute("src"),
      }));

      expect(state.preset).toBe(theme.id);
      expect(state.mode).toBe(theme.mode);
      expect(state.colorScheme).toBe(theme.mode);
      expect(state.logoSrc).toContain(
        theme.mode === "dark" ? "bozkiredu-white.png" : "bozkiredu-black.png"
      );
    }

    // Switch to Animasyonsuz mode and verify persistence across reload
    await page.getByRole("radio", { name: "Animasyonsuz" }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.motion))
      .toBe("none");

    await page.reload();
    const persisted = await page.evaluate(() => ({
      preset: document.documentElement.dataset.preset,
      motion: document.documentElement.dataset.motion,
      animations: document.documentElement.dataset.animations,
    }));
    expect(persisted.preset).toBe("amber");
    expect(persisted.motion).toBe("none");
    expect(persisted.animations).toBe("off");
    expect(errors).toEqual([]);
  });

  test("onboarding validates required name, supports guest mode, and upgrades guest to named in Settings", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.goto("/");

    // Empty name validation on İsimle Giriş
    await page.getByRole("button", { name: "Çalışma Kampüsüne Gir" }).click();
    await expect(page.getByText(/ad/i).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "BozkırEdu MTAL+" })).toBeVisible();

    // Switch to Konuk Girişi and enter without name
    await page.getByRole("radio", { name: "Konuk Girişi" }).click();
    await page.getByRole("button", { name: "Konuk Olarak Başla" }).click();
    await expect(page.getByRole("heading", { name: /Hoş geldin, Konuk/i })).toBeVisible();

    // Upgrade guest to named profile via Ayarlar
    await page.getByRole("button", { name: "Ayarlar" }).click();
    await expect(
      page.getByRole("heading", { name: "Konuk Profilini İsimli Profile Yükselt" })
    ).toBeVisible();
    await page.getByPlaceholder("Adın").fill("Zeynep");
    await page.getByRole("button", { name: "Profili Kaydet" }).click();
    await expect(page.getByText(/kaydedildi/i)).toBeVisible();

    await page.getByRole("button", { name: "Dersler" }).click();
    await expect(page.getByRole("heading", { name: "Hoş geldin, Zeynep" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("easy unit discovery, 3D flashcard flip, Leitner, D/Y, quiz, and sibling unit jump work", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await enterCampusAsNamed(page, { name: "Deniz", grade: "10" });

    // First course is open by default and collapsed courses expose 1-click unit pills
    await expect(
      page.getByRole("button", { name: /Ü1.*Elektriğin Temel Esasları/ })
    ).toBeVisible();

    // Instant unit filter finds matching unit directly
    await page.getByPlaceholder("Ders veya ünite adı filtrele...").fill("Elektriğin Temel");
    await page.getByRole("button", { name: /Ü1.*Elektriğin Temel Esasları/ }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: /Ünite 1: Elektriğin Temel Esasları/ })
    ).toBeVisible();
    await expect(page.getByText(/Referans Öğretim Programı:/)).toBeVisible();

    // Mark first card understood
    await page.getByRole("button", { name: "Anladım İşaretle" }).first().click();
    await expect(page.getByRole("button", { name: "Anladım", exact: true }).first()).toBeVisible();

    // Switch to Kartlar (3D flip Leitner Flashcards), flip with click & verify 3D flipped state
    await page.getByRole("button", { name: /Kartlar \(/ }).click();
    const cardInner = page.locator(".bz-flashcard-inner");
    await expect(cardInner).toHaveAttribute("data-flipped", "false");
    await page.getByRole("button", { name: "Cevabı çevir ve göster" }).click();
    await expect(cardInner).toHaveAttribute("data-flipped", "true");
    await page.getByRole("button", { name: "Biliyorum (Sonraki Kutu)" }).click();
    await expect(page.getByText(/Hakim:/)).toBeVisible();

    // Switch to D/Y and answer first statement
    await page.getByRole("button", { name: /D\/Y \(/ }).click();
    await page.getByRole("button", { name: "Doğru" }).first().click();
    await expect(page.getByText(/Doğru|Yanlış/).first()).toBeVisible();

    // Switch to Test, answer question 1 and submit
    await page.getByRole("button", { name: /Test \(/ }).click();
    await page.getByRole("button", { name: /C.*Buhar tankı/ }).click();
    await page.getByRole("button", { name: "Testi Bitir ve Değerlendir" }).click();
    await expect(page.getByText(/Test Sonucu:/)).toBeVisible();

    // Direct sibling unit jump right inside UnitStudio (Ü1 -> Ü2)
    await page.getByRole("navigation", { name: "Bu dersin üniteleri" }).getByRole("button", { name: "Ü2" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Ünite 2:/ })).toBeVisible();

    // Smartboard presentation mode & Offline QR share modal
    await page.getByRole("button", { name: "Tahta Modu" }).click();
    await expect(page.locator('main[data-board-mode="true"]')).toBeVisible();
    await page.getByRole("button", { name: "Tahtadan Çık" }).click();
    await page.getByRole("button", { name: "QR Paylaş" }).click();
    const qrDialog = page.locator("dialog[open]");
    await expect(qrDialog.getByRole("img", { name: /QR kodu/ })).toBeVisible();
    await qrDialog.getByRole("button", { name: "Kapat" }).click();

    // ReviewBox shows Weak Spot Analysis ("Zayıf Nokta Analizi") from submitted quiz
    await page.getByRole("button", { name: "Tekrar", exact: true }).click();
    await expect(page.getByRole("heading", { level: 2, name: /Zayıf Nokta Analizi/ })).toBeVisible();

    // Return to Dersler and verify "Kaldığın yerden devam et"
    await page.getByRole("button", { name: "Dersler", exact: true }).click();
    await expect(page.getByText(/Kaldığın yerden devam et/)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("glossary tr-TR search, reference tables, mock exam, Pomodoro, Atölye tools, and Ctrl+K modal work", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await enterCampusAsNamed(page, { name: "Deniz", grade: "10" });

    // Pomodoro widget opens cleanly in TopBar
    await page.getByRole("button", { name: "Odak" }).click();
    await expect(page.getByRole("dialog", { name: "Pomodoro odak zamanlayıcı" })).toBeVisible();
    await page.getByRole("button", { name: "Başlat" }).click();
    await page.keyboard.press("Escape");

    // Atölye hub: 3 Simulators, Sprint, Yazılı Kâğıdı, Kart Destem, Karne, Sınav Takvimi, Hesaplayıcı, PDF
    await page.getByRole("button", { name: "Atölye", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Çalışma Atölyesi" })).toBeVisible();

    // 3 Field Simulators (Elektrik, Sağlık, Muhasebe)
    await expect(page.getByRole("heading", { level: 3, name: "Lojik Kapı Simülatörü" })).toBeVisible();
    await expect(page.getByText(/Eşdeğer Direnç \(R_eş\): 320 Ω/)).toBeVisible();
    await page.getByRole("radio", { name: "Sağlık: Triyaj & Vital" }).click();
    await expect(page.getByText(/Triyaj Rengi Seçimi/)).toBeVisible();
    await page.getByRole("radio", { name: "Muhasebe: Yevmiye Defteri" }).click();
    await page.getByRole("button", { name: "Çözümü Göster" }).click();
    await page.getByRole("button", { name: "Yevmiye Kaydını Kontrol Et" }).click();
    await expect(page.getByText(/borç\/alacak denkliği ve tüm TDHP/i)).toBeVisible();

    // Yazılı Kâğıdı Üretici (A4 PDF)
    await page.getByRole("button", { name: /Yazılı Kâğıdı/ }).click();
    await page.getByRole("button", { name: /A4 Yazılı Kâğıdı Oluştur/ }).click();
    await expect(page.getByText(/Cevap Anahtarı —/)).toBeVisible();

    // Kişisel Kart Destem
    await page.getByRole("button", { name: /Kart Destem/ }).click();
    await page.getByPlaceholder("Örn. Ohm Kanunu formülü nedir?").fill("I = V / R nedir?");
    await page.getByPlaceholder("Örn. V = I · R (Gerilim = Akım × Direnç)").fill("Ohm Kanunu");
    await page.getByRole("button", { name: "Karta Ekle" }).click();
    await page.getByRole("button", { name: "3D Kartlarla Çalış" }).click();
    await expect(page.getByText("I = V / R nedir?")).toBeVisible();

    await page.getByRole("button", { name: /60sn Sprint/ }).click();
    await page.getByRole("button", { name: "60 Saniye Sprinti Başlat" }).click();
    await expect(page.getByText(/sn$/)).toBeVisible();
    await page.getByRole("button", { name: "Bitir" }).click();

    await page.getByRole("button", { name: /Karne & Grafik/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Çalışma Karnesi" })).toBeVisible();

    await page.getByRole("button", { name: /Sınav Takvimi/ }).click();
    await page.getByPlaceholder("Örn. Elektrik Esasları 1. Yazılı").fill("Elektrik Esasları 1. Yazılı");
    await page.getByRole("button", { name: "Sınavı Takvime Ekle" }).click();
    await expect(page.getByText("Elektrik Esasları 1. Yazılı")).toBeVisible();

    await page.getByRole("button", { name: /Hesaplayıcı/ }).click();
    await expect(page.getByText(/Ohm Kanunu/)).toBeVisible();
    await expect(page.getByText(/1 kΩ/)).toBeVisible();
    await expect(page.getByText(/Eğitim Uyarısı:/)).toBeVisible();

    await page.getByRole("button", { name: /PDF Kitaplığı/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Çevrimdışı PDF Kitaplığım" })).toBeVisible();

    // Glossary search
    await page.getByRole("button", { name: "Sözlük" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Terim Sözlüğü" })).toBeVisible();
    await page.getByRole("textbox", { name: "Kavram veya tanım ara" }).fill("direnç");
    await expect(page.getByText(/sonuç bulundu/)).toBeVisible();

    // Reference Tables
    await page.getByRole("button", { name: "Referans" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Çevrimdışı Cep Referans Tabloları" })
    ).toBeVisible();
    await expect(page.getByText("İSG Güvenlik İşaretleri Renk ve Şekil Kodları")).toBeVisible();

    // Mock Exam
    await page.getByRole("button", { name: "Deneme" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Deneme Sınavı/ })).toBeVisible();
    await page.getByRole("button", { name: /Denemeyi Başlat/ }).click();
    await expect(page.getByRole("button", { name: "Denemeyi Bitir" })).toBeVisible();

    // Quick search modal via Ara button
    await page.getByRole("button", { name: "Ara", exact: true }).click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await dialog.locator("input").fill("Ohm");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    expect(errors).toEqual([]);
  });

  test("settings exports valid portable .json backup and resets local data cleanly", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await enterCampusAsNamed(page, { name: "Deniz", grade: "10" });

    await page.getByRole("button", { name: "Ayarlar" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Ayarlar ve Veri Yönetimi" })
    ).toBeVisible();

    // Download .json backup and verify structure
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Tüm Verilerimi .json İndir" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^bozkiredu-mtal-plus-yedek-\d{4}-\d{2}-\d{2}\.json$/);

    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
    expect(parsed.schemaVersion).toBeTruthy();
    expect(parsed.store?.profile?.firstName).toBe("Deniz");
    expect(parsed.store?.selectedGrade).toBe(10);

    // Inline 2-step reset confirmation returns cleanly to landing
    await page.getByRole("button", { name: "Yerel Veriyi Sıfırla" }).click();
    await page.getByRole("button", { name: "Evet, Tüm Yerel Veriyi Sil" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "BozkırEdu MTAL+" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("static course SEO page (/elektrik-elektronik/10/elektrik-elektronik-esaslari/) serves rich head & hydrates directly", async ({
    page,
    request,
  }) => {
    const errors = attachErrorCollector(page);
    const res = await request.get("/elektrik-elektronik/10/elektrik-elektronik-esaslari/");
    expect(res.ok()).toBe(true);
    const rawHtml = await res.text();
    expect(rawHtml).toContain("10. Sınıf Elektrik-Elektronik Esasları Çalışma Özetleri ve Test | BozkırEdu");
    expect(rawHtml).toContain('rel="canonical" href="https://plus.bozkiredu.org/elektrik-elektronik/10/elektrik-elektronik-esaslari/"');
    expect(rawHtml).toContain("Elektriğin Temel Esasları");

    await page.goto("/elektrik-elektronik/10/elektrik-elektronik-esaslari/");
    await expect(page.getByRole("heading", { level: 1, name: /Hoş geldin/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ü1.*Elektriğin Temel Esasları/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("mobile viewport (390x844) has zero horizontal overflow across landing and campus", async ({
    page,
  }) => {
    const errors = attachErrorCollector(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const landingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(landingOverflow).toBe(false);

    await page.getByRole("radio", { name: "Konuk Girişi" }).click();
    await page.getByRole("button", { name: "Konuk Olarak Başla" }).click();
    await expect(page.getByRole("heading", { name: /Hoş geldin, Konuk/i })).toBeVisible();

    const campusOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(campusOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
