import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { NormalizedUnit, UnitProgress } from "../types/curriculum";
import {
  checkOrdering,
  createMatchingSession,
  createOrderingSession,
  evaluateCaseStudies,
  evaluateFillBlanks,
  evaluateMatchingResult,
  evaluateQuickCheck,
  evaluateTrueFalse,
} from "../lib/activities";
import {
  getDueFlashcardIndices,
  getFlashcardBox,
  getLeitnerSummary,
} from "../lib/spacedRepetition";
import { IconCheck, IconRefresh } from "./Icons";

interface ActivityProps {
  unit: NormalizedUnit;
  progress?: UnitProgress;
  onRecordFlashcard: (cardIndex: number, knewIt: boolean) => void;
  onRecordActivity: (
    kind: "matching" | "trueFalse" | "fillBlank" | "ordering" | "caseStudy",
    score: number
  ) => void;
  onRecordQuiz: (scorePercent: number, wrongIndices: number[]) => void;
}

/* 1. Flashcards + 5-box Leitner Spaced Repetition */
export function FlashcardsPanel({
  unit,
  progress,
  onRecordFlashcard,
}: Pick<ActivityProps, "unit" | "progress" | "onRecordFlashcard">) {
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [dueOnly, setDueOnly] = useState(false);
  const [slideNonce, setSlideNonce] = useState(0);

  const cards = unit.flashcards;
  const leitner = useMemo(
    () => getLeitnerSummary(cards.length, progress),
    [cards.length, progress]
  );
  const dueIndices = useMemo(
    () => getDueFlashcardIndices(cards.length, progress),
    [cards.length, progress]
  );

  const activeIndices = useMemo(
    () => (dueOnly ? dueIndices : cards.map((_, idx) => idx)),
    [dueOnly, dueIndices, cards]
  );

  const safePos = activeIndices.length > 0 ? cursor % activeIndices.length : 0;
  const cardIndex = activeIndices[safePos] ?? 0;

  const advance = useCallback(
    (knewIt: boolean) => {
      if (activeIndices.length === 0) return;
      onRecordFlashcard(cardIndex, knewIt);
      setFlipped(false);
      setShowHint(false);
      setSlideNonce((n) => n + 1);
      setCursor((prev) => (prev + 1) % Math.max(1, activeIndices.length));
    },
    [activeIndices.length, cardIndex, onRecordFlashcard]
  );

  const goPrev = useCallback(() => {
    if (activeIndices.length === 0) return;
    setFlipped(false);
    setShowHint(false);
    setSlideNonce((n) => n + 1);
    setCursor((prev) => (prev - 1 + activeIndices.length) % activeIndices.length);
  }, [activeIndices.length]);

  const goNext = useCallback(() => {
    if (activeIndices.length === 0) return;
    setFlipped(false);
    setShowHint(false);
    setSlideNonce((n) => n + 1);
    setCursor((prev) => (prev + 1) % activeIndices.length);
  }, [activeIndices.length]);

  // Keyboard shortcuts (Space = flip, Left/Right = navigate, 1 = Repeat, 2 = Know)
  useEffect(() => {
    if (activeIndices.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "1") {
        e.preventDefault();
        advance(false);
      } else if (e.key === "2") {
        e.preventDefault();
        advance(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndices.length, advance, goNext, goPrev]);

  if (cards.length === 0) {
    return (
      <Card padding={4}>
        <Text color="secondary">Bu ünitede bilgi kartı bulunmuyor.</Text>
      </Card>
    );
  }

  if (activeIndices.length === 0) {
    return (
      <Card padding={5}>
        <VStack gap={3}>
          <Heading level={3}>Tekrar zamanı gelen tüm kartlar bitti</Heading>
          <Text color="secondary">
            Leitner sistemine göre şu an tekrar bekleyen kart kalmadı. İstersen tüm kartları
            yeniden gözden geçirebilirsin.
          </Text>
          <Button
            label="Tüm Kartları Göster"
            variant="secondary"
            onClick={() => {
              setDueOnly(false);
              setCursor(0);
              setFlipped(false);
            }}
          />
        </VStack>
      </Card>
    );
  }

  const card = cards[cardIndex];
  const box = getFlashcardBox(progress, cardIndex);

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            Kart {safePos + 1} / {activeIndices.length} · Kutu {box || "Yeni"} / 5
          </Text>
          <Text type="supporting" color="secondary" hasTabularNumbers>
            · Hakim: {leitner.masteredCount}/{leitner.total}
          </Text>
        </HStack>

        <Button
          label={
            dueOnly
              ? `Tüm Kartlar (${cards.length})`
              : `Sadece Tekrar Bekleyenler (${dueIndices.length})`
          }
          size="sm"
          variant="ghost"
          onClick={() => {
            setDueOnly((v) => !v);
            setCursor(0);
            setFlipped(false);
          }}
        />
      </HStack>

      <div key={slideNonce} className="bz-card-slide">
        <button
          type="button"
          className="bz-flashcard-stage"
          onClick={() => setFlipped((f) => !f)}
          aria-pressed={flipped}
          aria-label={flipped ? "Soruyu göster" : "Cevabı çevir ve göster"}
        >
          <div className="bz-flashcard-inner" data-flipped={String(flipped)}>
            <div className="bz-flashcard-face bz-flashcard-front">
              <HStack gap={1.5} vAlign="center">
                <Badge label="Soru" variant="neutral" />
                {card.tag && <Badge label={card.tag} variant="neutral" />}
              </HStack>

              <Text
                size="lg"
                weight="semibold"
                style={{ maxWidth: "56ch", lineHeight: 1.55 }}
              >
                {card.front}
              </Text>

              <Text type="supporting" color="secondary">
                Cevabı görmek için karta tıkla veya Boşluk tuşuna bas
              </Text>
            </div>

            <div className="bz-flashcard-face bz-flashcard-back">
              <HStack gap={1.5} vAlign="center">
                <Badge label="Cevap" variant="success" />
                {card.tag && <Badge label={card.tag} variant="neutral" />}
              </HStack>

              <Text
                size="lg"
                weight="normal"
                style={{ maxWidth: "56ch", lineHeight: 1.55 }}
              >
                {card.back}
              </Text>

              <Text type="supporting" color="secondary">
                Soruya dönmek için karta tıkla veya Boşluk tuşuna bas
              </Text>
            </div>
          </div>
        </button>
      </div>

      {card.hint && !flipped && (
        <HStack hAlign="center">
          {showHint ? (
            <Text type="supporting" color="secondary">
              İpucu: {card.hint}
            </Text>
          ) : (
            <Button
              label="İpucu Göster"
              size="sm"
              variant="ghost"
              onClick={() => setShowHint(true)}
            />
          )}
        </HStack>
      )}

      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <Button
          label="Önceki"
          size="sm"
          variant="secondary"
          onClick={goPrev}
        />

        <HStack gap={2} wrap="wrap">
          <Button
            label="Tekrar Et (Kutu 1)"
            variant="secondary"
            onClick={() => advance(false)}
          />
          <Button
            label="Biliyorum (Sonraki Kutu)"
            variant="primary"
            icon={<IconCheck size={16} />}
            onClick={() => advance(true)}
          />
        </HStack>
      </HStack>

      <HStack hAlign="center" gap={2} wrap="wrap">
        <Text type="supporting" color="secondary">
          <span className="bz-kbd">Boşluk</span> Çevir ·{" "}
          <span className="bz-kbd">←</span>/<span className="bz-kbd">→</span> Geç ·{" "}
          <span className="bz-kbd">1</span> Tekrar ·{" "}
          <span className="bz-kbd">2</span> Biliyorum
        </Text>
      </HStack>
    </VStack>
  );
}

/* 2. True / False (D/Y) */
export function TrueFalsePanel({
  unit,
  progress,
  onRecordActivity,
}: Pick<ActivityProps, "unit" | "progress" | "onRecordActivity">) {
  const [answers, setAnswers] = useState<Array<boolean | null>>(() =>
    unit.trueFalse.map(() => null)
  );
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => (submitted ? evaluateTrueFalse(unit.trueFalse, answers) : null),
    [submitted, unit.trueFalse, answers]
  );

  if (unit.trueFalse.length === 0) {
    return <Text color="secondary">Bu ünitede D/Y sorusu bulunmuyor.</Text>;
  }

  const handleSubmit = () => {
    const ev = evaluateTrueFalse(unit.trueFalse, answers);
    setSubmitted(true);
    onRecordActivity("trueFalse", ev.scorePercent);
  };

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {unit.trueFalse.length} ifade
          {progress?.trueFalseBestScore !== undefined
            ? ` · En iyi skor: %${progress.trueFalseBestScore}`
            : ""}
        </Text>
        {submitted && (
          <Button
            label="Yeniden Çöz"
            size="sm"
            variant="ghost"
            icon={<IconRefresh size={15} />}
            onClick={() => {
              setAnswers(unit.trueFalse.map(() => null));
              setSubmitted(false);
            }}
          />
        )}
      </HStack>

      {result && (
        <Banner
          status={result.scorePercent >= 70 ? "success" : "warning"}
          title={`Sonuç: %${result.scorePercent} (${result.correctCount}/${result.total} doğru)`}
          description="Yanlış veya boş ifadelerin açıklamalarını aşağıda inceleyebilirsin."
        />
      )}

      <VStack gap={3}>
        {unit.trueFalse.map((q, idx) => {
          const val = answers[idx];
          const itemRes = result?.items[idx];
          return (
            <Card key={idx} padding={4}>
              <VStack gap={2}>
                <Text weight="medium" as="p" style={{ margin: 0 }}>
                  {idx + 1}. {q.statement}
                </Text>

                <HStack gap={2}>
                  <button
                    type="button"
                    className="bz-option-btn"
                    style={{ width: "auto", minWidth: "120px" }}
                    disabled={submitted}
                    data-state={
                      submitted
                        ? q.isTrue
                          ? "correct"
                          : val === true
                            ? "wrong"
                            : undefined
                        : val === true
                          ? "selected"
                          : undefined
                    }
                    onClick={() =>
                      setAnswers((prev) =>
                        prev.map((a, i) => (i === idx ? true : a))
                      )
                    }
                  >
                    <span className="bz-option-key">D</span>
                    <span>Doğru</span>
                  </button>
                  <button
                    type="button"
                    className="bz-option-btn"
                    style={{ width: "auto", minWidth: "120px" }}
                    disabled={submitted}
                    data-state={
                      submitted
                        ? !q.isTrue
                          ? "correct"
                          : val === false
                            ? "wrong"
                            : undefined
                        : val === false
                          ? "selected"
                          : undefined
                    }
                    onClick={() =>
                      setAnswers((prev) =>
                        prev.map((a, i) => (i === idx ? false : a))
                      )
                    }
                  >
                    <span className="bz-option-key">Y</span>
                    <span>Yanlış</span>
                  </button>
                </HStack>

                {itemRes && (
                  <Text
                    type="supporting"
                    color="secondary"
                    as="p"
                    style={{ margin: 0 }}
                  >
                    <strong>
                      {itemRes.isCorrect ? "Doğru." : `Doğru cevap: ${q.isTrue ? "Doğru" : "Yanlış"}.`}
                    </strong>{" "}
                    {q.explanation}
                  </Text>
                )}
              </VStack>
            </Card>
          );
        })}
      </VStack>

      {!submitted && (
        <HStack hAlign="end">
          <Button
            label="Cevapları Kontrol Et"
            variant="primary"
            onClick={handleSubmit}
          />
        </HStack>
      )}
    </VStack>
  );
}

/* 3. Fill in the Blanks (Turkish tr-TR insensitive) */
export function FillBlanksPanel({
  unit,
  progress,
  onRecordActivity,
}: Pick<ActivityProps, "unit" | "progress" | "onRecordActivity">) {
  const [inputs, setInputs] = useState<string[]>(() =>
    unit.fillBlanks.map(() => "")
  );
  const [hintsOpen, setHintsOpen] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => (submitted ? evaluateFillBlanks(unit.fillBlanks, inputs) : null),
    [submitted, unit.fillBlanks, inputs]
  );

  if (unit.fillBlanks.length === 0) {
    return <Text color="secondary">Bu ünitede boşluk doldurma etkinliği bulunmuyor.</Text>;
  }

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const ev = evaluateFillBlanks(unit.fillBlanks, inputs);
    setSubmitted(true);
    onRecordActivity("fillBlank", ev.scorePercent);
  };

  return (
    <form onSubmit={handleCheck}>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {unit.fillBlanks.length} boşluk doldurma (büyük/küçük harf duyarlı değildir)
            {progress?.fillBlankBestScore !== undefined
              ? ` · En iyi: %${progress.fillBlankBestScore}`
              : ""}
          </Text>
          {submitted && (
            <Button
              label="Sıfırla"
              size="sm"
              variant="ghost"
              icon={<IconRefresh size={15} />}
              onClick={() => {
                setInputs(unit.fillBlanks.map(() => ""));
                setSubmitted(false);
              }}
            />
          )}
        </HStack>

        {result && (
          <Banner
            status={result.scorePercent >= 70 ? "success" : "warning"}
            title={`Boşluk Doldurma Sonucu: %${result.scorePercent} (${result.correctCount}/${result.total})`}
          />
        )}

        <VStack gap={3}>
          {unit.fillBlanks.map((q, idx) => {
            const res = result?.items[idx];
            return (
              <Card key={idx} padding={4}>
                <VStack gap={2}>
                  <Text weight="medium" as="p" style={{ margin: 0 }}>
                    {idx + 1}. {q.prompt}
                  </Text>

                  <HStack gap={2} vAlign="end" wrap="wrap">
                    <div style={{ flex: "1 1 240px" }}>
                      <TextInput
                        label={`Soru ${idx + 1} cevabı`}
                        isLabelHidden
                        value={inputs[idx] ?? ""}
                        isReadOnly={submitted}
                        placeholder="Boşluğa gelecek terimi yaz..."
                        onChange={(v) =>
                          setInputs((prev) =>
                            prev.map((item, i) => (i === idx ? v : item))
                          )
                        }
                        status={
                          res
                            ? {
                                type: res.isCorrect ? "success" : "error",
                                message: res.isCorrect
                                  ? "Doğru cevap"
                                  : `Beklenen cevap: ${res.expectedAnswer}`,
                              }
                            : undefined
                        }
                      />
                    </div>
                    {q.hint && !submitted && (
                      <Button
                        label={hintsOpen[idx] ? "İpucunu Gizle" : "İpucu"}
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setHintsOpen((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                      />
                    )}
                  </HStack>

                  {q.hint && hintsOpen[idx] && !submitted && (
                    <Text type="supporting" color="secondary">
                      İpucu: {q.hint}
                    </Text>
                  )}

                  {res && q.explanation && (
                    <Text type="supporting" color="secondary" as="p" style={{ margin: 0 }}>
                      {q.explanation}
                    </Text>
                  )}
                </VStack>
              </Card>
            );
          })}
        </VStack>

        {!submitted && (
          <HStack hAlign="end">
            <Button type="submit" label="Cevapları Kontrol Et" variant="primary" />
          </HStack>
        )}
      </VStack>
    </form>
  );
}

/* 4. Matching Pairs */
export function MatchingPanel({
  unit,
  progress,
  onRecordActivity,
}: Pick<ActivityProps, "unit" | "progress" | "onRecordActivity">) {
  const [seed, setSeed] = useState(0);
  const session = useMemo(
    () => createMatchingSession(unit.matchingPairs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unit.id, seed]
  );
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [lastWrongRight, setLastWrongRight] = useState<number | null>(null);

  if (unit.matchingPairs.length === 0) {
    return <Text color="secondary">Bu ünitede eşleştirme etkinliği bulunmuyor.</Text>;
  }

  const evalRes = evaluateMatchingResult(
    unit.matchingPairs.length,
    matched.length,
    wrongAttempts
  );

  const handleRightClick = (rightPairIndex: number) => {
    if (selectedLeft === null || matched.includes(rightPairIndex)) return;
    if (selectedLeft === rightPairIndex) {
      const nextMatched = [...matched, rightPairIndex];
      setMatched(nextMatched);
      setSelectedLeft(null);
      setLastWrongRight(null);
      if (nextMatched.length >= unit.matchingPairs.length) {
        const fin = evaluateMatchingResult(
          unit.matchingPairs.length,
          nextMatched.length,
          wrongAttempts
        );
        onRecordActivity("matching", fin.accuracyPercent);
      }
    } else {
      setWrongAttempts((w) => w + 1);
      setLastWrongRight(rightPairIndex);
    }
  };

  const reset = () => {
    setSeed((s) => s + 1);
    setSelectedLeft(null);
    setMatched([]);
    setWrongAttempts(0);
    setLastWrongRight(null);
  };

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          Eşleşen: {matched.length}/{unit.matchingPairs.length} · Hatalı deneme:{" "}
          {wrongAttempts}
          {progress?.matchingBestAccuracy !== undefined
            ? ` · En iyi doğruluk: %${progress.matchingBestAccuracy}`
            : ""}
        </Text>
        <Button
          label="Karıştır ve Sıfırla"
          size="sm"
          variant="ghost"
          icon={<IconRefresh size={15} />}
          onClick={reset}
        />
      </HStack>

      {evalRes.completed && (
        <Banner
          status="success"
          title={`Tüm eşleştirmeler tamamlandı (Doğruluk: %${evalRes.accuracyPercent})`}
        />
      )}

      <Text type="supporting" color="secondary">
        Önce soldan bir kavram seç, sonra sağdaki doğru karşılığına tıkla.
      </Text>

      <div className="bz-two-col">
        <VStack gap={2}>
          <Text type="label" weight="semibold">
            Kavramlar
          </Text>
          {session.leftItems.map((item) => {
            const isDone = matched.includes(item.pairIndex);
            const isSel = selectedLeft === item.pairIndex;
            return (
              <button
                key={item.pairIndex}
                type="button"
                className="bz-option-btn"
                disabled={isDone}
                data-state={isDone ? "correct" : isSel ? "selected" : undefined}
                onClick={() => {
                  setSelectedLeft(item.pairIndex);
                  setLastWrongRight(null);
                }}
              >
                <span>{item.text}</span>
              </button>
            );
          })}
        </VStack>

        <VStack gap={2}>
          <Text type="label" weight="semibold">
            Karşılıklar
          </Text>
          {session.rightItems.map((item) => {
            const isDone = matched.includes(item.pairIndex);
            const isWrong = lastWrongRight === item.pairIndex;
            return (
              <button
                key={item.pairIndex}
                type="button"
                className="bz-option-btn"
                disabled={isDone || selectedLeft === null}
                data-state={isDone ? "correct" : isWrong ? "wrong" : undefined}
                onClick={() => handleRightClick(item.pairIndex)}
              >
                <span>{item.text}</span>
              </button>
            );
          })}
        </VStack>
      </div>
    </VStack>
  );
}

/* 5. Step Ordering Activity */
export function OrderingPanel({
  unit,
  onRecordActivity,
}: Pick<ActivityProps, "unit" | "onRecordActivity">) {
  const [orders, setOrders] = useState<string[][]>(() =>
    unit.ordering.map((act) => createOrderingSession(act))
  );
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  if (unit.ordering.length === 0) {
    return <Text color="secondary">Bu ünitede sıralama etkinliği bulunmuyor.</Text>;
  }

  const move = (actIdx: number, from: number, delta: number) => {
    const to = from + delta;
    setOrders((prev) =>
      prev.map((arr, i) => {
        if (i !== actIdx || to < 0 || to >= arr.length) return arr;
        const next = [...arr];
        [next[from], next[to]] = [next[to], next[from]];
        return next;
      })
    );
    setChecked((prev) => ({ ...prev, [actIdx]: false }));
  };

  return (
    <VStack gap={4}>
      {unit.ordering.map((act, actIdx) => {
        const current = orders[actIdx] ?? act.items;
        const isChecked = Boolean(checked[actIdx]);
        const res = isChecked ? checkOrdering(act, current) : null;

        return (
          <Card key={actIdx} padding={4}>
            <VStack gap={3}>
              <Heading level={3}>
                {actIdx + 1}. {act.prompt}
              </Heading>

              <VStack gap={1.5}>
                {current.map((step, stepIdx) => {
                  const isCorrectSpot = isChecked && act.items[stepIdx] === step;
                  return (
                    <div
                      key={`${stepIdx}-${step}`}
                      className="bz-option-btn"
                      data-state={
                        isChecked ? (isCorrectSpot ? "correct" : "wrong") : undefined
                      }
                      style={{
                        cursor: "default",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <HStack gap={2} vAlign="center">
                        <span className="bz-option-key">{stepIdx + 1}</span>
                        <span>{step}</span>
                      </HStack>
                      <HStack gap={1}>
                        <Button
                          label="Yukarı"
                          size="sm"
                          variant="ghost"
                          isDisabled={stepIdx === 0}
                          onClick={() => move(actIdx, stepIdx, -1)}
                        />
                        <Button
                          label="Aşağı"
                          size="sm"
                          variant="ghost"
                          isDisabled={stepIdx === current.length - 1}
                          onClick={() => move(actIdx, stepIdx, 1)}
                        />
                      </HStack>
                    </div>
                  );
                })}
              </VStack>

              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                <Button
                  label="Sıralamayı Kontrol Et"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    const ev = checkOrdering(act, current);
                    setChecked((prev) => ({ ...prev, [actIdx]: true }));
                    if (ev.isCorrect) {
                      onRecordActivity("ordering", 100);
                    }
                  }}
                />
                {res && (
                  <Text weight="semibold" color={res.isCorrect ? "accent" : "primary"}>
                    {res.isCorrect
                      ? "Tamamı doğru sırada!"
                      : `${res.correctPositions}/${res.total} adım doğru yerde.`}
                  </Text>
                )}
              </HStack>

              {res && act.explanation && (
                <Text type="supporting" color="secondary" as="p" style={{ margin: 0 }}>
                  {act.explanation}
                </Text>
              )}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}

/* 6. Case Studies */
export function CaseStudiesPanel({
  unit,
  progress,
  onRecordActivity,
}: Pick<ActivityProps, "unit" | "progress" | "onRecordActivity">) {
  const [selections, setSelections] = useState<Array<number | null>>(() =>
    unit.caseStudies.map(() => null)
  );
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => (submitted ? evaluateCaseStudies(unit.caseStudies, selections) : null),
    [submitted, unit.caseStudies, selections]
  );

  if (unit.caseStudies.length === 0) {
    return <Text color="secondary">Bu ünitede vaka çalışması bulunmuyor.</Text>;
  }

  const letters = ["A", "B", "C", "D"];

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {unit.caseStudies.length} uygulamalı vaka senaryosu
          {progress?.caseStudyBestScore !== undefined
            ? ` · En iyi: %${progress.caseStudyBestScore}`
            : ""}
        </Text>
        {submitted && (
          <Button
            label="Yeniden Çöz"
            size="sm"
            variant="ghost"
            icon={<IconRefresh size={15} />}
            onClick={() => {
              setSelections(unit.caseStudies.map(() => null));
              setSubmitted(false);
            }}
          />
        )}
      </HStack>

      {result && (
        <Banner
          status={result.scorePercent >= 70 ? "success" : "warning"}
          title={`Vaka Değerlendirmesi: %${result.scorePercent} (${result.correctCount}/${result.total})`}
        />
      )}

      {unit.caseStudies.map((cs, idx) => {
        const chosen = selections[idx];
        const res = result?.items[idx];
        return (
          <Card key={idx} padding={4}>
            <VStack gap={3}>
              <Heading level={3}>{cs.title}</Heading>
              <Text as="p" style={{ margin: 0, lineHeight: 1.65 }}>
                {cs.scenario}
              </Text>
              <Divider />
              <Text weight="semibold" as="p" style={{ margin: 0 }}>
                {cs.question}
              </Text>
              <VStack gap={1.5}>
                {cs.options.map((opt, optIdx) => (
                  <button
                    key={optIdx}
                    type="button"
                    className="bz-option-btn"
                    disabled={submitted}
                    data-state={
                      submitted
                        ? optIdx === cs.correctIndex
                          ? "correct"
                          : chosen === optIdx
                            ? "wrong"
                            : undefined
                        : chosen === optIdx
                          ? "selected"
                          : undefined
                    }
                    onClick={() =>
                      setSelections((prev) =>
                        prev.map((s, i) => (i === idx ? optIdx : s))
                      )
                    }
                  >
                    <span className="bz-option-key">{letters[optIdx]}</span>
                    <span>{opt}</span>
                  </button>
                ))}
              </VStack>
              {res && (
                <Text type="supporting" color="secondary" as="p" style={{ margin: 0 }}>
                  <strong>Çözüm:</strong> {cs.explanation}
                </Text>
              )}
            </VStack>
          </Card>
        );
      })}

      {!submitted && (
        <HStack hAlign="end">
          <Button
            label="Vaka Cevaplarını Değerlendir"
            variant="primary"
            onClick={() => {
              const ev = evaluateCaseStudies(unit.caseStudies, selections);
              setSubmitted(true);
              onRecordActivity("caseStudy", ev.scorePercent);
            }}
          />
        </HStack>
      )}
    </VStack>
  );
}

/* 7. Multiple Choice QuickCheck Quiz */
export function QuizPanel({
  unit,
  progress,
  onRecordQuiz,
}: Pick<ActivityProps, "unit" | "progress" | "onRecordQuiz">) {
  const [selections, setSelections] = useState<Array<number | null>>(() =>
    unit.quickCheck.map(() => null)
  );
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => (submitted ? evaluateQuickCheck(unit.quickCheck, selections) : null),
    [submitted, unit.quickCheck, selections]
  );

  if (unit.quickCheck.length === 0) {
    return <Text color="secondary">Bu ünitede test sorusu bulunmuyor.</Text>;
  }

  const letters = ["A", "B", "C", "D"];

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {unit.quickCheck.length} çoktan seçmeli soru
          {progress?.quizBestScore !== undefined
            ? ` · En iyi skor: %${progress.quizBestScore}`
            : ""}
        </Text>
        {submitted && (
          <Button
            label="Testi Tekrar Çöz"
            size="sm"
            variant="ghost"
            icon={<IconRefresh size={15} />}
            onClick={() => {
              setSelections(unit.quickCheck.map(() => null));
              setSubmitted(false);
            }}
          />
        )}
      </HStack>

      {result && (
        <Banner
          status={result.scorePercent >= 70 ? "success" : "warning"}
          title={`Test Sonucu: %${result.scorePercent} (${result.correctCount}/${result.total} doğru)`}
          description={
            result.wrongIndices.length > 0
              ? `${result.wrongIndices.length} yanlış/boş soru Tekrar Kutusu'na eklendi.`
              : "Tüm soruları doğru yanıtladın."
          }
        />
      )}

      <VStack gap={3}>
        {unit.quickCheck.map((q, idx) => {
          const chosen = selections[idx];
          const res = result?.items[idx];
          return (
            <Card key={idx} padding={4}>
              <VStack gap={2}>
                <Text weight="semibold" as="p" style={{ margin: 0 }}>
                  {idx + 1}. {q.question}
                </Text>
                <VStack gap={1.5}>
                  {q.options.map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      className="bz-option-btn"
                      disabled={submitted}
                      data-state={
                        submitted
                          ? optIdx === q.correctIndex
                            ? "correct"
                            : chosen === optIdx
                              ? "wrong"
                              : undefined
                          : chosen === optIdx
                            ? "selected"
                            : undefined
                      }
                      onClick={() =>
                        setSelections((prev) =>
                          prev.map((s, i) => (i === idx ? optIdx : s))
                        )
                      }
                    >
                      <span className="bz-option-key">{letters[optIdx]}</span>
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
      </VStack>

      {!submitted && (
        <HStack hAlign="end">
          <Button
            label="Testi Bitir ve Değerlendir"
            variant="primary"
            onClick={() => {
              const ev = evaluateQuickCheck(unit.quickCheck, selections);
              setSubmitted(true);
              onRecordQuiz(ev.scorePercent, ev.wrongIndices);
            }}
          />
        </HStack>
      )}
    </VStack>
  );
}
