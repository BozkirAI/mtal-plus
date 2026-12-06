import { useMemo, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  CurriculumIndex,
  FieldSlug,
  MockExamRecord,
  ProgressStore,
} from "../types/curriculum";
import { filterSubjectsByFieldBranchGrade, loadUnitById } from "../lib/data";
import {
  evaluateQuickCheck,
  generateMockExam,
  type MockExamQuestion,
} from "../lib/activities";
import { IconRefresh } from "./Icons";

interface MockExamViewProps {
  index: CurriculumIndex;
  store: ProgressStore;
  onRecordMockExam: (record: Omit<MockExamRecord, "id" | "date">) => void;
}

export function MockExamView({
  index,
  store,
  onRecordMockExam,
}: MockExamViewProps) {
  const activeField: FieldSlug =
    store.selectedField === "bilisim" || store.selectedField === "ortak"
      ? "elektrik-elektronik"
      : store.selectedField;

  const subjects = useMemo(
    () =>
      filterSubjectsByFieldBranchGrade(
        index,
        activeField,
        store.selectedGrade,
        store.selectedBranch
      ),
    [index, activeField, store.selectedGrade, store.selectedBranch]
  );

  const [subjectKey, setSubjectKey] = useState<string>(subjects[0]?.key ?? "");
  const [questionCount, setQuestionCount] = useState<string>("15");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<MockExamQuestion[]>([]);
  const [selections, setSelections] = useState<Array<number | null>>([]);
  const [submitted, setSubmitted] = useState(false);

  const activeSubject =
    subjects.find((s) => s.key === subjectKey) ?? subjects[0];

  const startExam = async () => {
    if (!activeSubject) return;
    setLoading(true);
    setError(null);
    setSubmitted(false);
    try {
      const unitRefs = activeSubject.units
        .map((u) => index.unitsById.get(u.id))
        .filter((u): u is NonNullable<typeof u> => Boolean(u));
      const loaded = await Promise.all(unitRefs.map((ref) => loadUnitById(ref.id)));
      const generated = generateMockExam(loaded, Number(questionCount));
      setQuestions(generated);
      setSelections(generated.map(() => null));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Deneme sınavı hazırlanamadı."
      );
    } finally {
      setLoading(false);
    }
  };

  const result = useMemo(
    () => (submitted ? evaluateQuickCheck(questions, selections) : null),
    [submitted, questions, selections]
  );

  const finishExam = () => {
    if (!activeSubject || questions.length === 0) return;
    const ev = evaluateQuickCheck(questions, selections);
    setSubmitted(true);
    const unitNums = Array.from(new Set(questions.map((q) => q.unitNumber))).sort(
      (a, b) => a - b
    );
    onRecordMockExam({
      subjectKey: activeSubject.key,
      score: ev.correctCount,
      total: ev.total,
      unitNumbers: unitNums,
    });
  };

  const letters = ["A", "B", "C", "D"];

  return (
    <main
      id="main-content"
      className="bz-container-narrow bz-panel-enter"
      style={{ paddingBlock: "28px 56px" }}
    >
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Karma Deneme Sınavı</Heading>
          <Text color="secondary">
            Seçtiğin dersin tüm ünitelerinden rastgele çoktan seçmeli deneme sınavı
            oluştur.
          </Text>
        </VStack>

        <Card padding={4}>
          <VStack gap={3}>
            <Selector
              label="Ders seç"
              value={activeSubject?.key ?? null}
              onChange={(val) => {
                if (val) setSubjectKey(val);
              }}
              options={subjects.map((s) => ({
                value: s.key,
                label: `${s.subjectName} (${s.units.length} ünite)`,
              }))}
            />

            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
              <SegmentedControl
                label="Soru sayısı"
                size="sm"
                value={questionCount}
                onChange={setQuestionCount}
              >
                <SegmentedControlItem value="10" label="10 Soru" />
                <SegmentedControlItem value="15" label="15 Soru" />
                <SegmentedControlItem value="20" label="20 Soru" />
                <SegmentedControlItem value="30" label="30 Soru" />
              </SegmentedControl>

              <Button
                label={questions.length > 0 ? "Yeni Deneme Oluştur" : "Denemeyi Başlat"}
                variant="primary"
                isLoading={loading}
                isDisabled={!activeSubject}
                icon={<IconRefresh size={15} />}
                onClick={startExam}
              />
            </HStack>
          </VStack>
        </Card>

        {error && <Banner status="error" title="Hata" description={error} />}

        {result && (
          <Banner
            status={result.scorePercent >= 70 ? "success" : "warning"}
            title={`Deneme Sonucu: %${result.scorePercent} (${result.correctCount}/${result.total} doğru)`}
            description="Sonucun cihazındaki geçmiş deneme listesine kaydedildi."
          />
        )}

        {questions.length > 0 && (
          <VStack gap={3}>
            {questions.map((q, idx) => {
              const chosen = selections[idx];
              const res = result?.items[idx];
              return (
                <Card key={`${q.unitId}-${q.questionIndex}-${idx}`} padding={4}>
                  <VStack gap={2}>
                    <Text type="supporting" color="secondary">
                      Ünite {q.unitNumber}: {q.unitTitle}
                    </Text>
                    <Text weight="semibold" as="p" style={{ margin: 0 }}>
                      {idx + 1}. {q.question}
                    </Text>
                    <VStack gap={1.5}>
                      {q.options.map((opt, oIdx) => (
                        <button
                          key={oIdx}
                          type="button"
                          className="bz-option-btn"
                          disabled={submitted}
                          data-state={
                            submitted
                              ? oIdx === q.correctIndex
                                ? "correct"
                                : chosen === oIdx
                                  ? "wrong"
                                  : undefined
                              : chosen === oIdx
                                ? "selected"
                                : undefined
                          }
                          onClick={() =>
                            setSelections((prev) =>
                              prev.map((s, i) => (i === idx ? oIdx : s))
                            )
                          }
                        >
                          <span className="bz-option-key">{letters[oIdx]}</span>
                          <span>{opt}</span>
                        </button>
                      ))}
                    </VStack>
                    {res && (
                      <Text type="supporting" color="secondary" as="p" style={{ margin: 0 }}>
                        <strong>Açıklama:</strong> {q.explanation}
                      </Text>
                    )}
                  </VStack>
                </Card>
              );
            })}

            {!submitted && (
              <HStack hAlign="end">
                <Button
                  label="Denemeyi Bitir"
                  variant="primary"
                  size="lg"
                  onClick={finishExam}
                />
              </HStack>
            )}
          </VStack>
        )}

        {store.mockExams.length > 0 && (
          <VStack gap={2}>
            <Heading level={2}>Geçmiş Denemelerin</Heading>
            <Card padding={0}>
              <VStack gap={0} className="bz-ledger" style={{ borderTop: 0 }}>
                {store.mockExams.slice(0, 10).map((rec) => {
                  const subj = index.subjectsByKey.get(rec.subjectKey);
                  const pct =
                    rec.total > 0 ? Math.round((rec.score / rec.total) * 100) : 0;
                  return (
                    <div
                      key={rec.id}
                      className="bz-ledger-row"
                      style={{ paddingInline: "18px" }}
                    >
                      <VStack gap={0.5}>
                        <Text weight="medium">
                          {subj?.subjectName ?? rec.subjectKey}
                        </Text>
                        <Text type="supporting" color="secondary">
                          {new Date(rec.date).toLocaleDateString("tr-TR")}
                          {subj ? ` · ${subj.grade}. Sınıf` : ""}
                        </Text>
                      </VStack>
                      <Text weight="semibold" color="accent" hasTabularNumbers>
                        {rec.score}/{rec.total} (%{pct})
                      </Text>
                    </div>
                  );
                })}
              </VStack>
            </Card>
          </VStack>
        )}
      </VStack>
    </main>
  );
}
