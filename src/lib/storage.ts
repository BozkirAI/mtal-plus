import type {
  AnimationMode,
  AppSettings,
  ExamScheduleItem,
  FieldSlug,
  GradeLevel,
  MockExamRecord,
  PortableBackupBundle,
  ProgressStore,
  RawUnit,
  ReadingScale,
  SprintRecord,
  StudyPlaylist,
  UnitProgress,
  UserProfile,
} from "../types/curriculum";
import { exportPdfsAsEntries, importPdfEntries } from "./pdfDb";
import {
  applyAnimationMode,
  applyThemePreset,
  getInitialAnimationMode,
  getInitialThemePreset,
} from "./theme";

export const STORAGE_KEY = "mtal-kampus-progress-v1";
const DB_NAME = "mtal-kampus-db-v1";
const DB_VERSION = 1;
const STORE_KV = "kv";
const STORE_UNITS = "unitCache";

const VALID_FIELDS: readonly FieldSlug[] = [
  "saglik-hizmetleri",
  "elektrik-elektronik",
  "muhasebe-finansman",
  "bilisim",
  "ortak",
];

const VALID_GRADES: readonly GradeLevel[] = [9, 10, 11, 12];

export function isValidFieldSlug(value: unknown): value is FieldSlug {
  return typeof value === "string" && VALID_FIELDS.includes(value as FieldSlug);
}

export function isValidGradeLevel(value: unknown): value is GradeLevel {
  return typeof value === "number" && VALID_GRADES.includes(value as GradeLevel);
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function daysUntilDate(dateIso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return 0;
  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function defaultSettings(): AppSettings {
  const animationMode = getInitialAnimationMode();
  return {
    animationMode,
    animationsEnabled: animationMode === "animated",
    visualEffectsEnabled: animationMode === "animated",
    themePreset: getInitialThemePreset(),
  };
}

function createGuestUserProfile(
  fieldSlug: FieldSlug = "elektrik-elektronik",
  grade: GradeLevel = 9
): UserProfile {
  const now = Date.now();
  return {
    mode: "guest",
    firstName: "Konuk Öğrenci",
    fieldSlug,
    grade,
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyStore(): ProgressStore {
  return {
    version: 1,
    profile: createGuestUserProfile(),
    settings: defaultSettings(),
    units: {},
    customUnits: [],
    selectedField: "elektrik-elektronik",
    selectedGrade: 9,
    readingScale: "md",
    mockExams: [],
    examSchedule: [],
    playlists: [],
    sprintBestScore: 0,
    sprintHistory: [],
    dailyActivity: {},
    pomodoro: { completedSessions: 0, totalFocusMinutes: 0 },
  };
}

function createEmptyUnitProgress(): UnitProgress {
  return {
    understoodCards: [],
    masteredFlashcards: [],
    flashcardReviews: {},
    bookmarkedCards: [],
    cardNotes: {},
    matchingCompleted: false,
    updatedAt: Date.now(),
  };
}

export function sanitizeStore(
  parsed: Partial<ProgressStore> | null | undefined
): ProgressStore {
  if (!parsed || typeof parsed !== "object" || !parsed.units || typeof parsed.units !== "object") {
    return createEmptyStore();
  }

  const baseSettings = defaultSettings();
  const parsedSettings = parsed.settings;
  const animationMode: AnimationMode =
    parsedSettings?.animationMode === "none" ||
    parsedSettings?.animationsEnabled === false
      ? "none"
      : parsedSettings?.animationMode === "animated"
        ? "animated"
        : baseSettings.animationMode;

  const selectedField: FieldSlug = isValidFieldSlug(parsed.selectedField)
    ? parsed.selectedField
    : isValidFieldSlug(parsed.profile?.fieldSlug)
      ? parsed.profile.fieldSlug
      : "elektrik-elektronik";

  const selectedGrade: GradeLevel = isValidGradeLevel(parsed.selectedGrade)
    ? parsed.selectedGrade
    : isValidGradeLevel(parsed.profile?.grade)
      ? parsed.profile.grade
      : 9;

  const rawBranch =
    typeof parsed.selectedBranch === "string" && parsed.selectedBranch.trim()
      ? parsed.selectedBranch.trim()
      : typeof parsed.profile?.branch === "string" && parsed.profile.branch.trim()
        ? parsed.profile.branch.trim()
        : undefined;

  const rawProfile = parsed.profile;
  const isNamed =
    rawProfile &&
    rawProfile.mode === "named" &&
    typeof rawProfile.firstName === "string" &&
    rawProfile.firstName.trim().length > 0;

  const profile: UserProfile = isNamed
    ? {
        mode: "named",
        firstName: rawProfile.firstName.trim(),
        lastName:
          typeof rawProfile.lastName === "string" && rawProfile.lastName.trim()
            ? rawProfile.lastName.trim()
            : undefined,
        fieldSlug: isValidFieldSlug(rawProfile.fieldSlug)
          ? rawProfile.fieldSlug
          : selectedField,
        grade: isValidGradeLevel(rawProfile.grade) ? rawProfile.grade : selectedGrade,
        school:
          typeof rawProfile.school === "string" && rawProfile.school.trim()
            ? rawProfile.school.trim()
            : undefined,
        branch:
          typeof rawProfile.branch === "string" && rawProfile.branch.trim()
            ? rawProfile.branch.trim()
            : rawBranch,
        createdAt: Number(rawProfile.createdAt) || Date.now(),
        updatedAt: Number(rawProfile.updatedAt) || Date.now(),
      }
    : {
        mode: "guest",
        firstName:
          rawProfile &&
          typeof rawProfile.firstName === "string" &&
          rawProfile.firstName.trim()
            ? rawProfile.firstName.trim()
            : "Konuk Öğrenci",
        fieldSlug:
          rawProfile && isValidFieldSlug(rawProfile.fieldSlug)
            ? rawProfile.fieldSlug
            : selectedField,
        grade:
          rawProfile && isValidGradeLevel(rawProfile.grade)
            ? rawProfile.grade
            : selectedGrade,
        branch:
          rawProfile && typeof rawProfile.branch === "string" && rawProfile.branch.trim()
            ? rawProfile.branch.trim()
            : rawBranch,
        createdAt: Number(rawProfile?.createdAt) || Date.now(),
        updatedAt: Number(rawProfile?.updatedAt) || Date.now(),
      };

  const safeUnits: Record<string, UnitProgress> = {};
  for (const [key, val] of Object.entries(parsed.units)) {
    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      !val ||
      typeof val !== "object"
    ) {
      continue;
    }
    safeUnits[key] = val;
  }

  const safeDaily: Record<string, number> = {};
  if (parsed.dailyActivity && typeof parsed.dailyActivity === "object") {
    for (const [k, v] of Object.entries(parsed.dailyActivity)) {
      if (k !== "__proto__" && typeof v === "number" && Number.isFinite(v)) {
        safeDaily[k] = v;
      }
    }
  }

  return {
    version: 1,
    profile,
    settings: {
      animationMode,
      animationsEnabled: animationMode === "animated",
      visualEffectsEnabled:
        typeof parsedSettings?.visualEffectsEnabled === "boolean"
          ? parsedSettings.visualEffectsEnabled
          : animationMode === "animated",
      themePreset: parsedSettings?.themePreset ?? baseSettings.themePreset,
    },
    units: safeUnits,
    customUnits: Array.isArray(parsed.customUnits) ? parsed.customUnits : [],
    lastVisitedUnitId:
      typeof parsed.lastVisitedUnitId === "string"
        ? parsed.lastVisitedUnitId
        : undefined,
    lastVisitedAt:
      typeof parsed.lastVisitedAt === "number" ? parsed.lastVisitedAt : undefined,
    selectedField,
    selectedBranch: rawBranch,
    selectedGrade,
    readingScale:
      parsed.readingScale === "sm" ||
      parsed.readingScale === "md" ||
      parsed.readingScale === "lg"
        ? parsed.readingScale
        : "md",
    mockExams: Array.isArray(parsed.mockExams) ? parsed.mockExams : [],
    examSchedule: Array.isArray(parsed.examSchedule) ? parsed.examSchedule : [],
    playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
    sprintBestScore:
      typeof parsed.sprintBestScore === "number" ? parsed.sprintBestScore : 0,
    sprintHistory: Array.isArray(parsed.sprintHistory) ? parsed.sprintHistory : [],
    dailyActivity: safeDaily,
    pomodoro:
      parsed.pomodoro && typeof parsed.pomodoro === "object"
        ? {
            completedSessions: Number(parsed.pomodoro.completedSessions) || 0,
            totalFocusMinutes: Number(parsed.pomodoro.totalFocusMinutes) || 0,
            lastCompletedAt: parsed.pomodoro.lastCompletedAt,
          }
        : { completedSessions: 0, totalFocusMinutes: 0 },
  };
}

function openHybridDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_UNITS)) {
          db.createObjectStore(STORE_UNITS, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorStoreToIndexedDb(store: ProgressStore): Promise<void> {
  const db = await openHybridDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, "readwrite");
      tx.objectStore(STORE_KV).put(store, STORAGE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readStoreFromIndexedDb(): Promise<ProgressStore | null> {
  const db = await openHybridDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, "readonly");
      const req = tx.objectStore(STORE_KV).get(STORAGE_KEY);
      req.onsuccess = () => {
        const res = req.result as Partial<ProgressStore> | undefined;
        resolve(res ? sanitizeStore(res) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function cacheUnitOffline(unit: RawUnit): Promise<void> {
  const db = await openHybridDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_UNITS, "readwrite");
      tx.objectStore(STORE_UNITS).put(unit);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getCachedUnitOffline(unitId: string): Promise<RawUnit | null> {
  const db = await openHybridDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_UNITS, "readonly");
      const req = tx.objectStore(STORE_UNITS).get(unitId);
      req.onsuccess = () => resolve((req.result as RawUnit | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getAllCachedUnitsOffline(): Promise<Record<string, RawUnit>> {
  const db = await openHybridDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_UNITS, "readonly");
      const req = tx.objectStore(STORE_UNITS).getAll();
      req.onsuccess = () => {
        const list = (req.result as RawUnit[]) ?? [];
        const map: Record<string, RawUnit> = {};
        for (const item of list) {
          if (item && typeof item.id === "string") {
            map[item.id] = item;
          }
        }
        resolve(map);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function clearCachedUnitsOffline(): Promise<void> {
  const db = await openHybridDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_UNITS, "readwrite");
      tx.objectStore(STORE_UNITS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function readStoreSync(): ProgressStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    return sanitizeStore(JSON.parse(raw) as Partial<ProgressStore>);
  } catch {
    return createEmptyStore();
  }
}

type StoreListener = (store: ProgressStore) => void;
const listeners = new Set<StoreListener>();

export function subscribeStore(listener: StoreListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function writeStoreSync(store: ProgressStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
  void mirrorStoreToIndexedDb(store);
  for (const listener of listeners) {
    listener(store);
  }
}

export function updateStore(
  updater: (prev: ProgressStore) => ProgressStore
): ProgressStore {
  const prev = readStoreSync();
  const next = updater(prev);
  writeStoreSync(next);
  return next;
}

function bumpToday(
  daily: Record<string, number>,
  delta = 1
): Record<string, number> {
  const key = getTodayKey();
  return {
    ...daily,
    [key]: (daily[key] ?? 0) + delta,
  };
}

export function calculateDailyStreak(dailyActivity: Record<string, number>): number {
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  // If no activity today yet, allow streak starting from yesterday
  const todayKey = getTodayKey(cursor);
  if (!dailyActivity[todayKey]) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const key = getTodayKey(cursor);
    if ((dailyActivity[key] ?? 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function loginAsGuest(
  fieldSlug?: FieldSlug,
  grade?: GradeLevel,
  branchSlug?: string
): ProgressStore {
  const cleanBranch = branchSlug?.trim() || undefined;
  return updateStore((prev) => {
    const nextField = fieldSlug ?? prev.selectedField;
    const nextGrade = grade ?? prev.selectedGrade;
    const nextBranch = branchSlug !== undefined ? cleanBranch : prev.selectedBranch;
    const guest = createGuestUserProfile(nextField, nextGrade);
    return {
      ...prev,
      selectedField: nextField,
      selectedBranch: nextBranch,
      selectedGrade: nextGrade,
      profile: {
        ...guest,
        branch: nextBranch,
      },
    };
  });
}

export function loginWithName(
  firstName: string,
  lastName?: string,
  fieldSlug?: FieldSlug,
  grade?: GradeLevel,
  school?: string,
  branchSlug?: string
): ProgressStore {
  const cleanFirst = firstName.trim();
  if (!cleanFirst) {
    throw new Error("Ad alanı boş bırakılamaz. İsimsiz devam etmek için Konuk modunu kullanın.");
  }
  const cleanLast = lastName?.trim();
  const cleanBranch = branchSlug?.trim() || undefined;
  const now = Date.now();
  return updateStore((prev) => {
    const nextField = fieldSlug ?? prev.selectedField;
    const nextGrade = grade ?? prev.selectedGrade;
    const nextBranch =
      branchSlug !== undefined ? cleanBranch : prev.selectedBranch ?? prev.profile.branch;
    return {
      ...prev,
      selectedField: nextField,
      selectedBranch: nextBranch,
      selectedGrade: nextGrade,
      profile: {
        mode: "named",
        firstName: cleanFirst,
        lastName: cleanLast || undefined,
        fieldSlug: nextField,
        grade: nextGrade,
        school: school?.trim() || prev.profile.school,
        branch: nextBranch,
        createdAt: prev.profile.createdAt || now,
        updatedAt: now,
      },
    };
  });
}

export function upgradeGuestToNamed(
  firstName: string,
  lastName?: string,
  school?: string
): ProgressStore {
  const cleanFirst = firstName.trim();
  if (!cleanFirst) {
    throw new Error("İsimli profile geçmek için ad alanı zorunludur.");
  }
  const cleanLast = lastName?.trim();
  const now = Date.now();
  return updateStore((prev) => ({
    ...prev,
    profile: {
      ...prev.profile,
      mode: "named",
      firstName: cleanFirst,
      lastName: cleanLast || undefined,
      school: school?.trim() || prev.profile.school,
      updatedAt: now,
    },
  }));
}

export function setFieldAndGrade(
  fieldSlug: FieldSlug,
  grade: GradeLevel,
  branchSlug?: string
): ProgressStore {
  const cleanBranch = branchSlug?.trim() || undefined;
  return updateStore((prev) => {
    const nextBranch =
      branchSlug !== undefined
        ? cleanBranch
        : fieldSlug === prev.selectedField
          ? prev.selectedBranch
          : undefined;
    return {
      ...prev,
      selectedField: fieldSlug,
      selectedBranch: nextBranch,
      selectedGrade: grade,
      profile: {
        ...prev.profile,
        fieldSlug,
        grade,
        branch: nextBranch,
        updatedAt: Date.now(),
      },
    };
  });
}

export function setSelectedBranch(branchSlug?: string): ProgressStore {
  const cleanBranch = branchSlug?.trim() || undefined;
  return updateStore((prev) => ({
    ...prev,
    selectedBranch: cleanBranch,
    profile: {
      ...prev.profile,
      branch: cleanBranch,
      updatedAt: Date.now(),
    },
  }));
}

export function setAnimationPreference(mode: AnimationMode): ProgressStore {
  const resolved = applyAnimationMode(mode);
  return updateStore((prev) => ({
    ...prev,
    settings: {
      ...prev.settings,
      animationMode: resolved,
      animationsEnabled: resolved === "animated",
      visualEffectsEnabled: resolved === "animated",
    },
  }));
}

export function updateAppSettings(patch: Partial<AppSettings>): ProgressStore {
  if (patch.themePreset) {
    applyThemePreset(patch.themePreset);
  }
  if (patch.animationMode) {
    applyAnimationMode(patch.animationMode);
  }
  return updateStore((prev) => {
    const nextMode: AnimationMode =
      patch.animationMode ??
      (patch.animationsEnabled === false
        ? "none"
        : patch.animationsEnabled === true
          ? "animated"
          : prev.settings.animationMode);
    return {
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        animationMode: nextMode,
        animationsEnabled: nextMode === "animated",
      },
    };
  });
}

export function setReadingScale(scale: ReadingScale): ProgressStore {
  return updateStore((prev) => ({ ...prev, readingScale: scale }));
}

export function recordUnitVisit(unitId: string): ProgressStore {
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    return {
      ...prev,
      lastVisitedUnitId: unitId,
      lastVisitedAt: Date.now(),
      dailyActivity: bumpToday(prev.dailyActivity, 1),
      units: {
        ...prev.units,
        [unitId]: {
          ...existing,
          updatedAt: Date.now(),
        },
      },
    };
  });
}

export function toggleUnderstoodCard(
  unitId: string,
  cardIndex: number
): ProgressStore {
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    const has = existing.understoodCards.includes(cardIndex);
    const nextCards = has
      ? existing.understoodCards.filter((i) => i !== cardIndex)
      : [...existing.understoodCards, cardIndex];
    return {
      ...prev,
      dailyActivity: bumpToday(prev.dailyActivity, has ? 0 : 1),
      units: {
        ...prev.units,
        [unitId]: {
          ...existing,
          understoodCards: nextCards,
          updatedAt: Date.now(),
        },
      },
    };
  });
}

export function toggleBookmarkCard(
  unitId: string,
  cardIndex: number
): ProgressStore {
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    const current = existing.bookmarkedCards ?? [];
    const has = current.includes(cardIndex);
    const next = has
      ? current.filter((i) => i !== cardIndex)
      : [...current, cardIndex];
    return {
      ...prev,
      units: {
        ...prev.units,
        [unitId]: {
          ...existing,
          bookmarkedCards: next,
          updatedAt: Date.now(),
        },
      },
    };
  });
}

export function saveCardNote(
  unitId: string,
  cardIndex: number,
  noteText: string
): ProgressStore {
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    const nextNotes = { ...(existing.cardNotes ?? {}) };
    const trimmed = noteText.trim();
    if (trimmed) {
      nextNotes[cardIndex] = trimmed;
    } else {
      delete nextNotes[cardIndex];
    }
    return {
      ...prev,
      units: {
        ...prev.units,
        [unitId]: {
          ...existing,
          cardNotes: nextNotes,
          updatedAt: Date.now(),
        },
      },
    };
  });
}

const LEITNER_INTERVALS_DAYS = [1, 2, 5, 10, 21];

export function recordFlashcardReview(
  unitId: string,
  cardIndex: number,
  knewIt: boolean
): ProgressStore {
  const now = Date.now();
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    const reviews = { ...(existing.flashcardReviews ?? {}) };
    const prevReview = reviews[cardIndex];
    const nextBox = knewIt
      ? Math.min(5, (prevReview?.box ?? 0) + 1)
      : 1;
    const days = LEITNER_INTERVALS_DAYS[nextBox - 1] ?? 1;
    reviews[cardIndex] = {
      box: nextBox,
      lastReviewedAt: now,
      nextReviewAt: now + days * 86400000,
    };

    const mastered = new Set(existing.masteredFlashcards);
    if (nextBox >= 2) {
      mastered.add(cardIndex);
    } else {
      mastered.delete(cardIndex);
    }

    return {
      ...prev,
      dailyActivity: bumpToday(prev.dailyActivity, 1),
      units: {
        ...prev.units,
        [unitId]: {
          ...existing,
          flashcardReviews: reviews,
          masteredFlashcards: Array.from(mastered),
          updatedAt: now,
        },
      },
    };
  });
}

export function recordActivityScore(
  unitId: string,
  kind: "matching" | "trueFalse" | "fillBlank" | "ordering" | "caseStudy",
  score: number
): ProgressStore {
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    const patch: Partial<UnitProgress> = { updatedAt: Date.now() };
    if (kind === "matching") {
      patch.matchingCompleted = true;
      patch.matchingBestAccuracy = Math.max(existing.matchingBestAccuracy ?? 0, score);
    } else if (kind === "trueFalse") {
      patch.trueFalseBestScore = Math.max(existing.trueFalseBestScore ?? 0, score);
    } else if (kind === "fillBlank") {
      patch.fillBlankBestScore = Math.max(existing.fillBlankBestScore ?? 0, score);
    } else if (kind === "ordering") {
      patch.orderingCompleted = true;
    } else if (kind === "caseStudy") {
      patch.caseStudyBestScore = Math.max(existing.caseStudyBestScore ?? 0, score);
    }

    return {
      ...prev,
      dailyActivity: bumpToday(prev.dailyActivity, 1),
      units: {
        ...prev.units,
        [unitId]: { ...existing, ...patch },
      },
    };
  });
}

export function recordQuizResult(
  unitId: string,
  scorePercent: number,
  wrongIndices: number[]
): ProgressStore {
  return updateStore((prev) => {
    const existing = prev.units[unitId] ?? createEmptyUnitProgress();
    return {
      ...prev,
      dailyActivity: bumpToday(prev.dailyActivity, 2),
      units: {
        ...prev.units,
        [unitId]: {
          ...existing,
          quizLastScore: scorePercent,
          quizBestScore: Math.max(existing.quizBestScore ?? 0, scorePercent),
          quizWrongIndices: wrongIndices,
          updatedAt: Date.now(),
        },
      },
    };
  });
}

export function addExamSchedule(
  item: Omit<ExamScheduleItem, "id">
): ProgressStore {
  return updateStore((prev) => ({
    ...prev,
    examSchedule: [
      ...prev.examSchedule,
      { ...item, id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ],
  }));
}

export function deleteExamSchedule(id: string): ProgressStore {
  return updateStore((prev) => ({
    ...prev,
    examSchedule: prev.examSchedule.filter((e) => e.id !== id),
  }));
}

export function recordMockExam(
  record: Omit<MockExamRecord, "id" | "date">
): ProgressStore {
  return updateStore((prev) => ({
    ...prev,
    dailyActivity: bumpToday(prev.dailyActivity, 3),
    mockExams: [
      { ...record, id: `mock-${Date.now()}`, date: Date.now() },
      ...prev.mockExams,
    ].slice(0, 40),
  }));
}

export function recordSprintResult(
  record: Omit<SprintRecord, "id" | "date">
): ProgressStore {
  return updateStore((prev) => ({
    ...prev,
    dailyActivity: bumpToday(prev.dailyActivity, 2),
    sprintBestScore: Math.max(prev.sprintBestScore, record.score),
    sprintHistory: [
      { ...record, id: `sprint-${Date.now()}`, date: Date.now() },
      ...prev.sprintHistory,
    ].slice(0, 25),
  }));
}

export function savePlaylist(
  name: string,
  unitIds: string[],
  existingId?: string
): { store: ProgressStore; id: string } {
  const id =
    existingId ?? `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const store = updateStore((prev) => {
    const now = Date.now();
    const deduped = Array.from(new Set(unitIds));
    const idx = prev.playlists.findIndex((p) => p.id === id);
    if (idx >= 0) {
      return {
        ...prev,
        playlists: prev.playlists.map((p) =>
          p.id === id
            ? { ...p, name: name.trim() || p.name, unitIds: deduped, updatedAt: now }
            : p
        ),
      };
    }
    const created: StudyPlaylist = {
      id,
      name: name.trim() || "Çalışma Listem",
      unitIds: deduped,
      createdAt: now,
      updatedAt: now,
    };
    return {
      ...prev,
      playlists: [created, ...prev.playlists],
    };
  });
  return { store, id };
}

export function deletePlaylist(id: string): ProgressStore {
  return updateStore((prev) => ({
    ...prev,
    playlists: prev.playlists.filter((p) => p.id !== id),
  }));
}

export function recordPomodoroSession(minutes: number): ProgressStore {
  return updateStore((prev) => ({
    ...prev,
    dailyActivity: bumpToday(prev.dailyActivity, 2),
    pomodoro: {
      completedSessions: prev.pomodoro.completedSessions + 1,
      totalFocusMinutes: prev.pomodoro.totalFocusMinutes + Math.max(1, minutes),
      lastCompletedAt: Date.now(),
    },
  }));
}

export async function exportPortableBackup(options?: {
  includePdfs?: boolean;
  includeCachedUnits?: boolean;
}): Promise<PortableBackupBundle> {
  const store = readStoreSync();
  const bundle: PortableBackupBundle = {
    app: "mtal-kampus",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    store,
  };

  if (options?.includeCachedUnits !== false) {
    const cached = await getAllCachedUnitsOffline();
    if (Object.keys(cached).length > 0) {
      bundle.cachedUnits = cached;
    }
  }

  if (options?.includePdfs) {
    const pdfs = await exportPdfsAsEntries();
    if (pdfs.length > 0) {
      bundle.pdfs = pdfs;
    }
  }

  return bundle;
}

function mergeUnitProgress(a: UnitProgress, b: UnitProgress): UnitProgress {
  const mergeNums = (x: number[] = [], y: number[] = []) =>
    Array.from(new Set([...x, ...y]));
  const maxOpt = (x?: number, y?: number) =>
    x === undefined && y === undefined ? undefined : Math.max(x ?? 0, y ?? 0);

  return {
    understoodCards: mergeNums(a.understoodCards, b.understoodCards),
    totalCardsSeen: maxOpt(a.totalCardsSeen, b.totalCardsSeen),
    masteredFlashcards: mergeNums(a.masteredFlashcards, b.masteredFlashcards),
    flashcardReviews: { ...(a.flashcardReviews ?? {}), ...(b.flashcardReviews ?? {}) },
    bookmarkedCards: mergeNums(a.bookmarkedCards, b.bookmarkedCards),
    cardNotes: { ...(a.cardNotes ?? {}), ...(b.cardNotes ?? {}) },
    matchingCompleted: Boolean(a.matchingCompleted || b.matchingCompleted),
    matchingBestAccuracy: maxOpt(a.matchingBestAccuracy, b.matchingBestAccuracy),
    trueFalseBestScore: maxOpt(a.trueFalseBestScore, b.trueFalseBestScore),
    fillBlankBestScore: maxOpt(a.fillBlankBestScore, b.fillBlankBestScore),
    orderingCompleted: Boolean(a.orderingCompleted || b.orderingCompleted),
    caseStudyBestScore: maxOpt(a.caseStudyBestScore, b.caseStudyBestScore),
    quizBestScore: maxOpt(a.quizBestScore, b.quizBestScore),
    quizLastScore: b.updatedAt >= a.updatedAt ? b.quizLastScore : a.quizLastScore,
    quizWrongIndices:
      b.updatedAt >= a.updatedAt ? b.quizWrongIndices : a.quizWrongIndices,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}

export async function importPortableBackup(
  rawJson: string,
  mode: "replace" | "merge" = "replace"
): Promise<{
  ok: boolean;
  error?: string;
  importedUnits: number;
  importedCachedUnits: number;
  importedPdfs: number;
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: "Geçersiz JSON formatı.",
      importedUnits: 0,
      importedCachedUnits: 0,
      importedPdfs: 0,
    };
  }

  if (!parsed || typeof parsed !== "object") {
    return {
      ok: false,
      error: "Yedek dosyası geçerli bir nesne değil.",
      importedUnits: 0,
      importedCachedUnits: 0,
      importedPdfs: 0,
    };
  }

  const candidate = parsed as Partial<PortableBackupBundle> & Partial<ProgressStore>;
  const rawStore: Partial<ProgressStore> | undefined =
    candidate.app === "mtal-kampus" && candidate.store
      ? candidate.store
      : candidate.units
        ? (candidate as Partial<ProgressStore>)
        : undefined;

  if (!rawStore || typeof rawStore !== "object" || !rawStore.units || typeof rawStore.units !== "object") {
    return {
      ok: false,
      error: "Yedek şeması tanınmadı (units alanı eksik).",
      importedUnits: 0,
      importedCachedUnits: 0,
      importedPdfs: 0,
    };
  }

  const incoming = sanitizeStore(rawStore);
  let finalStore = incoming;

  if (mode === "merge") {
    const current = readStoreSync();
    const mergedUnits: Record<string, UnitProgress> = { ...current.units };
    for (const [unitId, up] of Object.entries(incoming.units)) {
      mergedUnits[unitId] = mergedUnits[unitId]
        ? mergeUnitProgress(mergedUnits[unitId], up)
        : up;
    }

    const mergedDaily: Record<string, number> = { ...current.dailyActivity };
    for (const [day, count] of Object.entries(incoming.dailyActivity)) {
      mergedDaily[day] = Math.max(mergedDaily[day] ?? 0, count);
    }

    const mergedPlaylists = [...current.playlists];
    for (const pl of incoming.playlists) {
      if (!mergedPlaylists.some((p) => p.id === pl.id)) {
        mergedPlaylists.push(pl);
      }
    }

    finalStore = {
      ...current,
      profile:
        current.profile.mode === "guest" && incoming.profile.mode === "named"
          ? incoming.profile
          : current.profile,
      units: mergedUnits,
      dailyActivity: mergedDaily,
      playlists: mergedPlaylists,
      sprintBestScore: Math.max(current.sprintBestScore, incoming.sprintBestScore),
      pomodoro: {
        completedSessions:
          current.pomodoro.completedSessions + incoming.pomodoro.completedSessions,
        totalFocusMinutes:
          current.pomodoro.totalFocusMinutes + incoming.pomodoro.totalFocusMinutes,
        lastCompletedAt: Math.max(
          current.pomodoro.lastCompletedAt ?? 0,
          incoming.pomodoro.lastCompletedAt ?? 0
        ) || undefined,
      },
    };
  }

  writeStoreSync(finalStore);
  applyThemePreset(finalStore.settings.themePreset);
  applyAnimationMode(finalStore.settings.animationMode);

  let importedCachedUnits = 0;
  if (candidate.cachedUnits && typeof candidate.cachedUnits === "object") {
    for (const unit of Object.values(candidate.cachedUnits)) {
      if (unit && typeof unit.id === "string") {
        await cacheUnitOffline(unit);
        importedCachedUnits += 1;
      }
    }
  }

  let importedPdfs = 0;
  if (Array.isArray(candidate.pdfs) && candidate.pdfs.length > 0) {
    importedPdfs = await importPdfEntries(candidate.pdfs);
  }

  return {
    ok: true,
    importedUnits: Object.keys(incoming.units).length,
    importedCachedUnits,
    importedPdfs,
  };
}
