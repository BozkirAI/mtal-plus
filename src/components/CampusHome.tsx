import { useMemo, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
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
import { filterSubjectsByFieldBranchGrade, normalizeTurkish } from "../lib/data";
import { getBranchesForField } from "../lib/landingData";
import { calculateDailyStreak } from "../lib/storage";
import { IconArrowRight, IconBook, IconCheck, IconChevronRight, IconSearch } from "./Icons";

interface CampusHomeProps {
  index: CurriculumIndex;
  store: ProgressStore;
  focusedSubjectSlug?: string | null;
  onOpenUnit: (unitId: string) => void;
  onChangeSelection: (field: FieldSlug, grade: GradeLevel, branch?: string) => void;
}

const SELECTABLE_FIELDS = MTAL_FIELDS.filter(
  (f) => f.slug !== "bilisim" && f.slug !== "ortak"
);

export function CampusHome({
  index,
  store,
  focusedSubjectSlug,
  onOpenUnit,
  onChangeSelection,
}: CampusHomeProps) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [hasManualToggle, setHasManualToggle] = useState(false);
  const [expandAll, setExpandAll] = useState(false);
  const [unitFilter, setUnitFilter] = useState("");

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

  const filteredSubjects = useMemo(() => {
    const q = normalizeTurkish(unitFilter);
    if (!q) return visibleSubjects;
    return visibleSubjects
      .map((subj) => {
        const subjectMatches = normalizeTurkish(subj.subjectName).includes(q);
        const matchingUnits = subjectMatches
          ? subj.units
          : subj.units.filter(
              (u) =>
                normalizeTurkish(u.title).includes(q) ||
                `ünite ${u.unitNumber}`.includes(q) ||
                `u${u.unitNumber}` === q
            );
        if (matchingUnits.length === 0) return null;
        return { ...subj, units: matchingUnits };
      })
      .filter((s): s is FlatSubjectRef => s !== null);
  }, [visibleSubjects, unitFilter]);

  const toggleCourse = (key: string) => {
    setHasManualToggle(true);
    setExpandAll(false);
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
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

        {/* Quick field / branch / grade switcher — clean flat hairline band */}
        <div className="bz-flat-band">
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
        </div>

        {/* Continue where you left off */}
        {lastUnitRef && (
          <div className="bz-flat-callout">
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
              <HStack gap={2} vAlign="center">
                <IconBook size={17} />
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
          </div>
        )}

        {/* Subjects & Units Ledger — easy unit browsing, search & quick-jump */}
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <Heading level={2}>
              {store.selectedGrade}. Sınıf Dersleri ve Üniteleri
            </Heading>

            <HStack gap={2} vAlign="center" wrap="wrap">
              <div style={{ width: "min(280px, 100%)" }}>
                <TextInput
                  label="Ders veya ünite ara"
                  isLabelHidden
                  size="sm"
                  value={unitFilter}
                  onChange={setUnitFilter}
                  placeholder="Ders veya ünite adı filtrele..."
                  startIcon={<IconSearch size={15} />}
                  hasClear
                />
              </div>

              {visibleSubjects.length > 1 && (
                <Button
                  label={expandAll ? "Üniteleri Daralt" : "Tüm Üniteleri Aç"}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const next = !expandAll;
                    setExpandAll(next);
                    setHasManualToggle(true);
                    setExpandedKeys(
                      next ? new Set(visibleSubjects.map((s) => s.key)) : new Set()
                    );
                  }}
                />
              )}
            </HStack>
          </HStack>

          {filteredSubjects.length === 0 ? (
            <Card padding={5} elevation="none">
              <VStack gap={2}>
                <Heading level={3}>
                  {unitFilter.trim()
                    ? `"${unitFilter.trim()}" için eşleşen ünite bulunamadı`
                    : "Bu seçimde henüz ders bulunamadı"}
                </Heading>
                <Text color="secondary">
                  {unitFilter.trim()
                    ? "Arama filtresini temizleyerek bu sınıftaki tüm ders ve üniteleri görebilirsin."
                    : 'Alt dal filtresini "Tüm Alt Dallar" olarak değiştirerek bölümdeki tüm dersleri görüntüleyebilirsin.'}
                </Text>
                <Button
                  label={
                    unitFilter.trim()
                      ? "Filtreyi Temizle"
                      : "Tüm Alt Dalları Göster"
                  }
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (unitFilter.trim()) {
                      setUnitFilter("");
                    } else {
                      onChangeSelection(activeField, store.selectedGrade, "");
                    }
                  }}
                />
              </VStack>
            </Card>
          ) : (
            <div className="bz-ledger">
              {filteredSubjects.map((subj, subjIdx) => {
                const comp = getSubjectCompletion(subj);
                const hasQuery = unitFilter.trim().length > 0;
                const isOpen =
                  hasQuery ||
                  expandAll ||
                  filteredSubjects.length <= 2 ||
                  (!hasManualToggle &&
                    (focusedSubjectSlug
                      ? subj.subjectSlug === focusedSubjectSlug
                      : subjIdx === 0)) ||
                  expandedKeys.has(subj.key);

                return (
                  <div
                    key={subj.key}
                    style={{ borderBottom: "1px solid var(--color-border)" }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCourse(subj.key)}
                      aria-expanded={isOpen}
                      className="bz-ledger-row-btn"
                      style={{
                        borderBottom: 0,
                        padding: "16px 8px",
                      }}
                    >
                      <VStack gap={0.5}>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <Heading level={3}>{subj.subjectName}</Heading>
                          {subj.fieldSlug === "ortak" && (
                            <Badge label="Ortak Ders" variant="neutral" />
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
                          hasTabularNumbers
                        >
                          %{comp.pct}
                        </Text>
                        <Text type="supporting" color="secondary">
                          {isOpen ? "Gizle" : "Üniteler"}
                        </Text>
                        <span className="bz-chevron" data-open={String(isOpen)}>
                          <IconChevronRight size={16} />
                        </span>
                      </HStack>
                    </button>

                    {/* Direct 1-click unit quick-jump chips even when course is collapsed */}
                    {!isOpen && (
                      <div
                        className="bz-theme-pills"
                        style={{ padding: "0 8px 14px" }}
                      >
                        {subj.units.map((u) => {
                          const prog = store.units[u.id];
                          const studied =
                            (prog?.understoodCards.length ?? 0) > 0 ||
                            (prog?.masteredFlashcards.length ?? 0) > 0 ||
                            prog?.quizBestScore !== undefined;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              className="bz-theme-pill"
                              onClick={() => onOpenUnit(u.id)}
                              title={`Ünite ${u.unitNumber}: ${u.title}`}
                              style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                            >
                              <span style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                                Ü{u.unitNumber}
                              </span>
                              <span
                                style={{
                                  maxWidth: "20ch",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {u.title}
                              </span>
                              {studied && <IconCheck size={12} />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {isOpen && (
                      <VStack
                        gap={0}
                        className="bz-expand-enter"
                        style={{
                          paddingBottom: "8px",
                          paddingLeft: "12px",
                          borderTop: "1px solid var(--color-border)",
                          background: "var(--color-background-muted)",
                        }}
                      >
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
                              style={{ padding: "11px 12px" }}
                            >
                              <HStack gap={2} vAlign="center">
                                <Text
                                  type="code"
                                  color="secondary"
                                  hasTabularNumbers
                                  style={{ minWidth: "34px" }}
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
                                      color: "var(--color-text-primary)",
                                      display: "inline-flex",
                                    }}
                                  >
                                    <IconCheck size={16} />
                                  </span>
                                )}
                                <IconArrowRight size={15} />
                              </HStack>
                            </button>
                          );
                        })}
                      </VStack>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </VStack>
      </VStack>
    </main>
  );
}
