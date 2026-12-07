import { useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  AnimationMode,
  FieldSlug,
  GradeLevel,
  ProgressStore,
  ThemePresetId,
} from "../types/curriculum";
import {
  getBranchesForField,
  isBranchOptionalForGrade,
  LANDING_DEPARTMENTS,
  LOCAL_PRIVACY_NOTICE,
  OPEN_SOURCE_NOTICE,
  validateOnboardingInput,
} from "../lib/landingData";
import { THEME_PRESETS } from "../lib/theme";
import { PRESET_PALETTES } from "../lib/astryxThemes";
import {
  IconArrowRight,
  IconUpload,
} from "./Icons";

interface LandingPageProps {
  store: ProgressStore;
  manifestCounts: {
    courses: number;
    units: number;
    glossaryCount: number;
  };
  onCompleteOnboarding: (payload: {
    mode: "named" | "guest";
    firstName: string;
    lastName?: string;
    fieldSlug: FieldSlug;
    branchSlug?: string;
    grade: GradeLevel;
    animationMode: AnimationMode;
  }) => void;
  onSelectTheme: (preset: ThemePresetId) => void;
  onChangeAnimation: (mode: AnimationMode) => void;
  onImportBackupFile: (file: File) => Promise<void>;
}

const SELECTABLE_FIELDS = LANDING_DEPARTMENTS.filter((f) => f.slug !== "ortak");

const DEPARTMENT_STATS: Record<string, { courses: number; units: number; branches: number }> = {
  "elektrik-elektronik": { courses: 44, units: 245, branches: 10 },
  "saglik-hizmetleri": { courses: 23, units: 142, branches: 3 },
  "muhasebe-finansman": { courses: 24, units: 136, branches: 3 },
};

export function LandingPage({
  store,
  manifestCounts,
  onCompleteOnboarding,
  onSelectTheme,
  onChangeAnimation,
  onImportBackupFile,
}: LandingPageProps) {
  const [entryMode, setEntryMode] = useState<"named" | "guest">("named");
  const [firstName, setFirstName] = useState(
    store.profile.mode === "named" ? store.profile.firstName : ""
  );
  const [lastName, setLastName] = useState(store.profile.lastName ?? "");
  const [fieldSlug, setFieldSlug] = useState<FieldSlug>(
    store.selectedField === "ortak" || store.selectedField === "bilisim"
      ? "elektrik-elektronik"
      : store.selectedField
  );
  const [grade, setGrade] = useState<GradeLevel>(store.selectedGrade);
  const [branchSlug, setBranchSlug] = useState<string>(
    store.selectedBranch ?? ""
  );
  const [animationMode, setAnimationMode] = useState<AnimationMode>(
    store.settings.animationMode
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const branches = getBranchesForField(fieldSlug);
  const branchOptional = isBranchOptionalForGrade(grade);

  const handleFieldChange = (nextField: FieldSlug) => {
    setFieldSlug(nextField);
    setBranchSlug("");
    setErrorMsg(null);
  };

  const handleMotionChange = (val: string) => {
    const next: AnimationMode = val === "none" ? "none" : "animated";
    setAnimationMode(next);
    onChangeAnimation(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateOnboardingInput({
      mode: entryMode,
      firstName,
      lastName,
      fieldSlug,
      branchSlug: branchSlug || undefined,
      grade,
      animationMode,
    });
    if (!res.valid || !res.normalized) {
      setErrorMsg(res.errors[0] ?? "Giriş bilgilerini kontrol edin.");
      return;
    }
    setErrorMsg(null);
    onCompleteOnboarding({
      mode: res.normalized.mode,
      firstName: res.normalized.firstName,
      lastName: res.normalized.lastName,
      fieldSlug: res.normalized.fieldSlug,
      branchSlug: res.normalized.branchSlug,
      grade: res.normalized.grade,
      animationMode: res.normalized.animationMode,
    });
  };

  const handleBackupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onImportBackupFile(file);
      setImportStatus("Yedek dosyanız başarıyla içe aktarıldı.");
    } catch (err) {
      setImportStatus(
        err instanceof Error ? err.message : "Yedek dosyası okunamadı."
      );
    } finally {
      e.target.value = "";
    }
  };

  return (
    <main id="main-content" className="bz-container bz-panel-enter">
      <section className="bz-landing-grid" aria-labelledby="landing-heading">
        {/* Left: Product truth, curriculum ledger, privacy & open-source guarantees */}
        <VStack gap={5}>
          <VStack gap={3}>
            <h1 id="landing-heading" className="bz-hero-title">
              Bozkıredu MTAL+
            </h1>
            <p className="bz-hero-lead">
              Türkiye 9–12. sınıf Mesleki ve Teknik Anadolu Liseleri için{" "}
              <strong>{manifestCounts.courses} güncel 2026 MEB ders kitabı</strong>,{" "}
              <strong>{manifestCounts.units} ünite</strong> ve{" "}
              <strong>{manifestCounts.glossaryCount.toLocaleString("tr-TR")} terim</strong>{" "}
              tek bir sade, çevrimdışı ve açık kaynak çalışma kampüsünde.
            </p>
          </VStack>

          {/* Compact minimal curriculum list */}
          <VStack gap={1.5}>
            <Text type="label" color="secondary" weight="semibold">
              Kapsanan Bölümler ve Alt Dallar
            </Text>
            <VStack gap={0} className="bz-ledger">
              {SELECTABLE_FIELDS.map((dept) => {
                const st = DEPARTMENT_STATS[dept.slug];
                return (
                  <div key={dept.slug} className="bz-ledger-row" style={{ paddingBlock: "11px" }}>
                    <Text weight="medium">{dept.name}</Text>
                    {st && (
                      <Text
                        type="supporting"
                        color="secondary"
                        hasTabularNumbers
                        style={{ whiteSpace: "nowrap", textAlign: "right" }}
                      >
                        {st.courses} kitap · {st.units} ünite · {st.branches} dal
                      </Text>
                    )}
                  </div>
                );
              })}
              <div className="bz-ledger-row" style={{ paddingBlock: "11px" }}>
                <Text weight="medium">
                  Ortak Alan (Mesleki Gelişim Atölyesi 9 &amp; Ahilik 12)
                </Text>
                <Text
                  type="supporting"
                  color="secondary"
                  hasTabularNumbers
                  style={{ whiteSpace: "nowrap" }}
                >
                  2 kitap · 12 ünite
                </Text>
              </div>
            </VStack>
          </VStack>

          {/* Privacy & Open-Source commitment */}
          <VStack gap={1.5}>
            <Heading level={2}>Verileriniz Sadece Sizin Cihazınızda</Heading>
            <Text color="secondary" as="p" style={{ margin: 0, lineHeight: 1.65 }}>
              {LOCAL_PRIVACY_NOTICE.summary}
            </Text>
            <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
              {OPEN_SOURCE_NOTICE.summary}
            </Text>
          </VStack>
        </VStack>

        {/* Right: Direct working onboarding card */}
        <Card padding={5} elevation="none">
          <form onSubmit={handleSubmit}>
            <VStack gap={4}>
              <VStack gap={1}>
                <Heading level={2}>Çalışma Alanını Hazırla</Heading>
                <Text type="supporting" color="secondary">
                  Hesap açmadan hemen başla — tercihlerin cihazında saklanır.
                </Text>
              </VStack>

              <SegmentedControl
                label="Giriş biçimi"
                value={entryMode}
                onChange={(val) => {
                  setEntryMode(val === "guest" ? "guest" : "named");
                  setErrorMsg(null);
                }}
                layout="fill"
              >
                <SegmentedControlItem value="named" label="İsimle Giriş" />
                <SegmentedControlItem value="guest" label="Konuk Girişi" />
              </SegmentedControl>

              {entryMode === "named" ? (
                <div className="bz-two-col">
                  <TextInput
                    label="Ad"
                    value={firstName}
                    onChange={(v) => {
                      setFirstName(v);
                      setErrorMsg(null);
                    }}
                    placeholder="Örn. Deniz"
                    autoComplete="given-name"
                  />
                  <TextInput
                    label="Soyad (isteğe bağlı)"
                    value={lastName}
                    onChange={setLastName}
                    placeholder="İsteğe bağlı"
                    autoComplete="family-name"
                  />
                </div>
              ) : (
                <Text type="supporting" color="secondary" as="p" style={{ margin: 0 }}>
                  Konuk modunda ad girmeden tüm derslere erişebilir, ilerlemeni cihazında
                  tutabilir ve istediğin zaman Ayarlar&apos;dan ad ekleyerek profilini
                  koruyabilirsin.
                </Text>
              )}

              <Selector
                label="Bölüm (Alan)"
                value={fieldSlug}
                onChange={(val) => {
                  if (val) handleFieldChange(val as FieldSlug);
                }}
                options={SELECTABLE_FIELDS.map((f) => ({
                  value: f.slug,
                  label: f.name,
                  description: f.description,
                }))}
              />

              <VStack gap={1.5}>
                <Text type="label" weight="medium">
                  Sınıf Düzeyi
                </Text>
                <SegmentedControl
                  label="Sınıf düzeyi"
                  value={String(grade)}
                  onChange={(val) => setGrade(Number(val) as GradeLevel)}
                  layout="fill"
                >
                  <SegmentedControlItem value="9" label="9. Sınıf" />
                  <SegmentedControlItem value="10" label="10. Sınıf" />
                  <SegmentedControlItem value="11" label="11. Sınıf" />
                  <SegmentedControlItem value="12" label="12. Sınıf" />
                </SegmentedControl>
              </VStack>

              <Selector
                label={branchOptional ? "Alt Dal (isteğe bağlı)" : "Alt Dal"}
                description={
                  branchOptional
                    ? "9. sınıfta alan ortak dersleri görülür; istersen şimdiden dalını seçebilirsin."
                    : "Seçilen alt dala özel dersler ve alan ortak dersleri birlikte listelenir."
                }
                value={branchSlug || "__all__"}
                onChange={(val) =>
                  setBranchSlug(!val || val === "__all__" ? "" : val)
                }
                options={[
                  {
                    value: "__all__",
                    label: "Tüm Alt Dallar (Genel Görünüm)",
                    description: "Bölümdeki tüm dal derslerini göster",
                  },
                  ...branches.map((b) => ({
                    value: b.slug,
                    label: b.name,
                    description: b.description,
                  })),
                ]}
              />

              <VStack gap={1.5}>
                <Text type="label" weight="medium">
                  Arayüz Hareketi
                </Text>
                <SegmentedControl
                  label="Animasyon tercihi"
                  value={animationMode}
                  onChange={handleMotionChange}
                  layout="fill"
                >
                  <SegmentedControlItem value="animated" label="Animasyonlu" />
                  <SegmentedControlItem value="none" label="Animasyonsuz" />
                </SegmentedControl>
              </VStack>

              {errorMsg && (
                <Banner status="error" title="Eksik bilgi" description={errorMsg} />
              )}

              {importStatus && (
                <Banner status="info" title="Yedek işlemi" description={importStatus} />
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                label={
                  entryMode === "guest"
                    ? "Konuk Olarak Başla"
                    : "Çalışma Kampüsüne Gir"
                }
                icon={<IconArrowRight size={17} />}
              />

              <Divider />

              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                <Text type="supporting" color="secondary">
                  Başka cihazdan yedeğin mi var?
                </Text>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleBackupUpload}
                  style={{ display: "none" }}
                />
                <Button
                  label=".json Yedeği Yükle"
                  size="sm"
                  variant="ghost"
                  icon={<IconUpload size={15} />}
                  onClick={() => fileInputRef.current?.click()}
                />
              </HStack>
            </VStack>
          </form>
        </Card>
      </section>

      <Divider />

      {/* Minimal compact 10-Theme pill switcher */}
      <section style={{ paddingBlock: "20px 28px" }} aria-labelledby="themes-heading">
        <VStack gap={2}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <Text type="label" color="secondary" weight="semibold" id="themes-heading">
              Tema Seçimi (10 Tema)
            </Text>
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
          </HStack>

          <div className="bz-theme-pills">
            {THEME_PRESETS.map((preset) => {
              const pal = PRESET_PALETTES[preset.id];
              const active = store.settings.themePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="bz-theme-pill"
                  aria-pressed={active}
                  onClick={() => onSelectTheme(preset.id)}
                >
                  <span
                    className="bz-theme-pill-dot"
                    style={{
                      background:
                        preset.mode === "dark" ? pal.body : pal.accent,
                    }}
                    aria-hidden="true"
                  />
                  <span>{preset.name}</span>
                </button>
              );
            })}
          </div>
        </VStack>
      </section>
    </main>
  );
}
