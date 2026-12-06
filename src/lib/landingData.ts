import {
  MTAL_FIELDS,
  type AnimationMode,
  type FieldSlug,
  type GradeLevel,
  type MtalFieldMeta,
} from "../types/curriculum";
import { isValidFieldSlug, isValidGradeLevel } from "./storage";

export const OPEN_SOURCE_NOTICE = {
  license: "MIT",
  title: "Açık Kaynak ve Ücretsiz Eğitim Altyapısı",
  summary:
    "MTAL Açık Kampüs MIT lisansı ile açık kaynaklıdır; reklamsız, ücretsiz ve okul bilgisayarlarında çevrimdışı çalışacak şekilde tasarlanmıştır.",
} as const;

export const LOCAL_PRIVACY_NOTICE = {
  title: "Verileriniz Yalnızca Cihazınızda Saklanır",
  summary:
    "Adınız, çalışma ilerlemeniz, notlarınız ve PDF kaynaklarınız tamamen cihazınızda localStorage + IndexedDB içinde tutulur; hiçbir sunucuya gönderilmez. İstediğiniz zaman .json yedek paketi ile dışa/içe aktarabilirsiniz.",
} as const;

export const LANDING_DEPARTMENTS: readonly MtalFieldMeta[] = MTAL_FIELDS.filter(
  (f) => f.slug !== "bilisim"
);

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
      grade: input.grade,
      school: input.school?.trim() || undefined,
      animationMode: input.animationMode ?? "animated",
    },
  };
}
