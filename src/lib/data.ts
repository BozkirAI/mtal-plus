import {
  MTAL_FIELDS,
  type CurriculumIndex,
  type FieldSlug,
  type FlatSubjectRef,
  type FlatUnitRef,
  type GlossaryEntry,
  type GlossaryPayload,
  type GradeLevel,
  type Manifest,
  type NormalizedSummaryCard,
  type NormalizedUnit,
  type RawSummaryCard,
  type RawUnit,
} from "../types/curriculum";
import { cacheUnitOffline, getCachedUnitOffline } from "./storage";

const MAX_CACHED_UNITS = 16;
let cachedIndex: CurriculumIndex | null = null;
let cachedGlossary: GlossaryEntry[] | null = null;
const unitCache = new Map<string, NormalizedUnit>();

export function toPublicUrl(relPath: string): string {
  const base =
    typeof import.meta !== "undefined" && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : "./";
  const cleaned = relPath.replace(/^\/+/, "").replace(/^public\//, "");
  return `${base.endsWith("/") ? base : `${base}/`}${cleaned}`;
}

export function normalizeTurkish(text: string): string {
  return text.toLocaleLowerCase("tr-TR").trim();
}

export function makeSubjectKey(
  grade: number,
  fieldSlug: string,
  subjectSlug: string
): string {
  return `${grade}/${fieldSlug}/${subjectSlug}`;
}

export function getFieldDisplayName(fieldSlug: string): string {
  return MTAL_FIELDS.find((f) => f.slug === fieldSlug)?.name ?? fieldSlug;
}

export function normalizeCard(
  card: RawSummaryCard,
  index: number
): NormalizedSummaryCard {
  const mistakes: string[] = [];
  if (typeof card.commonMistake === "string" && card.commonMistake.trim()) {
    mistakes.push(card.commonMistake.trim());
  }
  if (Array.isArray(card.commonMistakes)) {
    for (const item of card.commonMistakes) {
      if (typeof item === "string" && item.trim()) {
        mistakes.push(item.trim());
      }
    }
  }

  const bulletPoints = Array.isArray(card.bulletPoints)
    ? card.bulletPoints
        .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
        .map((b) => b.trim())
    : [];

  return {
    index,
    heading: card.heading.trim(),
    coreIdea: card.coreIdea.trim(),
    detailedExplanation: card.detailedExplanation?.trim() || undefined,
    bulletPoints,
    examTip: card.examTip.trim(),
    mistakes,
    realWorldExample: card.realWorldExample?.trim() || undefined,
    codeExample: card.codeExample?.trim() || undefined,
    textDiagram: card.textDiagram?.trim() || undefined,
  };
}

export function normalizeRawUnit(raw: RawUnit): NormalizedUnit {
  return {
    id: raw.id,
    grade: raw.grade,
    field: raw.field,
    fieldName: raw.fieldName ?? getFieldDisplayName(raw.field),
    subject: raw.subject,
    subjectSlug: raw.subjectSlug ?? raw.subject,
    branches: Array.isArray(raw.branches)
      ? raw.branches.filter((b): b is string => typeof b === "string" && b.trim().length > 0)
      : undefined,
    unitNumber: raw.unitNumber,
    title: raw.title,
    estimatedMinutes: raw.estimatedMinutes,
    sourceBook: raw.sourceBook,
    summaryCards: (raw.summaryCards ?? []).map((c, idx) => normalizeCard(c, idx)),
    quickCheck: raw.quickCheck ?? [],
    trueFalse: raw.trueFalse ?? [],
    fillBlanks: raw.fillBlanks ?? [],
    matchingPairs: raw.matchingPairs ?? [],
    flashcards: raw.flashcards ?? [],
    ordering: raw.ordering ?? [],
    caseStudies: raw.caseStudies ?? [],
    activities: raw.activities ?? [],
    glossaryTerms: raw.glossaryTerms ?? [],
  };
}

export function buildCurriculumIndex(manifest: Manifest): CurriculumIndex {
  const subjects: FlatSubjectRef[] = [];
  const subjectsByKey = new Map<string, FlatSubjectRef>();
  const units: FlatUnitRef[] = [];
  const unitsById = new Map<string, FlatUnitRef>();
  const grades: number[] = [];
  const fieldSet = new Set<string>();

  for (const gradeEntry of manifest.grades) {
    grades.push(gradeEntry.grade);
    for (const fieldEntry of gradeEntry.fields) {
      fieldSet.add(fieldEntry.slug);
      for (const subjectEntry of fieldEntry.subjects) {
        const sortedUnits = [...subjectEntry.units].sort(
          (a, b) => a.unitNumber - b.unitNumber
        );
        const subjectKey = makeSubjectKey(
          gradeEntry.grade,
          fieldEntry.slug,
          subjectEntry.slug
        );
        const totalMinutes = sortedUnits.reduce(
          (sum, u) => sum + u.estimatedMinutes,
          0
        );

        const subjectRef: FlatSubjectRef = {
          key: subjectKey,
          grade: gradeEntry.grade,
          gradeLabel: gradeEntry.label,
          fieldSlug: fieldEntry.slug,
          fieldName: fieldEntry.name,
          subjectSlug: subjectEntry.slug,
          subjectName: subjectEntry.name,
          branches: subjectEntry.branches,
          units: sortedUnits,
          totalMinutes,
          searchText: normalizeTurkish(
            `${gradeEntry.grade}. sınıf ${fieldEntry.name} ${subjectEntry.name}`
          ),
        };
        subjects.push(subjectRef);
        subjectsByKey.set(subjectKey, subjectRef);

        sortedUnits.forEach((u, idx) => {
          const prevUnitId = idx > 0 ? sortedUnits[idx - 1].id : null;
          const nextUnitId =
            idx < sortedUnits.length - 1 ? sortedUnits[idx + 1].id : null;

          const unitRef: FlatUnitRef = {
            id: u.id,
            grade: gradeEntry.grade,
            gradeLabel: gradeEntry.label,
            fieldSlug: fieldEntry.slug,
            fieldName: fieldEntry.name,
            subjectSlug: subjectEntry.slug,
            subjectName: subjectEntry.name,
            subjectKey,
            branches: subjectEntry.branches,
            unitNumber: u.unitNumber,
            title: u.title,
            estimatedMinutes: u.estimatedMinutes,
            path: u.path,
            prevUnitId,
            nextUnitId,
            searchText: normalizeTurkish(
              `${gradeEntry.grade}. sınıf ${fieldEntry.name} ${subjectEntry.name} ünite ${u.unitNumber} ${u.title}`
            ),
          };
          units.push(unitRef);
          unitsById.set(u.id, unitRef);
        });
      }
    }
  }

  return {
    manifest,
    subjects,
    subjectsByKey,
    units,
    unitsById,
    grades,
    fields: Array.from(fieldSet),
  };
}

export async function loadManifest(forceReload = false): Promise<CurriculumIndex> {
  if (cachedIndex && !forceReload) return cachedIndex;
  const res = await fetch(toPublicUrl("data/manifest.json"));
  if (!res.ok) {
    throw new Error(`Müfredat manifesti yüklenemedi (${res.status})`);
  }
  const manifest = (await res.json()) as Manifest;
  cachedIndex = buildCurriculumIndex(manifest);
  return cachedIndex;
}

export function getSubjectsFor(
  index: CurriculumIndex,
  fieldSlug?: FieldSlug | "all",
  grade?: GradeLevel | "all",
  includeCommon = true
): FlatSubjectRef[] {
  return index.subjects.filter((s) => {
    if (grade && grade !== "all" && s.grade !== grade) return false;
    if (fieldSlug && fieldSlug !== "all") {
      if (includeCommon && s.fieldSlug === "ortak") return true;
      return s.fieldSlug === fieldSlug;
    }
    return true;
  });
}

/**
 * Returns subjects for the selected field, grade, and optional branch.
 * - Common courses (`ortak` field, e.g. 9th-grade Mesleki Gelişim Atölyesi, 12th-grade Ahilik) are always included.
 * - Field courses with undefined/empty `branches` are field-common and appear for every branch.
 * - Field courses with non-empty `branches` appear only when `branchSlug` is unset or matches.
 */
export function filterSubjectsByFieldBranchGrade(
  index: CurriculumIndex,
  fieldSlug: FieldSlug,
  grade: GradeLevel,
  branchSlug?: string
): FlatSubjectRef[] {
  const cleanBranch = branchSlug?.trim() || undefined;
  return index.subjects.filter((s) => {
    if (s.grade !== grade) return false;
    if (s.fieldSlug === "ortak") return true;
    if (s.fieldSlug !== fieldSlug) return false;
    if (!cleanBranch || !s.branches || s.branches.length === 0) return true;
    return s.branches.includes(cleanBranch);
  });
}

function setLruUnit(unitId: string, unit: NormalizedUnit): void {
  if (unitCache.has(unitId)) {
    unitCache.delete(unitId);
  } else if (unitCache.size >= MAX_CACHED_UNITS) {
    const oldestKey = unitCache.keys().next().value;
    if (oldestKey !== undefined) {
      unitCache.delete(oldestKey);
    }
  }
  unitCache.set(unitId, unit);
}

export async function loadUnitById(unitId: string): Promise<NormalizedUnit> {
  const mem = unitCache.get(unitId);
  if (mem) return mem;

  const index = await loadManifest();
  const meta = index.unitsById.get(unitId);
  if (!meta) {
    throw new Error(`Ünite bulunamadı: ${unitId}`);
  }

  try {
    const res = await fetch(toPublicUrl(meta.path));
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = (await res.json()) as RawUnit;
    void cacheUnitOffline(raw);
    const normalized = normalizeRawUnit(raw);
    setLruUnit(unitId, normalized);
    return normalized;
  } catch (err) {
    const offline = await getCachedUnitOffline(unitId);
    if (offline) {
      const normalized = normalizeRawUnit(offline);
      setLruUnit(unitId, normalized);
      return normalized;
    }
    throw new Error(
      `Ünite çevrimiçi veya çevrimdışı önbellekten yüklenemedi (${unitId}): ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }
}

export async function loadGlossary(forceReload = false): Promise<GlossaryEntry[]> {
  if (cachedGlossary && !forceReload) return cachedGlossary;
  const res = await fetch(toPublicUrl("glossary.json"));
  if (!res.ok) {
    throw new Error(`Terim sözlüğü yüklenemedi (${res.status})`);
  }
  const payload = (await res.json()) as GlossaryPayload;
  cachedGlossary = Array.isArray(payload.entries) ? payload.entries : [];
  return cachedGlossary;
}

export function searchGlossaryEntries(
  entries: GlossaryEntry[],
  query: string,
  filters?: { fieldSlug?: string; grade?: number; letter?: string }
): GlossaryEntry[] {
  const q = normalizeTurkish(query);
  return entries.filter((entry) => {
    if (filters?.fieldSlug && filters.fieldSlug !== "all") {
      if (entry.fieldSlug !== filters.fieldSlug && entry.fieldSlug !== "ortak") {
        return false;
      }
    }
    if (filters?.grade && entry.grade !== filters.grade) return false;
    if (filters?.letter && entry.letter !== filters.letter) return false;
    if (!q) return true;
    return (
      normalizeTurkish(entry.term).includes(q) ||
      normalizeTurkish(entry.definition).includes(q) ||
      normalizeTurkish(entry.subject).includes(q)
    );
  });
}

export function clearDataMemoryCache(): void {
  cachedIndex = null;
  cachedGlossary = null;
  unitCache.clear();
}
