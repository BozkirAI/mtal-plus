// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  loginAsGuest,
  loginWithName,
  readStoreSync,
  recordQuizResult,
  saveCardNote,
  setFieldAndGrade,
  toggleBookmarkCard,
  toggleUnderstoodCard,
  upgradeGuestToNamed,
} from "../src/lib/storage";
import { buildCurriculumIndex, getSubjectsFor } from "../src/lib/data";
import {
  ANIMATION_MODE_OPTIONS,
  LANDING_DEPARTMENTS,
  LOCAL_PRIVACY_NOTICE,
  OPEN_SOURCE_NOTICE,
  validateOnboardingInput,
} from "../src/lib/landingData";
import {
  isOnline,
  listenForInstallPrompt,
  registerServiceWorker,
  subscribeNetworkStatus,
} from "../src/lib/pwa";
import type { FieldSlug, GradeLevel, Manifest } from "../src/types/curriculum";
import { resetAllTestStorage } from "./setup";

describe("Onboarding, Named/Guest Profiles, Landing Validation & PWA", () => {
  beforeEach(async () => {
    await resetAllTestStorage();
  });

  it("requires firstName for named login while keeping lastName optional", () => {
    expect(() => loginWithName("")).toThrow();
    expect(() => loginWithName("   ")).toThrow();

    const firstOnly = loginWithName("  Emre ", undefined, "muhasebe-finansman", 11);
    expect(firstOnly.profile.mode).toBe("named");
    expect(firstOnly.profile.firstName).toBe("Emre");
    expect(firstOnly.profile.lastName).toBeUndefined();
    expect(firstOnly.selectedField).toBe("muhasebe-finansman");
    expect(firstOnly.selectedGrade).toBe(11);

    const withLast = loginWithName("Zeynep", "Kaya", "saglik-hizmetleri", 12, "Ankara MTAL");
    expect(withLast.profile.mode).toBe("named");
    expect(withLast.profile.firstName).toBe("Zeynep");
    expect(withLast.profile.lastName).toBe("Kaya");
    expect(withLast.profile.school).toBe("Ankara MTAL");
    expect(withLast.profile.fieldSlug).toBe("saglik-hizmetleri");
    expect(withLast.profile.grade).toBe(12);
  });

  it("validates onboarding inputs and exposes MIT open-source and local-privacy notices", () => {
    expect(OPEN_SOURCE_NOTICE.license).toBe("MIT");
    expect(LOCAL_PRIVACY_NOTICE.summary).toContain("localStorage");
    expect(LOCAL_PRIVACY_NOTICE.summary).toContain("IndexedDB");
    expect(LOCAL_PRIVACY_NOTICE.summary).toContain(".json");
    expect(LANDING_DEPARTMENTS.map((d) => d.slug)).toEqual(
      expect.arrayContaining([
        "saglik-hizmetleri",
        "elektrik-elektronik",
        "muhasebe-finansman",
        "ortak",
      ])
    );
    expect(ANIMATION_MODE_OPTIONS.map((o) => o.mode)).toEqual(["animated", "none"]);

    const invalidNamed = validateOnboardingInput({
      mode: "named",
      firstName: "   ",
      fieldSlug: "elektrik-elektronik",
      grade: 9,
    });
    expect(invalidNamed.valid).toBe(false);
    expect(invalidNamed.errors.length).toBeGreaterThan(0);

    const invalidFieldGrade = validateOnboardingInput({
      mode: "guest",
      fieldSlug: "gecersiz-alan" as FieldSlug,
      grade: 8 as GradeLevel,
    });
    expect(invalidFieldGrade.valid).toBe(false);
    expect(invalidFieldGrade.errors).toHaveLength(2);

    const validGuest = validateOnboardingInput({
      mode: "guest",
      fieldSlug: "saglik-hizmetleri",
      grade: 10,
      animationMode: "none",
    });
    expect(validGuest.valid).toBe(true);
    expect(validGuest.normalized?.firstName).toBe("Konuk Öğrenci");
    expect(validGuest.normalized?.animationMode).toBe("none");

    const validNamed = validateOnboardingInput({
      mode: "named",
      firstName: "  Deniz ",
      lastName: " ",
      fieldSlug: "muhasebe-finansman",
      grade: 12,
    });
    expect(validNamed.valid).toBe(true);
    expect(validNamed.normalized?.firstName).toBe("Deniz");
    expect(validNamed.normalized?.lastName).toBeUndefined();
  });

  it("supports guest login and upgrades guest to named user without losing progress", () => {
    const guestStore = loginAsGuest("elektrik-elektronik", 9);
    expect(guestStore.profile.mode).toBe("guest");
    expect(guestStore.profile.firstName).toBe("Konuk Öğrenci");
    expect(guestStore.selectedField).toBe("elektrik-elektronik");
    expect(guestStore.selectedGrade).toBe(9);

    const unitId = "9-elektrik-elektronik-temel-elektrik-u1";
    toggleUnderstoodCard(unitId, 0);
    toggleBookmarkCard(unitId, 1);
    saveCardNote(unitId, 0, "Direnç renk kodlarını ezberle");
    recordQuizResult(unitId, 90, [3]);

    const beforeUpgrade = readStoreSync();
    const createdAt = beforeUpgrade.profile.createdAt;

    expect(() => upgradeGuestToNamed("  ")).toThrow();

    const upgraded = upgradeGuestToNamed("Mert", "Demir", "İzmir MTAL");
    expect(upgraded.profile.mode).toBe("named");
    expect(upgraded.profile.firstName).toBe("Mert");
    expect(upgraded.profile.lastName).toBe("Demir");
    expect(upgraded.profile.school).toBe("İzmir MTAL");
    expect(upgraded.profile.fieldSlug).toBe("elektrik-elektronik");
    expect(upgraded.profile.grade).toBe(9);
    expect(upgraded.profile.createdAt).toBe(createdAt);

    const persisted = readStoreSync();
    expect(persisted.units[unitId].understoodCards).toEqual([0]);
    expect(persisted.units[unitId].bookmarkedCards).toEqual([1]);
    expect(persisted.units[unitId].cardNotes).toEqual({ 0: "Direnç renk kodlarını ezberle" });
    expect(persisted.units[unitId].quizBestScore).toBe(90);
    expect(persisted.units[unitId].quizWrongIndices).toEqual([3]);
    expect(Object.keys(persisted.dailyActivity).length).toBeGreaterThan(0);
  });

  it("switches field and grade cleanly while preserving profile mode and progress", () => {
    loginWithName("Deniz", undefined, "elektrik-elektronik", 9);
    toggleUnderstoodCard("9-ortak-mga-u1", 0);

    const switched = setFieldAndGrade("muhasebe-finansman", 10);
    expect(switched.selectedField).toBe("muhasebe-finansman");
    expect(switched.selectedGrade).toBe(10);
    expect(switched.profile.fieldSlug).toBe("muhasebe-finansman");
    expect(switched.profile.grade).toBe(10);
    expect(switched.profile.mode).toBe("named");
    expect(switched.profile.firstName).toBe("Deniz");

    const reloaded = readStoreSync();
    expect(reloaded.selectedField).toBe("muhasebe-finansman");
    expect(reloaded.selectedGrade).toBe(10);
    expect(reloaded.units["9-ortak-mga-u1"].understoodCards).toEqual([0]);
  });

  it("filters curriculum subjects by field and grade while including Ortak courses", () => {
    const manifest: Manifest = {
      schemaVersion: "2.0.0",
      scope: "test",
      grades: [
        {
          grade: 9,
          label: "9. Sınıf",
          fields: [
            {
              slug: "ortak",
              name: "Ortak Dersler",
              subjects: [
                {
                  slug: "mesleki-gelisim-atolyesi",
                  name: "Mesleki Gelişim Atölyesi",
                  units: [
                    {
                      id: "9-ortak-mga-u1",
                      unitNumber: 1,
                      title: "İş Sağlığı ve Güvenliği",
                      estimatedMinutes: 20,
                      path: "public/data/9/ortak/mesleki-gelisim-atolyesi/unite-1.json",
                    },
                  ],
                },
              ],
            },
            {
              slug: "saglik-hizmetleri",
              name: "Sağlık Hizmetleri",
              subjects: [
                {
                  slug: "anatomi-ve-fizyoloji",
                  name: "Anatomi ve Fizyoloji",
                  units: [
                    {
                      id: "9-saglik-anatomi-u1",
                      unitNumber: 1,
                      title: "İnsan Vücudunun Yapısı",
                      estimatedMinutes: 30,
                      path: "public/data/9/saglik-hizmetleri/anatomi-ve-fizyoloji/unite-1.json",
                    },
                  ],
                },
              ],
            },
            {
              slug: "elektrik-elektronik",
              name: "Elektrik-Elektronik Teknolojisi",
              subjects: [
                {
                  slug: "temel-elektrik",
                  name: "Temel Elektrik",
                  units: [
                    {
                      id: "9-ee-temel-u1",
                      unitNumber: 1,
                      title: "Doğru Akım Devreleri",
                      estimatedMinutes: 25,
                      path: "public/data/9/elektrik-elektronik/temel-elektrik/unite-1.json",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const index = buildCurriculumIndex(manifest);
    const saglikWithCommon = getSubjectsFor(index, "saglik-hizmetleri", 9, true);
    expect(saglikWithCommon.map((s) => s.fieldSlug).sort()).toEqual([
      "ortak",
      "saglik-hizmetleri",
    ]);

    const saglikOnly = getSubjectsFor(index, "saglik-hizmetleri", 9, false);
    expect(saglikOnly.map((s) => s.fieldSlug)).toEqual(["saglik-hizmetleri"]);
  });

  it("handles PWA network status, service worker registration, and install prompt safely", async () => {
    expect(typeof isOnline()).toBe("boolean");

    const statuses: boolean[] = [];
    const unsubNet = subscribeNetworkStatus((online) => statuses.push(online));
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
    unsubNet();
    expect(statuses).toEqual([false, true]);

    const registerMock = vi.fn().mockResolvedValue({ scope: "./" });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: registerMock },
    });
    const reg = await registerServiceWorker("./sw.js");
    expect(reg).toEqual({ scope: "./" });
    expect(registerMock).toHaveBeenCalledWith("./sw.js");

    let captured = false;
    const unsubInstall = listenForInstallPrompt(() => {
      captured = true;
    });
    const evt = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(evt);
    unsubInstall();
    expect(captured).toBe(true);
    expect(evt.defaultPrevented).toBe(true);
  });
});
