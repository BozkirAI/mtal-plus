import {
  MTAL_BRANCHES,
  MTAL_FIELDS,
  type AnimationMode,
  type BranchMeta,
  type FieldSlug,
  type GradeLevel,
  type MtalFieldMeta,
} from "../types/curriculum";
import { isValidFieldSlug, isValidGradeLevel } from "./storage";

export const OPEN_SOURCE_NOTICE = {
  license: "MIT",
  title: "Bozkıredu MTAL+ — Açık Kaynak ve Ücretsiz Eğitim Kampüsü",
  summary:
    "Bozkıredu MTAL+ MIT lisansı ile açık kaynaklıdır; reklamsız, sınırsız, ücretsiz ve kısıtlı internetli okul bilgisayarlarında çevrimdışı çalışacak şekilde tasarlanmıştır.",
} as const;

export const LOCAL_PRIVACY_NOTICE = {
  title: "Verileriniz Yalnızca Cihazınızda Saklanır",
  summary:
    "Adınız, çalışma ilerlemeniz, notlarınız ve PDF kaynaklarınız tamamen cihazınızda localStorage + IndexedDB içinde tutulur; hiçbir sunucuya gönderilmez. İstediğiniz zaman .json yedek paketi ile dışa/içe aktarabilirsiniz.",
} as const;

export const LANDING_DEPARTMENTS: readonly MtalFieldMeta[] = MTAL_FIELDS.filter(
  (f) => f.slug !== "bilisim"
);

export const BRANCHES_BY_FIELD: Record<FieldSlug, readonly BranchMeta[]> = {
  "elektrik-elektronik": MTAL_BRANCHES.filter(
    (b) => b.fieldSlug === "elektrik-elektronik"
  ),
  "saglik-hizmetleri": MTAL_BRANCHES.filter(
    (b) => b.fieldSlug === "saglik-hizmetleri"
  ),
  "muhasebe-finansman": MTAL_BRANCHES.filter(
    (b) => b.fieldSlug === "muhasebe-finansman"
  ),
  bilisim: [],
  ortak: [],
};

export function getBranchesForField(fieldSlug: FieldSlug): readonly BranchMeta[] {
  return BRANCHES_BY_FIELD[fieldSlug] ?? [];
}

export function isBranchOptionalForGrade(grade: GradeLevel): boolean {
  return grade === 9;
}

export const ANIMATION_MODE_OPTIONS: ReadonlyArray<{
  mode: AnimationMode;
  label: string;
  description: string;
}> = [
  {
    mode: "animated",
    label: "Animasyonlu Mod",
    description: "Yumuşak geçişler ve etkileşimli geri bildirim efektleri açık.",
  },
  {
    mode: "none",
    label: "Animasyonsuz Mod",
    description:
      "Tüm hareket ve geçişler kapalı; düşük donanımlı okul bilgisayarları ve odaklanma için idealdir.",
  },
] as const;

export interface OnboardingInput {
  mode: "named" | "guest";
  firstName?: string;
  lastName?: string;
  fieldSlug: FieldSlug;
  branchSlug?: string;
  grade: GradeLevel;
  school?: string;
  animationMode?: AnimationMode;
}

export interface OnboardingValidationResult {
  valid: boolean;
  errors: string[];
  normalized?: {
    mode: "named" | "guest";
    firstName: string;
    lastName?: string;
    fieldSlug: FieldSlug;
    branchSlug?: string;
    grade: GradeLevel;
    school?: string;
    animationMode: AnimationMode;
  };
}

export function validateOnboardingInput(
  input: OnboardingInput
): OnboardingValidationResult {
  const errors: string[] = [];

  if (!isValidFieldSlug(input.fieldSlug)) {
    errors.push("Geçerli bir MTAL alanı/bölümü seçilmelidir.");
  }

  if (!isValidGradeLevel(input.grade)) {
    errors.push("Sınıf düzeyi 9, 10, 11 veya 12 olmalıdır.");
  }

  const trimmedBranch = (input.branchSlug ?? "").trim();
  if (trimmedBranch && isValidFieldSlug(input.fieldSlug)) {
    const allowedBranches = getBranchesForField(input.fieldSlug);
    if (
      allowedBranches.length > 0 &&
      !allowedBranches.some((b) => b.slug === trimmedBranch)
    ) {
      errors.push("Seçilen alt dal, seçilen MTAL alanına ait değil.");
    }
  }

  const trimmedFirst = (input.firstName ?? "").trim();
  const trimmedLast = (input.lastName ?? "").trim();

  if (input.mode === "named" && trimmedFirst.length === 0) {
    errors.push("İsimli girişte ad alanı zorunludur (soyad isteğe bağlıdır).");
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      mode: input.mode,
      firstName: input.mode === "guest" ? "Konuk Öğrenci" : trimmedFirst,
      lastName: input.mode === "named" && trimmedLast ? trimmedLast : undefined,
      fieldSlug: input.fieldSlug,
      branchSlug: trimmedBranch || undefined,
      grade: input.grade,
      school: input.school?.trim() || undefined,
      animationMode: input.animationMode ?? "animated",
    },
  };
}
