import { useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  MTAL_FIELDS,
  type AnimationMode,
  type FieldSlug,
  type GradeLevel,
  type ProgressStore,
  type ReadingScale,
  type ThemePresetId,
} from "../types/curriculum";
import { getBranchesForField, LOCAL_PRIVACY_NOTICE } from "../lib/landingData";
import { THEME_PRESETS } from "../lib/theme";
import { PRESET_PALETTES } from "../lib/astryxThemes";
import { IconDownload, IconUpload } from "./Icons";

interface SettingsViewProps {
  store: ProgressStore;
  onSelectTheme: (preset: ThemePresetId) => void;
  onChangeAnimation: (mode: AnimationMode) => void;
  onChangeReadingScale: (scale: ReadingScale) => void;
  onSaveProfile: (payload: {
    firstName: string;
    lastName?: string;
    fieldSlug: FieldSlug;
    branchSlug?: string;
    grade: GradeLevel;
  }) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File, mode: "replace" | "merge") => Promise<string>;
  onResetAllData: () => Promise<void>;
  onOpenLanding: () => void;
  onOpenLegal: () => void;
}

const SELECTABLE_FIELDS = MTAL_FIELDS.filter(
  (f) => f.slug !== "bilisim" && f.slug !== "ortak"
);

export function SettingsView({
  store,
  onSelectTheme,
  onChangeAnimation,
  onChangeReadingScale,
  onSaveProfile,
  onExportBackup,
  onImportBackup,
  onResetAllData,
  onOpenLanding,
  onOpenLegal,
}: SettingsViewProps) {
  const [firstName, setFirstName] = useState(
    store.profile.mode === "named" ? store.profile.firstName : ""
  );
  const [lastName, setLastName] = useState(store.profile.lastName ?? "");
  const [fieldSlug, setFieldSlug] = useState<FieldSlug>(
    store.selectedField === "bilisim" || store.selectedField === "ortak"
      ? "elektrik-elektronik"
      : store.selectedField
  );
  const [grade, setGrade] = useState<GradeLevel>(store.selectedGrade);
  const [branchSlug, setBranchSlug] = useState<string>(
    store.selectedBranch ?? ""
  );
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [feedback, setFeedback] = useState<{
    status: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const branches = getBranchesForField(fieldSlug);

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setFeedback({
        status: "error",
        text: "Profili kaydetmek için ad alanı zorunludur (soyad isteğe bağlıdır).",
      });
      return;
    }
    onSaveProfile({
      firstName: firstName.trim(),
      lastName: lastName.trim() || undefined,
      fieldSlug,
      branchSlug: branchSlug || undefined,
      grade,
    });
    setFeedback({
      status: "success",
      text: "Profil ve bölüm tercihlerin cihazına kaydedildi.",
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const msg = await onImportBackup(file, importMode);
      setFeedback({ status: "success", text: msg });
    } catch (err) {
      setFeedback({
        status: "error",
        text: err instanceof Error ? err.message : "Yedek içe aktarılamadı.",
      });
    } finally {
      e.target.value = "";
    }
  };

  return (
    <main
      id="main-content"
      className="bz-container-narrow bz-panel-enter"
      style={{ paddingBlock: "28px 64px" }}
    >
      <VStack gap={5}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <VStack gap={0.5}>
            <Heading level={1}>Ayarlar ve Veri Yönetimi</Heading>
            <Text color="secondary">
              10 tema, animasyon tercihi, profil/bölüm seçimi ve .json yedekleme.
            </Text>
          </VStack>
          <Button
            label="Giriş Ekranını Aç"
            size="sm"
            variant="ghost"
            onClick={onOpenLanding}
          />
        </HStack>

        {feedback && (
          <Banner
            status={feedback.status}
            title={feedback.text}
            isDismissable
            dismissLabel="Kapat"
            onDismiss={() => setFeedback(null)}
          />
        )}

        {/* 10 Themes */}
        <Card padding={5}>
          <VStack gap={3}>
            <VStack gap={0.5}>
              <Heading level={2}>Tema Seçimi (10 Tema)</Heading>
              <Text type="supporting" color="secondary">
                Tüm temalar cihazında hatırlanır ve yüksek okunabilirlik kontrastı
                korur.
              </Text>
            </VStack>

            <div className="bz-swatch-grid">
              {THEME_PRESETS.map((preset) => {
                const pal = PRESET_PALETTES[preset.id];
                const active = store.settings.themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="bz-swatch-btn"
                    aria-pressed={active}
                    onClick={() => onSelectTheme(preset.id)}
                  >
                    <span
                      className="bz-swatch-dots"
                      style={{ background: pal.body }}
                      aria-hidden="true"
                    >
                      <span
                        className="bz-swatch-dot"
                        style={{ background: pal.card }}
                      />
                      <span
                        className="bz-swatch-dot"
                        style={{ background: pal.accent }}
                      />
                    </span>
                    <VStack gap={0}>
                      <Text size="sm" weight="semibold">
                        {preset.name}
                      </Text>
                      <Text size="xsm" color="secondary">
                        {preset.mode === "dark" ? "Koyu" : "Açık"}
                      </Text>
                    </VStack>
                  </button>
                );
              })}
            </div>
          </VStack>
        </Card>

        {/* Motion & Typography */}
        <Card padding={5}>
          <VStack gap={4}>
            <Heading level={2}>Hareket ve Okuma Konforu</Heading>

            <Switch
              label="Animasyonlu Mod"
              description="Kapattığında (Animasyonsuz Mod) tüm geçişler ve animasyonlar anında devre dışı bırakılır."
              value={store.settings.animationMode === "animated"}
              onChange={(checked) =>
                onChangeAnimation(checked ? "animated" : "none")
              }
            />

            <Divider />

            <VStack gap={1.5}>
              <Text type="label" weight="medium">
                Konu Anlatımı Yazı Boyutu
              </Text>
              <SegmentedControl
                label="Yazı boyutu"
                value={store.readingScale}
                onChange={(v) => onChangeReadingScale(v as ReadingScale)}
              >
                <SegmentedControlItem value="sm" label="Küçük" />
                <SegmentedControlItem value="md" label="Orta (Varsayılan)" />
                <SegmentedControlItem value="lg" label="Büyük" />
              </SegmentedControl>
            </VStack>
          </VStack>
        </Card>

        {/* Profile & Department */}
        <Card padding={5}>
          <form onSubmit={handleProfileSave}>
            <VStack gap={3}>
              <VStack gap={0.5}>
                <Heading level={2}>
                  {store.profile.mode === "guest"
                    ? "Konuk Profilini İsimli Profile Yükselt"
                    : "Profil, Bölüm ve Alt Dal"}
                </Heading>
                <Text type="supporting" color="secondary">
                  {store.profile.mode === "guest"
                    ? "Adını ekleyerek mevcut tüm ilerlemeni kaybetmeden kişisel profile geçebilirsin."
                    : "Adın ve bölüm tercihlerin yalnızca bu cihazda saklanır."}
                </Text>
              </VStack>

              <div className="bz-two-col">
                <TextInput
                  label="Ad"
                  value={firstName}
                  onChange={setFirstName}
                  placeholder="Adın"
                />
                <TextInput
                  label="Soyad (isteğe bağlı)"
                  value={lastName}
                  onChange={setLastName}
                  placeholder="İsteğe bağlı"
                />
              </div>

              <div className="bz-two-col">
                <Selector
                  label="Bölüm"
                  value={fieldSlug}
                  onChange={(val) => {
                    if (val) {
                      setFieldSlug(val as FieldSlug);
                      setBranchSlug("");
                    }
                  }}
                  options={SELECTABLE_FIELDS.map((f) => ({
                    value: f.slug,
                    label: f.name,
                  }))}
                />
                <Selector
                  label="Alt Dal"
                  value={branchSlug || "__all__"}
                  onChange={(val) =>
                    setBranchSlug(!val || val === "__all__" ? "" : val)
                  }
                  options={[
                    { value: "__all__", label: "Tüm Alt Dallar" },
                    ...branches.map((b) => ({ value: b.slug, label: b.name })),
                  ]}
                />
              </div>

              <SegmentedControl
                label="Sınıf düzeyi"
                value={String(grade)}
                onChange={(v) => setGrade(Number(v) as GradeLevel)}
              >
                <SegmentedControlItem value="9" label="9. Sınıf" />
                <SegmentedControlItem value="10" label="10. Sınıf" />
                <SegmentedControlItem value="11" label="11. Sınıf" />
                <SegmentedControlItem value="12" label="12. Sınıf" />
              </SegmentedControl>

              <HStack hAlign="end">
                <Button type="submit" label="Profili Kaydet" variant="primary" />
              </HStack>
            </VStack>
          </form>
        </Card>

        {/* Local Data & JSON Export/Import */}
        <Card padding={5}>
          <VStack gap={3}>
            <VStack gap={0.5}>
              <Heading level={2}>Yerel Veri Yedekleme (.json)</Heading>
              <Text type="supporting" color="secondary">
                {LOCAL_PRIVACY_NOTICE.summary}
              </Text>
            </VStack>

            <Text type="supporting" color="secondary" hasTabularNumbers>
              Kayıtlı ünite ilerlemesi: {Object.keys(store.units).length} · Geçmiş
              deneme: {store.mockExams.length}
            </Text>

            <HStack gap={2} wrap="wrap" vAlign="center">
              <Button
                label="Tüm Verilerimi .json İndir"
                variant="primary"
                icon={<IconDownload size={16} />}
                onClick={async () => {
                  await onExportBackup();
                  setFeedback({
                    status: "success",
                    text: "Yedek dosyası (.json) cihazına indirildi.",
                  });
                }}
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                style={{ display: "none" }}
              />

              <Button
                label=".json Yedeği İçe Aktar"
                variant="secondary"
                icon={<IconUpload size={16} />}
                onClick={() => fileInputRef.current?.click()}
              />

              <SegmentedControl
                label="İçe aktarma stratejisi"
                size="sm"
                value={importMode}
                onChange={(v) =>
                  setImportMode(v === "replace" ? "replace" : "merge")
                }
              >
                <SegmentedControlItem value="merge" label="Birleştir" />
                <SegmentedControlItem value="replace" label="Üzerine Yaz" />
              </SegmentedControl>
            </HStack>

            <Divider />

            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <Text type="supporting" color="secondary">
                Bu cihazdaki tüm yerel ilerleme ve ayarları temizle
              </Text>
              {confirmReset ? (
                <HStack gap={2}>
                  <Button
                    label="Vazgeç"
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmReset(false)}
                  />
                  <Button
                    label="Evet, Tüm Yerel Veriyi Sil"
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      await onResetAllData();
                      setConfirmReset(false);
                      setFeedback({
                        status: "info",
                        text: "Tüm yerel veriler sıfırlandı.",
                      });
                    }}
                  />
                </HStack>
              ) : (
                <Button
                  label="Yerel Veriyi Sıfırla"
                  size="sm"
                  variant="destructive"
                  onClick={() => setConfirmReset(true)}
                />
              )}
            </HStack>
            <Divider />

            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <Text type="supporting" color="secondary">
                MEB bağımsızlığı, KVKK gizlilik bildirimi ve eğitim amaçlı kullanım uyarıları
              </Text>
              <Button
                label="Yasal Uyarı ve KVKK"
                size="sm"
                variant="secondary"
                onClick={onOpenLegal}
              />
            </HStack>
          </VStack>
        </Card>
      </VStack>
    </main>
  );
}
