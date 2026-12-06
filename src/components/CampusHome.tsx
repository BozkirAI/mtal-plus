import { useMemo, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  MTAL_BRANCHES,
  MTAL_FIELDS,
  type CurriculumIndex,
  type FieldSlug,
  type FlatSubjectRef,
  type GradeLevel,
  type ProgressStore,
} from "../types/curriculum";
import { filterSubjectsByFieldBranchGrade } from "../lib/data";
import { getBranchesForField } from "../lib/landingData";
import { calculateDailyStreak } from "../lib/storage";
import { IconArrowRight, IconBook, IconCheck } from "./Icons";

interface CampusHomeProps {
  index: CurriculumIndex;
  store: ProgressStore;
  onOpenUnit: (unitId: string) => void;
  onChangeSelection: (field: FieldSlug, grade: GradeLevel, branch?: string) => void;
}

const SELECTABLE_FIELDS = MTAL_FIELDS.filter(
  (f) => f.slug !== "bilisim" && f.slug !== "ortak"
);

export function CampusHome({
  index,
  store,
  onOpenUnit,
  onChangeSelection,
}: CampusHomeProps) {
  const [expandedSubjectKey, setExpandedSubjectKey] = useState<string | null>(null);

  const activeField: FieldSlug =
    store.selectedField === "bilisim" || store.selectedField === "ortak"
      ? "elektrik-elektronik"
      : store.selectedField;

  const branches = getBranchesForField(activeField);

  const visibleSubjects = useMemo(
    () =>
      filterSubjectsByFieldBranchGrade(
        index,
        activeField,
        store.selectedGrade,
        store.selectedBranch
      ),
    [index, activeField, store.selectedGrade, store.selectedBranch]
  );

  const stats = useMemo(() => {
    let totalUnits = 0;
    let startedUnits = 0;
    let quizPassedUnits = 0;
    for (const subj of visibleSubjects) {
      for (const u of subj.units) {
        totalUnits += 1;
        const p = store.units[u.id];
        if (
          p &&
          (p.understoodCards.length > 0 ||
            p.masteredFlashcards.length > 0 ||
            p.quizBestScore !== undefined ||
            p.trueFalseBestScore !== undefined)
        ) {
          startedUnits += 1;
        }
        if (p && (p.quizBestScore ?? 0) >= 70) {
          quizPassedUnits += 1;
        }
      }
    }
    return {
      totalUnits,
      startedUnits,
      quizPassedUnits,
      percent: totalUnits > 0 ? Math.round((startedUnits / totalUnits) * 100) : 0,
    };
  }, [visibleSubjects, store.units]);

  const streak = useMemo(
    () => calculateDailyStreak(store.dailyActivity),
    [store.dailyActivity]
  );

  const lastUnitRef = store.lastVisitedUnitId
    ? index.unitsById.get(store.lastVisitedUnitId)
    : undefined;

  const activeBranchName = store.selectedBranch
    ? MTAL_BRANCHES.find((b) => b.slug === store.selectedBranch)?.name
    : undefined;

  const greetingName =
    store.profile.mode === "guest" ? "Konuk Öğrenci" : store.profile.firstName;

  const getSubjectCompletion = (subj: FlatSubjectRef) => {
    let done = 0;
    for (const u of subj.units) {
      const p = store.units[u.id];
      if (
        p &&
        (p.understoodCards.length > 0 ||
          p.quizBestScore !== undefined ||
          p.masteredFlashcards.length > 0)
      ) {
        done += 1;
      }
    }
    return {
      done,
      total: subj.units.length,
      pct: subj.units.length > 0 ? Math.round((done / subj.units.length) * 100) : 0,
    };
  };

  return (
    <main id="main-content" className="bz-container bz-panel-enter" style={{ paddingBlock: "28px 56px" }}>
      <VStack gap={5}>
        {/* Header & summary */}
        <HStack hAlign="between" vAlign="end" wrap="wrap" gap={3}>
          <VStack gap={1}>
            <Heading level={1}>Hoş geldin, {greetingName}</Heading>
            <Text color="secondary">
              {MTAL_FIELDS.find((f) => f.slug === activeField)?.name}
              {activeBranchName ? ` · ${activeBranchName}` : " · Tüm Alt Dallar"} ·{" "}
              {store.selectedGrade}. Sınıf
            </Text>
          </VStack>

          <HStack gap={4} vAlign="center" wrap="wrap">
            <VStack gap={0} hAlign="end">
              <Text type="supporting" color="secondary">
                Çalışma Serisi
              </Text>
              <Text weight="bold" hasTabularNumbers>
                {streak} gün
              </Text>
            </VStack>
            <VStack gap={0} hAlign="end">
              <Text type="supporting" color="secondary">
                Bu Sınıf İlerlemesi
              </Text>
              <Text weight="bold" hasTabularNumbers>
                {stats.startedUnits} / {stats.totalUnits} ünite (%{stats.percent})
              </Text>
            </VStack>
          </HStack>
        </HStack>

        <ProgressBar
          label="Seçili sınıf ilerlemesi"
          isLabelHidden
          value={stats.percent}
          max={100}
          variant="accent"
        />

        {/* Quick field / branch / grade switcher */}
        <Card padding={4}>
          <VStack gap={3}>
            <div className="bz-two-col">
              <Selector
                label="Bölüm"
                size="sm"
                value={activeField}
                onChange={(val) => {
                  if (val) onChangeSelection(val as FieldSlug, store.selectedGrade, "");
                }}
                options={SELECTABLE_FIELDS.map((f) => ({
                  value: f.slug,
                  label: f.name,
                }))}
              />

              <Selector
                label="Alt Dal"
                size="sm"
                value={store.selectedBranch || "__all__"}
                onChange={(val) =>
                  onChangeSelection(
                    activeField,
                    store.selectedGrade,
                    !val || val === "__all__" ? "" : val
                  )
                }
                options={[
                  { value: "__all__", label: "Tüm Alt Dallar" },
                  ...branches.map((b) => ({ value: b.slug, label: b.name })),
                ]}
              />
            </div>

            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <SegmentedControl
                label="Sınıf seçimi"
                size="sm"
                value={String(store.selectedGrade)}
                onChange={(val) =>
                  onChangeSelection(
                    activeField,
                    Number(val) as GradeLevel,
                    store.selectedBranch
                  )
                }
              >
                <SegmentedControlItem value="9" label="9. Sınıf" />
                <SegmentedControlItem value="10" label="10. Sınıf" />
                <SegmentedControlItem value="11" label="11. Sınıf" />
                <SegmentedControlItem value="12" label="12. Sınıf" />
              </SegmentedControl>

              <Text type="supporting" color="secondary" hasTabularNumbers>
                {visibleSubjects.length} ders · {stats.totalUnits} ünite listeleniyor
              </Text>
            </HStack>
          </VStack>
        </Card>

        {/* Continue where you left off */}
        {lastUnitRef && (
          <Card padding={3} variant="muted">
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
              <HStack gap={2} vAlign="center">
                <IconBook size={18} />
                <VStack gap={0.5}>
                  <Text type="supporting" color="secondary">
                    Kaldığın yerden devam et · {lastUnitRef.subjectName}
                  </Text>
                  <Text weight="semibold">
                    Ünite {lastUnitRef.unitNumber}: {lastUnitRef.title}
                  </Text>
                </VStack>
              </HStack>
              <Button
                label="Üniteye Dön"
                size="sm"
                variant="primary"
                icon={<IconArrowRight size={15} />}
                onClick={() => onOpenUnit(lastUnitRef.id)}
              />
            </HStack>
          </Card>
        )}

        {/* Subjects & Units Ledger */}
        <VStack gap={2}>
          <Heading level={2}>
            {store.selectedGrade}. Sınıf Dersleri
          </Heading>

          {visibleSubjects.length === 0 ? (
            <Card padding={5}>
              <VStack gap={2}>
                <Heading level={3}>Bu seçimde henüz ders bulunamadı</Heading>
                <Text color="secondary">
                  Alt dal filtresini &quot;Tüm Alt Dallar&quot; olarak değiştirerek bölümdeki tüm
                  dersleri görüntüleyebilirsin.
                </Text>
                <Button
                  label="Tüm Alt Dalları Göster"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    onChangeSelection(activeField, store.selectedGrade, "")
                  }
                />
              </VStack>
            </Card>
          ) : (
            <VStack gap={3}>
              {visibleSubjects.map((subj) => {
                const comp = getSubjectCompletion(subj);
                const isOpen =
                  expandedSubjectKey === subj.key || visibleSubjects.length <= 3;

                return (
                  <Card key={subj.key} padding={0}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSubjectKey((prev) =>
                          prev === subj.key ? null : subj.key
                        )
                      }
                      aria-expanded={isOpen}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "16px",
                        padding: "16px 20px",
                        background: "transparent",
                        border: 0,
                        color: "inherit",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <VStack gap={1}>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <Heading level={3}>{subj.subjectName}</Heading>
                          {subj.fieldSlug === "ortak" && (
                            <Badge label="Ortak Ders" variant="info" />
                          )}
                        </HStack>
                        <Text type="supporting" color="secondary" hasTabularNumbers>
                          {subj.units.length} ünite · ~{subj.totalMinutes} dk ·{" "}
                          {comp.done}/{comp.total} çalışıldı
                        </Text>
                      </VStack>

                      <HStack gap={2} vAlign="center">
                        <Text
                          size="sm"
                          weight="semibold"
                          color="accent"
                          hasTabularNumbers
                        >
                          %{comp.pct}
                        </Text>
                        <Text type="supporting" color="secondary">
                          {isOpen ? "Gizle" : "Üniteler"}
                        </Text>
                      </HStack>
                    </button>

                    {isOpen && (
                      <>
                        <Divider />
                        <VStack gap={0}>
                          {subj.units.map((u) => {
                            const prog = store.units[u.id];
                            const hasQuiz = prog?.quizBestScore !== undefined;
                            const hasStudy =
                              (prog?.understoodCards.length ?? 0) > 0 ||
                              (prog?.masteredFlashcards.length ?? 0) > 0 ||
                              hasQuiz;
                            return (
                              <button
                                key={u.id}
                                type="button"
                                className="bz-ledger-row-btn"
                                onClick={() => onOpenUnit(u.id)}
                                style={{ paddingInline: "20px" }}
                              >
                                <HStack gap={2} vAlign="center">
                                  <Text
                                    type="code"
                                    color="secondary"
                                    hasTabularNumbers
                                    style={{ minWidth: "36px" }}
                                  >
                                    Ü{u.unitNumber}
                                  </Text>
                                  <VStack gap={0.5}>
                                    <Text weight="medium">{u.title}</Text>
                                    <Text
                                      type="supporting"
                                      color="secondary"
                                      hasTabularNumbers
                                    >
                                      ~{u.estimatedMinutes} dk
                                      {hasQuiz
                                        ? ` · En iyi test: %${prog.quizBestScore}`
                                        : ""}
                                    </Text>
                                  </VStack>
                                </HStack>

                                <HStack gap={2} vAlign="center">
                                  {hasStudy && (
                                    <span
                                      title="Çalışıldı"
                                      style={{
                                        color: "var(--color-text-success)",
                                        display: "inline-flex",
                                      }}
                                    >
                                      <IconCheck size={16} />
                                    </span>
                                  )}
                                  <IconArrowRight size={16} />
                                </HStack>
                              </button>
                            );
                          })}
                        </VStack>
                      </>
                    )}
                  </Card>
                );
              })}
            </VStack>
          )}
        </VStack>
      </VStack>
    </main>
  );
}
