// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  normalizeRawUnit,
  normalizeTurkish,
  searchGlossaryEntries,
} from "../src/lib/data";
import {
  checkOrdering,
  createMatchingSession,
  createOrderingSession,
  evaluateCaseStudies,
  evaluateFillBlanks,
  evaluateMatchingResult,
  evaluateQuickCheck,
  evaluateTrueFalse,
  generateMockExam,
  isFillBlankCorrect,
  normalizeTurkishAnswer,
} from "../src/lib/activities";
import {
  LEITNER_INTERVALS_DAYS,
  computeNextFlashcardReview,
  getDueFlashcardIndices,
  getLeitnerSummary,
  getWrongQuestionIndices,
} from "../src/lib/spacedRepetition";
import {
  filterGlossaryEntries,
  getAvailableGlossaryLetters,
  getTurkishLetter,
  groupGlossaryByLetter,
} from "../src/lib/glossary";
import {
  readStoreSync,
  recordActivityScore,
  recordFlashcardReview,
  recordQuizResult,
} from "../src/lib/storage";
import type { GlossaryEntry } from "../src/types/curriculum";
import { createSampleUnit, resetAllTestStorage } from "./setup";

describe("Activity Engines, Spaced Repetition & Turkish-Aware Glossary Search", () => {
  beforeEach(async () => {
    await resetAllTestStorage();
  });

  it("normalizes RawUnit including sourceBook, detailedExplanation, and all 7 activity types", () => {
    const raw = createSampleUnit({
      sourceBook: {
        title: "Temel Elektrik-Elektronik Atölyesi 9",
        editionYear: "2024",
        publisher: "MEB",
      },
    });
    raw.summaryCards[0].detailedExplanation =
      "Ohm kanunu tüm doğrusal devre analizinin temel taşıdır.";
    const norm = normalizeRawUnit(raw);

    expect(norm.sourceBook?.title).toBe("Temel Elektrik-Elektronik Atölyesi 9");
    expect(norm.summaryCards).toHaveLength(1);
    expect(norm.summaryCards[0].detailedExplanation).toContain("doğrusal devre");
    expect(norm.summaryCards[0].mistakes).toEqual([
      "kΩ değerini Ω'a çevirmeden hesaplama yapmak.",
      "Ampermetreyi devreye paralel bağlamak.",
    ]);
    expect(norm.summaryCards[0].bulletPoints).toHaveLength(3);
    expect(norm.summaryCards[0].textDiagram).toContain("R = 4 Ω");
    expect(norm.trueFalse).toHaveLength(2);
    expect(norm.flashcards).toHaveLength(2);
    expect(norm.matchingPairs).toHaveLength(3);
    expect(norm.fillBlanks).toHaveLength(2);
    expect(norm.quickCheck).toHaveLength(2);
    expect(norm.ordering).toHaveLength(1);
    expect(norm.caseStudies).toHaveLength(1);
  });

  it("runs Leitner spaced repetition engine for flashcards and wrong-question review", () => {
    const unitId = "9-elektrik-elektronik-temel-elektrik-u1";
    const t0 = 1_700_000_000_000;

    // Pure spacedRepetition computation across all 5 boxes
    let state = computeNextFlashcardReview(undefined, true, t0);
    expect(state.box).toBe(1);
    expect(state.nextReviewAt - t0).toBe(LEITNER_INTERVALS_DAYS[0] * 86_400_000);

    for (let expectedBox = 2; expectedBox <= 5; expectedBox += 1) {
      state = computeNextFlashcardReview(state, true, t0);
      expect(state.box).toBe(expectedBox);
      expect(state.nextReviewAt - t0).toBe(
        LEITNER_INTERVALS_DAYS[expectedBox - 1] * 86_400_000
      );
    }
    // Capped at box 5
    expect(computeNextFlashcardReview(state, true, t0).box).toBe(5);
    // Miss resets to box 1
    expect(computeNextFlashcardReview(state, false, t0).box).toBe(1);

    // Integrated with storage.ts
    recordFlashcardReview(unitId, 0, true); // box 1
    recordFlashcardReview(unitId, 0, true); // box 2 -> mastered
    recordFlashcardReview(unitId, 1, false); // box 1 -> not mastered

    const progress = readStoreSync().units[unitId];
    expect(progress.masteredFlashcards).toEqual([0]);

    const now = Date.now();
    // Card 2 unseen -> due now; cards 0 & 1 scheduled in the future
    expect(getDueFlashcardIndices(3, progress, now)).toEqual([2]);
    // 3 days later -> card 0 (2d), card 1 (1d), and unseen card 2 are all due
    expect(getDueFlashcardIndices(3, progress, now + 3 * 86_400_000)).toEqual([0, 1, 2]);

    const summary = getLeitnerSummary(3, progress, now);
    expect(summary.total).toBe(3);
    expect(summary.unseenCount).toBe(1);
    expect(summary.masteredCount).toBe(1);
    expect(summary.boxes[1]).toBe(1);
    expect(summary.boxes[2]).toBe(1);

    recordQuizResult(unitId, 50, [1]);
    expect(getWrongQuestionIndices(readStoreSync().units[unitId])).toEqual([1]);
  });

  it("evaluates all 7 activity engines and generates multi-unit mock exams", () => {
    const unit = normalizeRawUnit(createSampleUnit());
    const unitId = unit.id;
    const deterministicRng = () => 0.42;

    // 1. True/False (D/Y)
    const tfRes = evaluateTrueFalse(unit.trueFalse, [false, false]);
    expect(tfRes.correctCount).toBe(1);
    expect(tfRes.scorePercent).toBe(50);
    expect(tfRes.wrongIndices).toEqual([1]);
    recordActivityScore(unitId, "trueFalse", 100);
    recordActivityScore(unitId, "trueFalse", tfRes.scorePercent);

    // 2. Fill-in-the-blank (Turkish-aware tr-TR normalization)
    expect(normalizeTurkishAnswer("  İSG.  ")).toBe("isg");
    expect(isFillBlankCorrect(unit.fillBlanks[0], "  AMPER! ")).toBe(true);
    expect(isFillBlankCorrect(unit.fillBlanks[1], "Voltaj")).toBe(true);
    expect(isFillBlankCorrect(unit.fillBlanks[0], "Watt")).toBe(false);
    const fbRes = evaluateFillBlanks(unit.fillBlanks, ["AMPER", "voltaj"]);
    expect(fbRes.scorePercent).toBe(100);
    expect(fbRes.wrongIndices).toEqual([]);
    recordActivityScore(unitId, "fillBlank", fbRes.scorePercent);

    // 3. Matching
    const matchSession = createMatchingSession(unit.matchingPairs, deterministicRng);
    expect(matchSession.leftItems).toHaveLength(3);
    expect(matchSession.rightItems).toHaveLength(3);
    const matchEval = evaluateMatchingResult(3, 3, 1);
    expect(matchEval.completed).toBe(true);
    expect(matchEval.accuracyPercent).toBe(75);
    recordActivityScore(unitId, "matching", matchEval.accuracyPercent);

    // 4. Ordering
    const shuffledOrder = createOrderingSession(unit.ordering[0], () => 0.99);
    // Guarantee non-trivial shuffle when items.length > 1
    expect(shuffledOrder).not.toEqual(unit.ordering[0].items);
    const orderWrong = checkOrdering(unit.ordering[0], shuffledOrder);
    expect(orderWrong.isCorrect).toBe(false);
    const orderRight = checkOrdering(unit.ordering[0], unit.ordering[0].items);
    expect(orderRight.isCorrect).toBe(true);
    expect(orderRight.correctPositions).toBe(4);
    recordActivityScore(unitId, "ordering", 100);

    // 5. Case Studies
    const csRes = evaluateCaseStudies(unit.caseStudies, [1]);
    expect(csRes.scorePercent).toBe(100);
    expect(csRes.items[0].isCorrect).toBe(true);
    recordActivityScore(unitId, "caseStudy", csRes.scorePercent);

    // 6. Multiple Choice (quickCheck)
    const qcRes = evaluateQuickCheck(unit.quickCheck, [1, 0]);
    expect(qcRes.correctCount).toBe(1);
    expect(qcRes.scorePercent).toBe(50);
    expect(qcRes.wrongIndices).toEqual([1]);
    recordQuizResult(unitId, 100, []);
    recordQuizResult(unitId, qcRes.scorePercent, qcRes.wrongIndices);

    // 7. Multi-unit Mock Exam generation
    const unit2 = normalizeRawUnit(
      createSampleUnit({
        id: "9-elektrik-elektronik-temel-elektrik-u2",
        unitNumber: 2,
        title: "Seri ve Paralel Devreler",
      })
    );
    const exam = generateMockExam([unit, unit2], 3, deterministicRng);
    expect(exam).toHaveLength(3);
    expect(exam.every((q) => q.options.length === 4 && Boolean(q.unitId))).toBe(true);

    const progress = readStoreSync().units[unitId];
    expect(progress.trueFalseBestScore).toBe(100);
    expect(progress.fillBlankBestScore).toBe(100);
    expect(progress.matchingCompleted).toBe(true);
    expect(progress.matchingBestAccuracy).toBe(75);
    expect(progress.orderingCompleted).toBe(true);
    expect(progress.caseStudyBestScore).toBe(100);
    expect(progress.quizBestScore).toBe(100);
    expect(progress.quizLastScore).toBe(50);
    expect(progress.quizWrongIndices).toEqual([1]);
  });

  it("performs Turkish-aware glossary search, filtering, and alphabetical grouping (İ/i vs I/ı)", () => {
    expect(normalizeTurkish("İSG")).toBe("isg");
    expect(normalizeTurkish("ISIK")).toBe("ısık");
    expect(normalizeTurkish("Işık Şiddeti")).toBe("ışık şiddeti");
    expect(normalizeTurkish("İletkenlik")).toBe("iletkenlik");
    expect(normalizeTurkish("ÇÖĞÜŞ")).toBe("çöğüş");

    expect(getTurkishLetter("iletken")).toBe("İ");
    expect(getTurkishLetter("ışık")).toBe("I");
    expect(getTurkishLetter("100 Kasa")).toBe("#");

    const entries: GlossaryEntry[] = [
      {
        term: "İSG (İş Sağlığı ve Güvenliği)",
        definition: "Çalışanların iş kazalarından korunmasını amaçlayan disiplin.",
        note: "6331 sayılı kanun",
        letter: "İ",
        grade: 9,
        field: "Ortak Dersler",
        fieldSlug: "ortak",
        subject: "Mesleki Gelişim Atölyesi",
        subjectSlug: "mesleki-gelisim-atolyesi",
        unitId: "9-ortak-mga-u1",
        unitNumber: 1,
        unitTitle: "İş Sağlığı ve Güvenliği",
      },
      {
        term: "Işık Akısı",
        definition: "Bir ışık kaynağının birim zamanda yaydığı toplam ışık miktarı (Lümen).",
        letter: "I",
        grade: 9,
        field: "Elektrik-Elektronik Teknolojisi",
        fieldSlug: "elektrik-elektronik",
        subject: "Temel Elektrik",
        subjectSlug: "temel-elektrik",
        unitId: "9-ee-u1",
        unitNumber: 1,
        unitTitle: "Aydınlatma",
      },
      {
        term: "İntravenöz (IV)",
        definition: "Damar içi ilaç veya sıvı uygulama yolu.",
        letter: "İ",
        grade: 10,
        field: "Sağlık Hizmetleri",
        fieldSlug: "saglik-hizmetleri",
        subject: "Meslek Esasları",
        subjectSlug: "meslek-esaslari",
        unitId: "10-saglik-u1",
        unitNumber: 1,
        unitTitle: "İlaç Uygulamaları",
      },
      {
        term: "Mizan",
        definition: "Büyük defter hesaplarının borç-alacak eşitliğini kontrol eden cetvel.",
        letter: "M",
        grade: 10,
        field: "Muhasebe ve Finansman",
        fieldSlug: "muhasebe-finansman",
        subject: "Genel Muhasebe",
        subjectSlug: "genel-muhasebe",
        unitId: "10-muhasebe-u2",
        unitNumber: 2,
        unitTitle: "Defterler ve Mizan",
      },
    ];

    // Turkish dotted İ <-> i
    expect(searchGlossaryEntries(entries, "isg").map((e) => e.term)).toEqual([
      "İSG (İş Sağlığı ve Güvenliği)",
    ]);
    expect(filterGlossaryEntries(entries, { query: "İNTRAVENÖZ" }).map((e) => e.term)).toEqual([
      "İntravenöz (IV)",
    ]);

    // Turkish dotless I <-> ı (must NOT confuse I with İ)
    expect(filterGlossaryEntries(entries, { query: "IŞIK" }).map((e) => e.term)).toEqual([
      "Işık Akısı",
    ]);
    expect(filterGlossaryEntries(entries, { query: "ISG" })).toHaveLength(0);

    // Search matches note field too in glossary.ts
    expect(filterGlossaryEntries(entries, { query: "6331" })).toHaveLength(1);

    // Field filter with includeCommon
    const eeWithCommon = filterGlossaryEntries(entries, {
      fieldSlug: "elektrik-elektronik",
      includeCommon: true,
    });
    expect(eeWithCommon.map((e) => e.fieldSlug).sort()).toEqual([
      "elektrik-elektronik",
      "ortak",
    ]);

    const eeOnly = filterGlossaryEntries(entries, {
      fieldSlug: "elektrik-elektronik",
      includeCommon: false,
    });
    expect(eeOnly.map((e) => e.fieldSlug)).toEqual(["elektrik-elektronik"]);

    // Alphabetical Turkish grouping & letters (I precedes İ in tr-TR)
    const letters = getAvailableGlossaryLetters(entries);
    expect(letters).toEqual(["I", "İ", "M"]);

    const grouped = groupGlossaryByLetter(entries);
    expect(grouped.map((g) => g.letter)).toEqual(["I", "İ", "M"]);
    expect(grouped[1].entries).toHaveLength(2);
  });
});
