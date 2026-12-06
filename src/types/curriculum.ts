export type GradeLevel = 9 | 10 | 11 | 12;

export type FieldSlug =
  | "saglik-hizmetleri"
  | "elektrik-elektronik"
  | "muhasebe-finansman"
  | "bilisim"
  | "ortak";

export interface MtalFieldMeta {
  slug: FieldSlug;
  name: string;
  shortName: string;
  description: string;
  grades: GradeLevel[];
}

export const MTAL_FIELDS: readonly MtalFieldMeta[] = [
  {
    slug: "saglik-hizmetleri",
    name: "Sağlık Hizmetleri",
    shortName: "Sağlık",
    description:
      "Anatomi, temel mesleki uygulamalar, ilk yardım, enfeksiyon ve klinik bakım dersleri.",
    grades: [9, 10, 11, 12],
  },
  {
    slug: "elektrik-elektronik",
    name: "Elektrik-Elektronik Teknolojisi",
    shortName: "Elektrik-Elektronik",
    description:
      "Temel elektrik, devre analizi, dijital elektronik, tesisat, kumanda ve otomasyon.",
    grades: [9, 10, 11, 12],
  },
  {
    slug: "muhasebe-finansman",
    name: "Muhasebe ve Finansman",
    shortName: "Muhasebe",
    description:
      "Genel muhasebe, ticari belgeler, Tek Düzen Hesap Planı, maliyet, şirketler ve vergi.",
    grades: [9, 10, 11, 12],
  },
  {
    slug: "bilisim",
    name: "Bilişim Teknolojileri",
    shortName: "Bilişim",
    description:
      "Programlama temelleri, ağ sistemleri, veri tabanı, web ve siber güvenlik.",
    grades: [9, 10, 11, 12],
  },
  {
    slug: "ortak",
    name: "Ortak Dersler",
    shortName: "Ortak",
    description:
      "Tüm alanlar için ortak dersler (ör. 9. sınıf Mesleki Gelişim Atölyesi).",
    grades: [9, 10, 11, 12],
  },
] as const;

export interface ManifestUnitMeta {
  id: string;
  unitNumber: number;
  title: string;
  estimatedMinutes: number;
  path: string;
}

export interface ManifestSubject {
  slug: string;
  name: string;
  units: ManifestUnitMeta[];
}

export interface ManifestField {
  slug: FieldSlug | string;
  name: string;
  subjects: ManifestSubject[];
}

export interface ManifestGrade {
  grade: GradeLevel | number;
  label: string;
  fields: ManifestField[];
}

export interface Manifest {
  schemaVersion: string;
  scope: string;
  generatedAt?: string;
  grades: ManifestGrade[];
}

export interface SourceBookMeta {
  title: string;
  editionYear?: string;
  publisher?: string;
  url?: string;
  pages?: string;
  chapter?: string;
}

export interface RawSummaryCard {
  heading: string;
  coreIdea: string;
  detailedExplanation?: string;
  bulletPoints?: string[];
  examTip: string;
  commonMistake?: string;
  commonMistakes?: string[];
  realWorldExample?: string;
  codeExample?: string;
  textDiagram?: string;
}

export interface NormalizedSummaryCard {
  index: number;
  heading: string;
  coreIdea: string;
  detailedExplanation?: string;
  bulletPoints: string[];
  examTip: string;
  mistakes: string[];
  realWorldExample?: string;
  codeExample?: string;
  textDiagram?: string;
}

export interface QuickCheckQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface TrueFalseQuestion {
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface FillBlankQuestion {
  prompt: string;
  answer: string;
  acceptableAnswers?: string[];
  hint?: string;
  explanation?: string;
}

export interface MatchingPair {
  left: string;
  right: string;
  hint?: string;
}

export interface FlashcardItem {
  front: string;
  back: string;
  hint?: string;
  tag?: string;
}

export interface OrderingActivity {
  prompt: string;
  items: string[];
  explanation?: string;
}

export interface CaseStudyActivity {
  title: string;
  scenario: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface RawGlossaryTerm {
  term: string;
  definition: string;
  note?: string;
}

export type UnitActivity =
  | { type: "trueFalse"; title?: string; items: TrueFalseQuestion[] }
  | { type: "fillBlanks"; title?: string; items: FillBlankQuestion[] }
  | { type: "matchingPairs"; title?: string; pairs: MatchingPair[] }
  | { type: "ordering"; title?: string; items: OrderingActivity[] }
  | { type: "caseStudies"; title?: string; items: CaseStudyActivity[] };

export interface RawUnit {
  id: string;
  grade: GradeLevel | number;
  field: FieldSlug | string;
  fieldName?: string;
  subject: string;
  subjectSlug?: string;
  unitNumber: number;
  title: string;
  estimatedMinutes: number;
  sourceBook?: SourceBookMeta;
  summaryCards: RawSummaryCard[];
  quickCheck: QuickCheckQuestion[];
  trueFalse?: TrueFalseQuestion[];
  fillBlanks?: FillBlankQuestion[];
  matchingPairs?: MatchingPair[];
  flashcards?: FlashcardItem[];
  ordering?: OrderingActivity[];
  caseStudies?: CaseStudyActivity[];
  activities?: UnitActivity[];
  glossaryTerms?: RawGlossaryTerm[];
}

export interface NormalizedUnit {
  id: string;
  grade: number;
  field: string;
  fieldName: string;
  subject: string;
  subjectSlug: string;
  unitNumber: number;
  title: string;
  estimatedMinutes: number;
  sourceBook?: SourceBookMeta;
  summaryCards: NormalizedSummaryCard[];
  quickCheck: QuickCheckQuestion[];
  trueFalse: TrueFalseQuestion[];
  fillBlanks: FillBlankQuestion[];
  matchingPairs: MatchingPair[];
  flashcards: FlashcardItem[];
  ordering: OrderingActivity[];
  caseStudies: CaseStudyActivity[];
  activities: UnitActivity[];
  glossaryTerms: RawGlossaryTerm[];
}

export interface FlatSubjectRef {
  key: string;
  grade: number;
  gradeLabel: string;
  fieldSlug: string;
  fieldName: string;
  subjectSlug: string;
  subjectName: string;
  units: ManifestUnitMeta[];
  totalMinutes: number;
  searchText: string;
}

export interface FlatUnitRef {
  id: string;
  grade: number;
  gradeLabel: string;
  fieldSlug: string;
  fieldName: string;
  subjectSlug: string;
  subjectName: string;
  subjectKey: string;
  unitNumber: number;
  title: string;
  estimatedMinutes: number;
  path: string;
  prevUnitId: string | null;
  nextUnitId: string | null;
  searchText: string;
}

export interface CurriculumIndex {
  manifest: Manifest;
  subjects: FlatSubjectRef[];
  subjectsByKey: Map<string, FlatSubjectRef>;
  units: FlatUnitRef[];
  unitsById: Map<string, FlatUnitRef>;
  grades: number[];
  fields: string[];
}

export interface GlossaryEntry {
  term: string;
  definition: string;
  note?: string;
  letter: string;
  grade: number;
  field: string;
  fieldSlug: string;
  subject: string;
  subjectSlug: string;
  unitId: string;
  unitNumber: number;
  unitTitle: string;
  cardIndex?: number;
}

export interface GlossaryPayload {
  generatedAt: string;
  count: number;
  entries: GlossaryEntry[];
}

export type AnimationMode = "animated" | "none";

export type ThemePresetId =
  | "bw-light"
  | "bw-dark"
  | "paper"
  | "midnight"
  | "terminal"
  | "nordic"
  | "latte"
  | "slate"
  | "amber";

export type ReadingScale = "sm" | "md" | "lg";

export type ProfileMode = "named" | "guest";

export interface UserProfile {
  mode: ProfileMode;
  firstName: string;
  lastName?: string;
  fieldSlug: FieldSlug;
  grade: GradeLevel;
  school?: string;
  branch?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  animationMode: AnimationMode;
  animationsEnabled: boolean;
  visualEffectsEnabled: boolean;
  themePreset: ThemePresetId;
}

export interface FlashcardReviewState {
  box: number;
  nextReviewAt: number;
  lastReviewedAt: number;
}

export interface UnitProgress {
  understoodCards: number[];
  totalCardsSeen?: number;
  masteredFlashcards: number[];
  flashcardReviews?: Record<number, FlashcardReviewState>;
  bookmarkedCards?: number[];
  cardNotes?: Record<number, string>;
  matchingCompleted: boolean;
  matchingBestAccuracy?: number;
  trueFalseBestScore?: number;
  fillBlankBestScore?: number;
  orderingCompleted?: boolean;
  caseStudyBestScore?: number;
  quizBestScore?: number;
  quizLastScore?: number;
  quizWrongIndices?: number[];
  updatedAt: number;
}

export interface MockExamRecord {
  id: string;
  subjectKey: string;
  score: number;
  total: number;
  unitNumbers: number[];
  date: number;
}

export interface PomodoroStats {
  completedSessions: number;
  totalFocusMinutes: number;
  lastCompletedAt?: number;
}

export interface ExamScheduleItem {
  id: string;
  title: string;
  subjectKey: string;
  subjectName: string;
  grade: number;
  dateIso: string;
  unitNumbers: number[];
  note?: string;
}

export interface SprintRecord {
  id: string;
  grade: number | "ALL";
  fieldSlug?: FieldSlug | "ALL";
  score: number;
  correct: number;
  total: number;
  bestStreak: number;
  date: number;
}

export interface StudyPlaylist {
  id: string;
  name: string;
  unitIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface StoredPdfMeta {
  id: string;
  name: string;
  size: number;
  grade: GradeLevel | number;
  fieldSlug?: FieldSlug | string;
  subjectLabel: string;
  note: string;
  addedAt: number;
}

export interface ExportedPdfEntry extends StoredPdfMeta {
  dataBase64: string;
}

export interface ProgressStore {
  version: 1;
  profile: UserProfile;
  settings: AppSettings;
  units: Record<string, UnitProgress>;
  customUnits: RawUnit[];
  lastVisitedUnitId?: string;
  lastVisitedAt?: number;
  selectedField: FieldSlug;
  selectedGrade: GradeLevel;
  readingScale: ReadingScale;
  mockExams: MockExamRecord[];
  examSchedule: ExamScheduleItem[];
  playlists: StudyPlaylist[];
  sprintBestScore: number;
  sprintHistory: SprintRecord[];
  dailyActivity: Record<string, number>;
  pomodoro: PomodoroStats;
}

export interface PortableBackupBundle {
  app: "mtal-kampus";
  schemaVersion: 1;
  exportedAt: string;
  store: ProgressStore;
  cachedUnits?: Record<string, RawUnit>;
  pdfs?: ExportedPdfEntry[];
}
