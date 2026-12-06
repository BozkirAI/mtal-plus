// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  MOTION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  applyAnimationMode,
  applyThemePreset,
  getInitialAnimationMode,
  getInitialThemePreset,
  toggleAnimationMode,
  toggleThemePreset,
} from "../src/lib/theme";
import { readStoreSync, setAnimationPreference } from "../src/lib/storage";
import { mockMatchMedia, resetAllTestStorage } from "./setup";

describe("Animation Preference & Theme Management", () => {
  beforeEach(async () => {
    await resetAllTestStorage();
    document.head.innerHTML = `
      <meta name="color-scheme" content="light" />
      <meta name="theme-color" content="#ffffff" />
    `;
  });

  it("defaults to 'none' when prefers-reduced-motion: reduce is active, otherwise 'animated'", () => {
    mockMatchMedia({ "(prefers-reduced-motion: reduce)": true });
    expect(getInitialAnimationMode()).toBe("none");

    mockMatchMedia({ "(prefers-reduced-motion: reduce)": false });
    expect(getInitialAnimationMode()).toBe("animated");
  });

  it("applies and toggles data-motion / data-animations attributes and persists across reload", () => {
    mockMatchMedia({ "(prefers-reduced-motion: reduce)": false });

    const storeNoMotion = setAnimationPreference("none");
    expect(storeNoMotion.settings.animationMode).toBe("none");
    expect(storeNoMotion.settings.animationsEnabled).toBe(false);
    expect(storeNoMotion.settings.visualEffectsEnabled).toBe(false);
    expect(document.documentElement.dataset.motion).toBe("none");
    expect(document.documentElement.dataset.animations).toBe("off");
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe("none");

    // Simulate reload: clear DOM attributes, re-hydrate from storage
    document.documentElement.removeAttribute("data-motion");
    document.documentElement.removeAttribute("data-animations");
    const reloaded = readStoreSync();
    expect(getInitialAnimationMode()).toBe("none");
    expect(reloaded.settings.animationMode).toBe("none");

    applyThemePreset(reloaded.settings.themePreset);
    applyAnimationMode(reloaded.settings.animationMode);
    expect(document.documentElement.dataset.motion).toBe("none");
    expect(document.documentElement.dataset.animations).toBe("off");

    // Toggle back to animated
    const next = toggleAnimationMode("none");
    expect(next).toBe("animated");
    expect(document.documentElement.dataset.motion).toBe("animated");
    expect(document.documentElement.dataset.animations).toBe("on");
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe("animated");

    // Explicit applyAnimationMode
    applyAnimationMode("none");
    expect(document.documentElement.dataset.motion).toBe("none");
  });

  it("applies theme presets, updates meta tags, and respects prefers-color-scheme", () => {
    mockMatchMedia({ "(prefers-color-scheme: dark)": true });
    expect(getInitialThemePreset()).toBe("bw-dark");

    mockMatchMedia({ "(prefers-color-scheme: dark)": false });
    expect(getInitialThemePreset()).toBe("bw-light");

    const meta = applyThemePreset("midnight");
    expect(meta.mode).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.preset).toBe("midnight");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("midnight");
    expect(
      document.querySelector('meta[name="color-scheme"]')?.getAttribute("content")
    ).toBe("dark");
    expect(
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content
    ).toBe(meta.themeColor);

    const toggled = toggleThemePreset("midnight");
    expect(toggled).toBe("bw-light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
