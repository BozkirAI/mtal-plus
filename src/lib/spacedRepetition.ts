import type { FlashcardReviewState, UnitProgress } from "../types/curriculum";

export const LEITNER_INTERVALS_DAYS = [1, 2, 5, 10, 21] as const;
const MS_PER_DAY = 86_400_000;

export function getNextLeitnerBox(currentBox: number, knewIt: boolean): number {
  if (!knewIt) return 1;
  const safeBox = Number.isFinite(currentBox) ? Math.max(0, Math.floor(currentBox)) : 0;
  return Math.min(5, safeBox + 1);
}

export function getNextReviewTimestamp(box: number, now = Date.now()): number {
  const clamped = Math.min(5, Math.max(1, Math.floor(box)));
  const days = LEITNER_INTERVALS_DAYS[clamped - 1] ?? 1;
  return now + days * MS_PER_DAY;
}

export function computeNextFlashcardReview(
  prev: FlashcardReviewState | undefined,
  knewIt: boolean,
  now = Date.now()
): FlashcardReviewState {
  const box = getNextLeitnerBox(prev?.box ?? 0, knewIt);
  return {
    box,
    lastReviewedAt: now,
    nextReviewAt: getNextReviewTimestamp(box, now),
  };
}

export function getFlashcardBox(
  unitProgress: UnitProgress | undefined,
  cardIndex: number
): number {
  const review = unitProgress?.flashcardReviews?.[cardIndex];
  if (review && typeof review.box === "number") {
    return Math.min(5, Math.max(1, review.box));
  }
  if (unitProgress?.masteredFlashcards?.includes(cardIndex)) {
    return 2;
  }
  return 0;
}

export function getDueFlashcardIndices(
  totalCards: number,
  unitProgress?: UnitProgress,
  now = Date.now()
): number[] {
  const due: number[] = [];
  for (let i = 0; i < totalCards; i += 1) {
    const review = unitProgress?.flashcardReviews?.[i];
    if (!review) {
      if (!unitProgress?.masteredFlashcards?.includes(i)) {
        due.push(i);
      }
      continue;
    }
    if (review.nextReviewAt <= now) {
      due.push(i);
    }
  }
  return due;
}

export interface LeitnerSummary {
  total: number;
  unseenCount: number;
  dueCount: number;
  masteredCount: number;
  boxes: Record<1 | 2 | 3 | 4 | 5, number>;
}

export function getLeitnerSummary(
  totalCards: number,
  unitProgress?: UnitProgress,
  now = Date.now()
): LeitnerSummary {
  const boxes: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let unseenCount = 0;
  let masteredCount = 0;

  for (let i = 0; i < totalCards; i += 1) {
    const box = getFlashcardBox(unitProgress, i);
    if (box === 0) {
      unseenCount += 1;
    } else {
      const clamped = Math.min(5, Math.max(1, box)) as 1 | 2 | 3 | 4 | 5;
      boxes[clamped] += 1;
      if (clamped >= 2) masteredCount += 1;
    }
  }

  return {
    total: totalCards,
    unseenCount,
    dueCount: getDueFlashcardIndices(totalCards, unitProgress, now).length,
    masteredCount,
    boxes,
  };
}

export function getWrongQuestionIndices(unitProgress?: UnitProgress): number[] {
  return Array.isArray(unitProgress?.quizWrongIndices)
    ? [...unitProgress.quizWrongIndices]
    : [];
}
