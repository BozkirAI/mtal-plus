import type { AnimationMode, ThemePresetId } from "../types/curriculum";

export interface ThemeMeta {
  id: ThemePresetId;
  name: string;
  description: string;
  mode: "light" | "dark";
  themeColor: string;
}

export const THEME_PRESETS: readonly ThemeMeta[] = [
  {
    id: "bw-light",
    name: "Klasik Aydınlık",
    description: "Yüksek kontrastlı, sade beyaz çalışma yüzeyi",
    mode: "light",
    themeColor: "#ffffff",
  },
  {
    id: "bw-dark",
    name: "Klasik Karanlık",
    description: "Göz yormayan saf koyu çalışma modu",
    mode: "dark",
    themeColor: "#000000",
  },
  {
    id: "paper",
    name: "Defter Kâğıdı",
    description: "Uzun okumalar için sıcak krem kâğıt tonu",
    mode: "light",
    themeColor: "#f7f4ec",
  },
  {
    id: "midnight",
    name: "Gece Laciverti",
    description: "Derin lacivert-antrasit çalışma alanı",
    mode: "dark",
    themeColor: "#0b0f17",
  },
  {
    id: "terminal",
    name: "Atölye Koyu",
    description: "Laboratuvar ve teknik atölye hissi veren koyu tema",
    mode: "dark",
    themeColor: "#070c09",
  },
  {
    id: "nordic",
    name: "Kuzey Mavisi",
    description: "Arktik mavi-arduvaz zemin ve net kontrast",
    mode: "dark",
    themeColor: "#111821",
  },
  {
    id: "forest",
    name: "Orman Tahtası",
    description: "Sınıf kara tahtasından esinlenen sakin koyu çam yeşili",
    mode: "dark",
    themeColor: "#0c1712",
  },
  {
    id: "latte",
    name: "Sütlü Kahve",
    description: "Sıcak yulaf yüzeyi ve koyu kahve mürekkep",
    mode: "light",
    themeColor: "#f5eee6",
  },
  {
    id: "slate",
    name: "Grafit Stüdyo",
    description: "Teknik çizim kâğıdı ve grafit-lacivert kontrastı",
    mode: "light",
    themeColor: "#f2f5f8",
  },
  {
    id: "amber",
    name: "Gece Kehribarı",
    description: "Mavi ışığı azaltan sıcak kehribar modu",
    mode: "dark",
    themeColor: "#14100c",
  },
] as const;

export const THEME_STORAGE_KEY = "mtal-theme-preset";
export const MOTION_STORAGE_KEY = "mtal-animation-mode";

function getSystemDarkMode(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function getSystemReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function getThemeMeta(id: ThemePresetId): ThemeMeta {
  return THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0];
}

export function getInitialThemePreset(): ThemePresetId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemePresetId | null;
    if (saved && THEME_PRESETS.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors in restricted environments
  }
  return getSystemDarkMode() ? "bw-dark" : "bw-light";
}

export function getInitialAnimationMode(): AnimationMode {
  try {
    const saved = localStorage.getItem(MOTION_STORAGE_KEY);
    if (saved === "animated" || saved === "none") {
      return saved;
    }
  } catch {
    // ignore
  }
  return getSystemReducedMotion() ? "none" : "animated";
}

export function applyThemePreset(presetId: ThemePresetId): ThemeMeta {
  const meta = getThemeMeta(presetId);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = meta.mode;
    root.dataset.preset = meta.id;

    const schemeMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="color-scheme"]'
    );
    if (schemeMeta) {
      schemeMeta.setAttribute("content", meta.mode);
    }

    const themeColorMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (themeColorMeta) {
      themeColorMeta.content = meta.themeColor;
    }
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, meta.id);
  } catch {
    // ignore
  }
  return meta;
}

export function applyAnimationMode(mode: AnimationMode): AnimationMode {
  const resolved: AnimationMode = mode === "none" ? "none" : "animated";
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.motion = resolved;
    root.dataset.animations = resolved === "none" ? "off" : "on";
  }
  try {
    localStorage.setItem(MOTION_STORAGE_KEY, resolved);
  } catch {
    // ignore
  }
  return resolved;
}

export function toggleThemePreset(current: ThemePresetId): ThemePresetId {
  const meta = getThemeMeta(current);
  const next: ThemePresetId = meta.mode === "dark" ? "bw-light" : "bw-dark";
  applyThemePreset(next);
  return next;
}

export function toggleAnimationMode(current: AnimationMode): AnimationMode {
  const next: AnimationMode = current === "animated" ? "none" : "animated";
  return applyAnimationMode(next);
}
