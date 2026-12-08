import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  AnimationMode,
  CurriculumIndex,
  FieldSlug,
  GradeLevel,
  ProgressStore,
  ReadingScale,
  ThemePresetId,
} from "./types/curriculum";
import { BOZKIREDU_ASTRYX_THEMES } from "./lib/astryxThemes";
import { loadManifest } from "./lib/data";
import {
  clearCachedUnitsOffline,
  createEmptyStore,
  exportPortableBackup,
  importPortableBackup,
  loginAsGuest,
  loginWithName,
  readStoreFromIndexedDb,
  readStoreSync,
  recordActivityScore,
  recordFlashcardReview,
  recordMockExam,
  recordQuizResult,
  recordUnitVisit,
  saveCardNote,
  setAnimationPreference,
  setFieldAndGrade,
  setReadingScale,
  STORAGE_KEY,
  subscribeStore,
  toggleBookmarkCard,
  toggleUnderstoodCard,
  updateAppSettings,
  upgradeGuestToNamed,
  writeStoreSync,
} from "./lib/storage";
import {
  applyAnimationMode,
  applyThemePreset,
  getThemeMeta,
  toggleThemePreset,
} from "./lib/theme";
import { CampusHome } from "./components/CampusHome";
import { LandingPage } from "./components/LandingPage";
import { TopBar, type AppView } from "./components/TopBar";

const CommandSearchModal = lazy(() =>
  import("./components/CommandSearchModal").then((m) => ({
    default: m.CommandSearchModal,
  }))
);
const GlossaryView = lazy(() =>
  import("./components/GlossaryView").then((m) => ({
    default: m.GlossaryView,
  }))
);
const LegalModal = lazy(() =>
  import("./components/LegalModal").then((m) => ({
    default: m.LegalModal,
  }))
);
const MockExamView = lazy(() =>
  import("./components/MockExamView").then((m) => ({
    default: m.MockExamView,
  }))
);
const ReferenceTablesView = lazy(() =>
  import("./components/ReferenceTablesView").then((m) => ({
    default: m.ReferenceTablesView,
  }))
);
const ReviewBoxView = lazy(() =>
  import("./components/ReviewBoxView").then((m) => ({
    default: m.ReviewBoxView,
  }))
);
const SettingsView = lazy(() =>
  import("./components/SettingsView").then((m) => ({
    default: m.SettingsView,
  }))
);
const ToolsHubView = lazy(() =>
  import("./components/ToolsHubView").then((m) => ({
    default: m.ToolsHubView,
  }))
);
const UnitStudio = lazy(() =>
  import("./components/UnitStudio").then((m) => ({
    default: m.UnitStudio,
  }))
);

const ONBOARDED_KEY = "bozkiredu-mtal-onboarded-v1";

function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === "1";
  } catch {
    return false;
  }
}

function markOnboarded(value: boolean): void {
  try {
    if (value) {
      localStorage.setItem(ONBOARDED_KEY, "1");
    } else {
      localStorage.removeItem(ONBOARDED_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function App() {
  const [store, setStore] = useState<ProgressStore>(() => readStoreSync());
  const [hasEntered, setHasEntered] = useState<boolean>(() =>
    hasCompletedOnboarding()
  );
  const [view, setView] = useState<AppView>(() =>
    hasCompletedOnboarding() ? "campus" : "landing"
  );
  const [activeUnitId, setActiveUnitId] = useState<string | null>(null);
  const [index, setIndex] = useState<CurriculumIndex | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [focusedSubjectSlug, setFocusedSubjectSlug] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);

  // Sync store updates + recover from IndexedDB if localStorage was cleared
  useEffect(() => {
    const unsub = subscribeStore((next) => setStore(next));
    void readStoreFromIndexedDb().then((idbStore) => {
      if (!idbStore) return;
      const current = readStoreSync();
      if (
        Object.keys(current.units).length === 0 &&
        Object.keys(idbStore.units).length > 0
      ) {
        writeStoreSync(idbStore);
      }
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setStore(readStoreSync());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      unsub();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Load curriculum manifest
  useEffect(() => {
    let active = true;
    loadManifest()
      .then((idx) => {
        if (!active) return;
        setIndex(idx);
      })
      .catch((err) => {
        if (!active) return;
        setManifestError(
          err instanceof Error ? err.message : "Müfredat manifesti yüklenemedi."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep DOM dataset & meta tags synchronized with theme & motion mode
  useEffect(() => {
    applyThemePreset(store.settings.themePreset);
    applyAnimationMode(store.settings.animationMode);
  }, [store.settings.themePreset, store.settings.animationMode]);

  // Global Ctrl+K / Cmd+K search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (hasEntered) setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasEntered]);

  // Read optional SEO clean pathname (/{alan}/{sinif}/{ders}/) or query params (?alan=, ?sinif=, ?ders=, ?sayfa=, ?unite=)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const pathParts = window.location.pathname
        .split("/")
        .map((s) => s.trim())
        .filter(Boolean);

      const validFields: FieldSlug[] = [
        "elektrik-elektronik",
        "saglik-hizmetleri",
        "muhasebe-finansman",
      ];

      let alan = params.get("alan");
      let sinif = params.get("sinif");
      let ders = params.get("ders");
      const sayfa = params.get("sayfa");
      const unite = params.get("unite");

      if (pathParts.length >= 1 && (validFields.includes(pathParts[0] as FieldSlug) || pathParts[0] === "ortak")) {
        alan = pathParts[0] === "ortak" ? store.selectedField : pathParts[0];
        if (pathParts[1]) sinif = pathParts[1];
        if (pathParts[2]) ders = pathParts[2];
      }

      if (alan && validFields.includes(alan as FieldSlug)) {
        const gradeNum = Number(sinif);
        const validGrade: GradeLevel =
          gradeNum === 9 || gradeNum === 10 || gradeNum === 11 || gradeNum === 12
            ? gradeNum
            : store.selectedGrade;
        setFieldAndGrade(alan as FieldSlug, validGrade);
        if (ders) setFocusedSubjectSlug(ders);
        if (!hasCompletedOnboarding()) {
          loginAsGuest(alan as FieldSlug, validGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setView("campus");
      } else if (alan === "ortak" || (pathParts[0] === "ortak" && sinif)) {
        const gradeNum = Number(sinif);
        const validGrade: GradeLevel =
          gradeNum === 9 || gradeNum === 10 || gradeNum === 11 || gradeNum === 12
            ? gradeNum
            : 9;
        const targetField: FieldSlug =
          store.selectedField === "bilisim" || store.selectedField === "ortak"
            ? "elektrik-elektronik"
            : store.selectedField;
        setFieldAndGrade(targetField, validGrade);
        if (ders) setFocusedSubjectSlug(ders);
        if (!hasCompletedOnboarding()) {
          loginAsGuest(targetField, validGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setView("campus");
      }

      if (sayfa === "sozluk") {
        if (!hasCompletedOnboarding()) {
          loginAsGuest(store.selectedField, store.selectedGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setView("glossary");
      } else if (sayfa === "referans") {
        if (!hasCompletedOnboarding()) {
          loginAsGuest(store.selectedField, store.selectedGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setView("references");
      } else if (sayfa === "deneme") {
        if (!hasCompletedOnboarding()) {
          loginAsGuest(store.selectedField, store.selectedGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setView("mock-exam");
      } else if (sayfa === "atolye") {
        if (!hasCompletedOnboarding()) {
          loginAsGuest(store.selectedField, store.selectedGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setView("tools");
      } else if (unite) {
        if (!hasCompletedOnboarding()) {
          loginAsGuest(store.selectedField, store.selectedGrade);
          markOnboarded(true);
          setHasEntered(true);
        }
        setActiveUnitId(unite);
        setView("unit");
      }
    } catch {
      // ignore invalid URL params
    }
    // run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamic document title & meta description for SEO and accessibility (WCAG 2.4.2)
  useEffect(() => {
    const unitMeta = activeUnitId ? index?.unitsById.get(activeUnitId) : undefined;
    const titles: Record<AppView, string> = {
      landing: "Meslek Lisesi (MTAL) Ders Notları, Konu Anlatımı ve Test | Bozkıredu",
      campus: `${store.selectedGrade}. Sınıf Meslek Lisesi Ders Notları | Bozkıredu MTAL+`,
      unit: unitMeta
        ? `${unitMeta.title} (${unitMeta.grade}. Sınıf ${unitMeta.subjectName}) | Bozkıredu MTAL+`
        : "Ünite Konu Anlatımı ve Test | Bozkıredu MTAL+",
      glossary: "Meslek Lisesi Terim Sözlüğü (7.031 Kavram) | Bozkıredu MTAL+",
      "mock-exam": "MTAL Karma Deneme Sınavı ve Test Çöz | Bozkıredu MTAL+",
      review: "Tekrar Kutusu (Leitner Kartlar) | Bozkıredu MTAL+",
      references: "MTAL Cep Referans Tabloları (İSG, Direnç, Vital, TDHP) | Bozkıredu",
      tools: "Çalışma Atölyesi (Sprint, Pomodoro, Hesaplayıcı) | Bozkıredu MTAL+",
      settings: "Ayarlar ve Veri Yönetimi | Bozkıredu MTAL+",
    };
    const descriptions: Record<AppView, string> = {
      landing:
        "9, 10, 11 ve 12. sınıf Elektrik-Elektronik, Sağlık Hizmetleri ve Muhasebe ders notları, 2026 MEB ünite özetleri, bilgi kartları ve ücretsiz testler.",
      campus: `${store.selectedGrade}. sınıf MTAL ders kitapları, ünite konu anlatımları, bilgi kartları ve ücretsiz testler.`,
      unit: unitMeta
        ? `${unitMeta.grade}. sınıf ${unitMeta.subjectName} — Ünite ${unitMeta.unitNumber}: ${unitMeta.title} konu anlatımı, bilgi kartları, D/Y ve test soruları.`
        : "MEB 2026 müfredatına uygun ünite konu anlatımı, bilgi kartları ve testler.",
      glossary:
        "Elektrik-Elektronik, Sağlık Hizmetleri ve Muhasebe alanları için 7.031 mesleki terim sözlüğü ve anlık Türkçe arama.",
      "mock-exam":
        "Meslek lisesi derslerinin tüm ünitelerinden ücretsiz rastgele çoktan seçmeli deneme sınavı oluştur ve çöz.",
      review:
        "Yanlış çözülen sorular, tekrar bekleyen Leitner bilgi kartları ve yer imli konu notları.",
      references:
        "İSG güvenlik işaretleri, 4-bant direnç renk kodları, normal vital bulgular ve Tek Düzen Hesap Planı (TDHP) çevrimdışı özet tabloları.",
      tools:
        "60 saniye hızlı sprint, 14 günlük çalışma karnesi, sınav takvimi, Ohm/Direnç/VKİ/KDV hesaplayıcı ve çevrimdışı PDF kitaplığı.",
      settings:
        "10 hazır çalışma teması, animasyonlu/animasyonsuz mod ve taşınabilir .json yedekleme ayarları.",
    };
    document.title = titles[view];
    const descMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (descMeta) {
      descMeta.content = descriptions[view];
    }
  }, [view, activeUnitId, index, store.selectedGrade]);

  const handleOpenUnit = useCallback((unitId: string) => {
    recordUnitVisit(unitId);
    setActiveUnitId(unitId);
    setView("unit");
    window.scrollTo({ top: 0 });
  }, []);

  const handleSelectTheme = useCallback((preset: ThemePresetId) => {
    updateAppSettings({ themePreset: preset });
  }, []);

  const handleChangeAnimation = useCallback((mode: AnimationMode) => {
    setAnimationPreference(mode);
  }, []);

  const handleToggleMotion = useCallback(() => {
    const next: AnimationMode =
      store.settings.animationMode === "animated" ? "none" : "animated";
    setAnimationPreference(next);
  }, [store.settings.animationMode]);

  const handleToggleQuickDark = useCallback(() => {
    const next = toggleThemePreset(store.settings.themePreset);
    updateAppSettings({ themePreset: next });
  }, [store.settings.themePreset]);

  const handleCompleteOnboarding = useCallback(
    (payload: {
      mode: "named" | "guest";
      firstName: string;
      lastName?: string;
      fieldSlug: FieldSlug;
      branchSlug?: string;
      grade: GradeLevel;
      animationMode: AnimationMode;
    }) => {
      if (payload.mode === "guest") {
        loginAsGuest(payload.fieldSlug, payload.grade, payload.branchSlug);
      } else {
        loginWithName(
          payload.firstName,
          payload.lastName,
          payload.fieldSlug,
          payload.grade,
          undefined,
          payload.branchSlug
        );
      }
      setAnimationPreference(payload.animationMode);
      markOnboarded(true);
      setHasEntered(true);
      setView("campus");
      window.scrollTo({ top: 0 });
    },
    []
  );

  const handleExportBackup = useCallback(async () => {
    const bundle = await exportPortableBackup({
      includeCachedUnits: false,
      includePdfs: true,
    });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `bozkiredu-mtal-plus-yedek-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportBackup = useCallback(
    async (file: File, mode: "replace" | "merge"): Promise<string> => {
      const text = await file.text();
      const res = await importPortableBackup(text, mode);
      if (!res.ok) {
        throw new Error(res.error ?? "Yedek dosyası doğrulanamadı.");
      }
      markOnboarded(true);
      setHasEntered(true);
      return `${res.importedUnits} ünite ilerlemesi başarıyla içe aktarıldı (${mode === "merge" ? "birleştirildi" : "üzerine yazıldı"}).`;
    },
    []
  );

  const handleResetAllData = useCallback(async () => {
    await clearCachedUnitsOffline();
    const empty = createEmptyStore();
    writeStoreSync(empty);
    markOnboarded(false);
    setHasEntered(false);
    setActiveUnitId(null);
    setView("landing");
  }, []);

  const themeMeta = getThemeMeta(store.settings.themePreset);
  const activeAstryxTheme =
    BOZKIREDU_ASTRYX_THEMES[store.settings.themePreset] ??
    BOZKIREDU_ASTRYX_THEMES["bw-light"];

  const activeUnitRef =
    activeUnitId && index ? index.unitsById.get(activeUnitId) : undefined;

  const manifestCounts = {
    courses: index?.subjects.length ?? 93,
    units: index?.units.length ?? 535,
    glossaryCount: 7031,
  };

  return (
    <Theme theme={activeAstryxTheme} mode={themeMeta.mode}>
      <div className="bz-root">
        <a href="#main-content" className="bz-skip-link">
          İçeriğe atla
        </a>

        <TopBar
          view={view}
          store={store}
          hasEnteredCampus={hasEntered}
          onNavigate={(next) => {
            setView(next);
            window.scrollTo({ top: 0 });
          }}
          onOpenSearch={() => setSearchOpen(true)}
          onToggleMotion={handleToggleMotion}
          onToggleQuickDark={handleToggleQuickDark}
        />

        {manifestError && (
          <div className="bz-container" style={{ paddingTop: "16px" }}>
            <Banner
              status="error"
              title="Müfredat verisi yüklenemedi"
              description={manifestError}
            />
          </div>
        )}

        {view === "landing" && (
          <LandingPage
            store={store}
            manifestCounts={manifestCounts}
            onCompleteOnboarding={handleCompleteOnboarding}
            onSelectTheme={handleSelectTheme}
            onChangeAnimation={handleChangeAnimation}
            onImportBackupFile={async (file) => {
              await handleImportBackup(file, "replace");
              setView("campus");
            }}
          />
        )}

        {view === "campus" &&
          (index ? (
            <CampusHome
              index={index}
              store={store}
              focusedSubjectSlug={focusedSubjectSlug}
              onOpenUnit={handleOpenUnit}
              onChangeSelection={(field, grade, branch) => {
                setFocusedSubjectSlug(null);
                setFieldAndGrade(field, grade, branch);
              }}
            />
          ) : (
            <main id="main-content" className="bz-container" style={{ paddingBlock: "40px" }}>
              <Card padding={5}>
                <Text color="secondary">Müfredat kataloğu yükleniyor...</Text>
              </Card>
            </main>
          ))}

        <Suspense
          fallback={
            <main id="main-content" className="bz-container" style={{ paddingBlock: "40px" }}>
              <Card padding={5}>
                <Text color="secondary">Modül yükleniyor...</Text>
              </Card>
            </main>
          }
        >
          {view === "unit" &&
            (activeUnitRef ? (
              <UnitStudio
                unitRef={activeUnitRef}
                siblingUnits={
                  index?.subjectsByKey.get(activeUnitRef.subjectKey)?.units ?? []
                }
                unitsProgress={store.units}
                progress={store.units[activeUnitRef.id]}
                readingScale={store.readingScale}
                onBack={() => setView("campus")}
                onOpenUnit={handleOpenUnit}
                onChangeReadingScale={(scale: ReadingScale) => setReadingScale(scale)}
                onToggleUnderstood={toggleUnderstoodCard}
                onToggleBookmark={toggleBookmarkCard}
                onSaveNote={saveCardNote}
                onRecordFlashcard={recordFlashcardReview}
                onRecordActivity={recordActivityScore}
                onRecordQuiz={recordQuizResult}
              />
            ) : (
              <main id="main-content" className="bz-container" style={{ paddingBlock: "40px" }}>
                <Card padding={5}>
                  <VStack gap={3}>
                    <Text color="secondary">Seçili ünite bulunamadı.</Text>
                    <Button
                      label="Derslere Dön"
                      variant="secondary"
                      onClick={() => setView("campus")}
                    />
                  </VStack>
                </Card>
              </main>
            ))}

          {view === "glossary" && (
            <GlossaryView
              defaultField={
                store.selectedField === "bilisim" ? "elektrik-elektronik" : store.selectedField
              }
              onOpenUnit={handleOpenUnit}
            />
          )}

          {view === "mock-exam" && index && (
            <MockExamView
              index={index}
              store={store}
              onRecordMockExam={recordMockExam}
            />
          )}

          {view === "review" && index && (
            <ReviewBoxView
              index={index}
              store={store}
              onOpenUnit={handleOpenUnit}
            />
          )}

          {view === "references" && <ReferenceTablesView />}

          {view === "tools" && index && (
            <ToolsHubView
              index={index}
              store={store}
              onOpenUnit={handleOpenUnit}
            />
          )}

          {view === "settings" && (
            <SettingsView
              store={store}
              onSelectTheme={handleSelectTheme}
              onChangeAnimation={handleChangeAnimation}
              onChangeReadingScale={setReadingScale}
              onSaveProfile={(payload) => {
                if (store.profile.mode === "guest") {
                  upgradeGuestToNamed(payload.firstName, payload.lastName);
                } else {
                  loginWithName(
                    payload.firstName,
                    payload.lastName,
                    payload.fieldSlug,
                    payload.grade,
                    undefined,
                    payload.branchSlug
                  );
                }
                setFieldAndGrade(payload.fieldSlug, payload.grade, payload.branchSlug);
              }}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetAllData={handleResetAllData}
              onOpenLanding={() => {
                setView("landing");
                window.scrollTo({ top: 0 });
              }}
              onOpenLegal={() => setLegalOpen(true)}
            />
          )}

          {searchOpen && (
            <CommandSearchModal
              isOpen={searchOpen}
              index={index}
              onClose={() => setSearchOpen(false)}
              onSelectUnit={handleOpenUnit}
            />
          )}

          {legalOpen && (
            <LegalModal
              isOpen={legalOpen}
              onClose={() => setLegalOpen(false)}
            />
          )}
        </Suspense>

        <footer className="bz-footer bz-no-print">
          <div className="bz-container">
            <VStack gap={1.5}>
              <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.55 }}>
                Bozkıredu MTAL+, MEB&apos;e bağlı resmî bir kurum uygulaması değildir; kamuya açık
                öğretim programları referans alınarak bağımsız ve ücretsiz hazırlanmış açık kaynak bir
                eğitim projesidir.
              </Text>
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                <Text type="supporting" color="secondary">
                  <a
                    href="https://bozkiredu.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: "var(--color-text-primary)",
                      textDecoration: "underline",
                      textUnderlineOffset: "3px",
                      fontWeight: 500,
                    }}
                  >
                    bozkiredu.org
                  </a>{" "}
                  tarafından geliştirildi · MIT Açık Kaynak · Çevrimdışı PWA
                </Text>
                <HStack gap={3} vAlign="center" wrap="wrap">
                  <button
                    type="button"
                    className="bz-link-btn"
                    style={{ fontSize: "0.84rem" }}
                    onClick={() => setLegalOpen(true)}
                  >
                    Yasal Uyarı, KVKK ve İletişim
                  </button>
                  <a
                    href="https://github.com/BozkirAI/mtal-plus/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontSize: "0.84rem",
                      color: "var(--color-text-secondary)",
                      textDecoration: "underline",
                      textUnderlineOffset: "3px",
                    }}
                  >
                    İçerik Bildirimi (GitHub)
                  </a>
                </HStack>
              </HStack>
            </VStack>
          </div>
        </footer>
      </div>
    </Theme>
  );
}
