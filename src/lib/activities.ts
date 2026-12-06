import type {
  CaseStudyActivity,
  FillBlankQuestion,
  MatchingPair,
  NormalizedUnit,
  OrderingActivity,
  QuickCheckQuestion,
  TrueFalseQuestion,
} from "../types/curriculum";

export function shuffleItems<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeTurkishAnswer(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;:!?]+$/g, "")
    .trim();
}

export interface QuizEvaluationItem {
  index: number;
  selectedIndex: number | null;
  correctIndex: 0 | 1 | 2 | 3;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizEvaluationResult {
  scorePercent: number;
  correctCount: number;
  total: number;
  wrongIndices: number[];
  items: QuizEvaluationItem[];
}

export function evaluateQuickCheck(
  questions: readonly QuickCheckQuestion[],
  selections: ReadonlyArray<number | null | undefined>
): QuizEvaluationResult {
  const total = questions.length;
  if (total === 0) {
    return { scorePercent: 0, correctCount: 0, total: 0, wrongIndices: [], items: [] };
  }

  let correctCount = 0;
  const wrongIndices: number[] = [];
  const items: QuizEvaluationItem[] = questions.map((q, index) => {
    const rawSel = selections[index];
    const selectedIndex =
      typeof rawSel === "number" && rawSel >= 0 && rawSel <= 3 ? rawSel : null;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) {
      correctCount += 1;
    } else {
      wrongIndices.push(index);
    }
    return {
      index,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  return {
    scorePercent: Math.round((correctCount / total) * 100),
    correctCount,
    total,
    wrongIndices,
    items,
  };
}

export interface TrueFalseEvaluationItem {
  index: number;
  userAnswer: boolean | null;
  expected: boolean;
  isCorrect: boolean;
  explanation: string;
}

export interface TrueFalseEvaluationResult {
  scorePercent: number;
  correctCount: number;
  total: number;
  wrongIndices: number[];
  items: TrueFalseEvaluationItem[];
}

export function evaluateTrueFalse(
  questions: readonly TrueFalseQuestion[],
  answers: ReadonlyArray<boolean | null | undefined>
): TrueFalseEvaluationResult {
  const total = questions.length;
  if (total === 0) {
    return { scorePercent: 0, correctCount: 0, total: 0, wrongIndices: [], items: [] };
  }

  let correctCount = 0;
  const wrongIndices: number[] = [];
  const items: TrueFalseEvaluationItem[] = questions.map((q, index) => {
    const raw = answers[index];
    const userAnswer = typeof raw === "boolean" ? raw : null;
    const isCorrect = userAnswer === q.isTrue;
    if (isCorrect) {
      correctCount += 1;
    } else {
      wrongIndices.push(index);
    }
    return {
      index,
      userAnswer,
      expected: q.isTrue,
      isCorrect,
      explanation: q.explanation,
    };
  });

  return {
    scorePercent: Math.round((correctCount / total) * 100),
    correctCount,
    total,
    wrongIndices,
    items,
  };
}

export function isFillBlankCorrect(
  question: FillBlankQuestion,
  userAnswer: string
): boolean {
  const normUser = normalizeTurkishAnswer(userAnswer);
  if (!normUser) return false;
  const accepted = [question.answer, ...(question.acceptableAnswers ?? [])]
    .map(normalizeTurkishAnswer)
    .filter(Boolean);
  return accepted.includes(normUser);
}

export interface FillBlankEvaluationItem {
  index: number;
  userAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface FillBlankEvaluationResult {
  scorePercent: number;
  correctCount: number;
  total: number;
  wrongIndices: number[];
  items: FillBlankEvaluationItem[];
}

export function evaluateFillBlanks(
  questions: readonly FillBlankQuestion[],
  answers: ReadonlyArray<string | undefined>
): FillBlankEvaluationResult {
  const total = questions.length;
  if (total === 0) {
    return { scorePercent: 0, correctCount: 0, total: 0, wrongIndices: [], items: [] };
  }

  let correctCount = 0;
  const wrongIndices: number[] = [];
  const items: FillBlankEvaluationItem[] = questions.map((q, index) => {
    const userAnswer = answers[index] ?? "";
    const isCorrect = isFillBlankCorrect(q, userAnswer);
    if (isCorrect) {
      correctCount += 1;
    } else {
      wrongIndices.push(index);
    }
    return {
      index,
      userAnswer,
      expectedAnswer: q.answer,
      isCorrect,
      explanation: q.explanation,
    };
  });

  return {
    scorePercent: Math.round((correctCount / total) * 100),
    correctCount,
    total,
    wrongIndices,
    items,
  };
}

export interface MatchingColumnItem {
  pairIndex: number;
  text: string;
}

export interface MatchingSession {
  leftItems: MatchingColumnItem[];
  rightItems: MatchingColumnItem[];
}

export function createMatchingSession(
  pairs: readonly MatchingPair[],
  rng: () => number = Math.random
): MatchingSession {
  const leftItems = shuffleItems(
    pairs.map((p, pairIndex) => ({ pairIndex, text: p.left })),
    rng
  );
  const rightItems = shuffleItems(
    pairs.map((p, pairIndex) => ({ pairIndex, text: p.right })),
    rng
  );
  return { leftItems, rightItems };
}

export function evaluateMatchingResult(
  totalPairs: number,
  matchedCount: number,
  wrongAttempts: number
): { completed: boolean; accuracyPercent: number } {
  if (totalPairs <= 0) {
    return { completed: false, accuracyPercent: 0 };
  }
  const completed = matchedCount >= totalPairs;
  const totalAttempts = matchedCount + Math.max(0, wrongAttempts);
  const accuracyPercent =
    totalAttempts === 0 ? 0 : Math.round((matchedCount / totalAttempts) * 100);
  return { completed, accuracyPercent };
}

export function createOrderingSession(
  activity: OrderingActivity,
  rng: () => number = Math.random
): string[] {
  const shuffled = shuffleItems(activity.items, rng);
  if (
    shuffled.length > 1 &&
    shuffled.every((item, idx) => item === activity.items[idx])
  ) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

export function checkOrdering(
  activity: OrderingActivity,
  userOrder: readonly string[]
): { isCorrect: boolean; correctPositions: number; total: number } {
  const total = activity.items.length;
  if (total === 0) {
    return { isCorrect: false, correctPositions: 0, total: 0 };
  }
  let correctPositions = 0;
  for (let i = 0; i < total; i += 1) {
    if (userOrder[i] === activity.items[i]) {
      correctPositions += 1;
    }
  }
  return {
    isCorrect: correctPositions === total && userOrder.length === total,
    correctPositions,
    total,
  };
}

export function evaluateCaseStudies(
  activities: readonly CaseStudyActivity[],
  selections: ReadonlyArray<number | null | undefined>
): QuizEvaluationResult {
  const total = activities.length;
  if (total === 0) {
    return { scorePercent: 0, correctCount: 0, total: 0, wrongIndices: [], items: [] };
  }

  let correctCount = 0;
  const wrongIndices: number[] = [];
  const items: QuizEvaluationItem[] = activities.map((cs, index) => {
    const rawSel = selections[index];
    const selectedIndex =
      typeof rawSel === "number" && rawSel >= 0 && rawSel <= 3 ? rawSel : null;
    const isCorrect = selectedIndex === cs.correctIndex;
    if (isCorrect) {
      correctCount += 1;
    } else {
      wrongIndices.push(index);
    }
    return {
      index,
      selectedIndex,
      correctIndex: cs.correctIndex,
      isCorrect,
      explanation: cs.explanation,
    };
  });

  return {
    scorePercent: Math.round((correctCount / total) * 100),
    correctCount,
    total,
    wrongIndices,
    items,
  };
}

export interface MockExamQuestion extends QuickCheckQuestion {
  unitId: string;
  unitNumber: number;
  unitTitle: string;
  subject: string;
  questionIndex: number;
}

export function generateMockExam(
  units: readonly NormalizedUnit[],
  maxQuestions = 20,
  rng: () => number = Math.random
): MockExamQuestion[] {
  const pool: MockExamQuestion[] = [];
  for (const unit of units) {
    unit.quickCheck.forEach((q, questionIndex) => {
      pool.push({
        ...q,
        unitId: unit.id,
        unitNumber: unit.unitNumber,
        unitTitle: unit.title,
        subject: unit.subject,
        questionIndex,
      });
    });
  }
  const shuffled = shuffleItems(pool, rng);
  return maxQuestions > 0 ? shuffled.slice(0, maxQuestions) : shuffled;
}
