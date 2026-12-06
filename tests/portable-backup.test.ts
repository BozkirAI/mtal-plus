// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  cacheUnitOffline,
  exportPortableBackup,
  getCachedUnitOffline,
  importPortableBackup,
  loginAsGuest,
  loginWithName,
  readStoreSync,
  recordActivityScore,
  recordFlashcardReview,
  recordPomodoroSession,
  recordQuizResult,
  saveCardNote,
  savePlaylist,
  setAnimationPreference,
  toggleBookmarkCard,
  toggleUnderstoodCard,
  updateAppSettings,
} from "../src/lib/storage";
import { listStoredPdfs, savePdfFile } from "../src/lib/pdfDb";
import {
  createSamplePdfFile,
  createSampleUnit,
  flushAsync,
  resetAllTestStorage,
} from "./setup";

describe("Portable JSON Export & Import (localStorage + IndexedDB)", () => {
  beforeEach(async () => {
    await resetAllTestStorage();
  });

  it("preserves full round-trip fidelity across localStorage, offline unit cache, and PDFs", async () => {
    loginWithName("Selin", "Arslan", "saglik-hizmetleri", 11, "Bursa MTAL");
    setAnimationPreference("none");
    updateAppSettings({ themePreset: "paper" });

    const unitId = "11-saglik-hizmetleri-ilk-yardim-u1";
    toggleUnderstoodCard(unitId, 0);
    toggleBookmarkCard(unitId, 0);
    saveCardNote(unitId, 0, "ABC değerlendirmesi sırası kritik");
    recordFlashcardReview(unitId, 0, true);
    recordFlashcardReview(unitId, 0, true);
    recordActivityScore(unitId, "trueFalse", 100);
    recordQuizResult(unitId, 85, [2]);
    recordPomodoroSession(25);
    savePlaylist("İlk Yardım Tekrar", [unitId]);

    const offlineUnit = createSampleUnit({
      id: unitId,
      grade: 11,
      field: "saglik-hizmetleri",
      subject: "İlk Yardım",
      title: "Temel Yaşam Desteği",
    });
    await cacheUnitOffline(offlineUnit);
    await savePdfFile(
      createSamplePdfFile("ilk-yardim.pdf", "CPR"),
      11,
      "İlk Yardım",
      "Resmi özet",
      "saglik-hizmetleri"
    );

    const bundle = await exportPortableBackup({
      includeCachedUnits: true,
      includePdfs: true,
    });

    expect(bundle.app).toBe("mtal-kampus");
    expect(bundle.schemaVersion).toBe(1);
    expect(bundle.cachedUnits?.[unitId]?.title).toBe("Temel Yaşam Desteği");
    expect(bundle.pdfs).toHaveLength(1);

    const serialized = JSON.stringify(bundle);

    // Wipe everything to simulate importing on a brand-new device
    await resetAllTestStorage();
    expect(readStoreSync().profile.mode).toBe("guest");
    expect(await getCachedUnitOffline(unitId)).toBeNull();
    expect(await listStoredPdfs()).toHaveLength(0);

    const result = await importPortableBackup(serialized, "replace");
    await flushAsync(30);

    expect(result.ok).toBe(true);
    expect(result.importedUnits).toBe(1);
    expect(result.importedCachedUnits).toBe(1);
    expect(result.importedPdfs).toBe(1);

    const restored = readStoreSync();
    expect(restored.profile.mode).toBe("named");
    expect(restored.profile.firstName).toBe("Selin");
    expect(restored.profile.lastName).toBe("Arslan");
    expect(restored.profile.school).toBe("Bursa MTAL");
    expect(restored.selectedField).toBe("saglik-hizmetleri");
    expect(restored.selectedGrade).toBe(11);
    expect(restored.settings.animationMode).toBe("none");
    expect(restored.settings.themePreset).toBe("paper");
    expect(document.documentElement.dataset.motion).toBe("none");
    expect(document.documentElement.dataset.preset).toBe("paper");

    expect(restored.units[unitId].understoodCards).toEqual([0]);
    expect(restored.units[unitId].bookmarkedCards).toEqual([0]);
    expect(restored.units[unitId].cardNotes).toEqual({
      0: "ABC değerlendirmesi sırası kritik",
    });
    expect(restored.units[unitId].masteredFlashcards).toEqual([0]);
    expect(restored.units[unitId].trueFalseBestScore).toBe(100);
    expect(restored.units[unitId].quizBestScore).toBe(85);
    expect(restored.pomodoro.totalFocusMinutes).toBe(25);
    expect(restored.playlists).toHaveLength(1);

    const restoredCached = await getCachedUnitOffline(unitId);
    expect(restoredCached?.title).toBe("Temel Yaşam Desteği");

    const restoredPdfs = await listStoredPdfs();
    expect(restoredPdfs).toHaveLength(1);
    expect(restoredPdfs[0].name).toBe("ilk-yardim.pdf");
  });

  it("rejects invalid JSON, non-objects, and unrecognized schemas", async () => {
    const syntaxErr = await importPortableBackup("{not valid json");
    expect(syntaxErr.ok).toBe(false);
    expect(syntaxErr.error).toContain("Geçersiz JSON");

    const nonObj = await importPortableBackup("null");
    expect(nonObj.ok).toBe(false);

    const badSchema = await importPortableBackup(JSON.stringify({ hello: "world" }));
    expect(badSchema.ok).toBe(false);
    expect(badSchema.error).toContain("units");
  });

  it("supports merge mode vs replace mode cleanly", async () => {
    // Device A: guest with progress on u1 & u2
    loginAsGuest("elektrik-elektronik", 9);
    toggleUnderstoodCard("u1", 0);
    saveCardNote("u1", 0, "Yerel not");
    recordQuizResult("u1", 60, [1, 2]);
    recordPomodoroSession(25);
    savePlaylist("Liste A", ["u1"]);

    // Device B backup: named user with higher score on u1 and progress on u3
    const incomingBundle = {
      app: "mtal-kampus" as const,
      schemaVersion: 1 as const,
      exportedAt: new Date().toISOString(),
      store: {
        version: 1 as const,
        profile: {
          mode: "named" as const,
          firstName: "Kerem",
          lastName: "Şahin",
          fieldSlug: "elektrik-elektronik" as const,
          grade: 9 as const,
          createdAt: 1000,
          updatedAt: 2000,
        },
        settings: {
          animationMode: "animated" as const,
          animationsEnabled: true,
          visualEffectsEnabled: true,
          themePreset: "bw-light" as const,
        },
        units: {
          u1: {
            understoodCards: [1],
            masteredFlashcards: [0],
            bookmarkedCards: [2],
            cardNotes: { 1: "Yedek notu" },
            matchingCompleted: true,
            quizBestScore: 95,
            quizLastScore: 95,
            quizWrongIndices: [],
            updatedAt: Date.now() + 5000,
          },
          u3: {
            understoodCards: [0],
            masteredFlashcards: [],
            matchingCompleted: false,
            updatedAt: Date.now(),
          },
        },
        customUnits: [],
        selectedField: "elektrik-elektronik" as const,
        selectedGrade: 9 as const,
        readingScale: "md" as const,
        mockExams: [],
        examSchedule: [],
        playlists: [
          {
            id: "pl-b",
            name: "Liste B",
            unitIds: ["u3"],
            createdAt: 1000,
            updatedAt: 1000,
          },
        ],
        sprintBestScore: 120,
        sprintHistory: [],
        dailyActivity: { "2026-12-01": 5 },
        pomodoro: { completedSessions: 2, totalFocusMinutes: 50 },
      },
    };

    const mergeRes = await importPortableBackup(JSON.stringify(incomingBundle), "merge");
    expect(mergeRes.ok).toBe(true);

    const merged = readStoreSync();
    // Guest upgraded to incoming named profile during merge
    expect(merged.profile.mode).toBe("named");
    expect(merged.profile.firstName).toBe("Kerem");
    // u1 merged
    expect(merged.units.u1.understoodCards.sort()).toEqual([0, 1]);
    expect(merged.units.u1.cardNotes).toEqual({ 0: "Yerel not", 1: "Yedek notu" });
    expect(merged.units.u1.quizBestScore).toBe(95);
    expect(merged.units.u1.matchingCompleted).toBe(true);
    // u3 added
    expect(merged.units.u3.understoodCards).toEqual([0]);
    // Pomodoro summed & playlists merged
    expect(merged.pomodoro.completedSessions).toBe(3);
    expect(merged.pomodoro.totalFocusMinutes).toBe(75);
    expect(merged.playlists).toHaveLength(2);
    expect(merged.sprintBestScore).toBe(120);

    // Now test replace mode: overwrites u1 local notes & resets pomodoro to incoming only
    const replaceRes = await importPortableBackup(JSON.stringify(incomingBundle), "replace");
    expect(replaceRes.ok).toBe(true);
    const replaced = readStoreSync();
    expect(replaced.units.u1.understoodCards).toEqual([1]);
    expect(replaced.units.u1.cardNotes).toEqual({ 1: "Yedek notu" });
    expect(replaced.pomodoro.completedSessions).toBe(2);
    expect(replaced.playlists).toHaveLength(1);
  });
});
