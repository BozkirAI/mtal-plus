// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  STORAGE_KEY,
  addExamSchedule,
  cacheUnitOffline,
  calculateDailyStreak,
  clearCachedUnitsOffline,
  deleteExamSchedule,
  deletePlaylist,
  getAllCachedUnitsOffline,
  getCachedUnitOffline,
  getTodayKey,
  loginWithName,
  readStoreFromIndexedDb,
  readStoreSync,
  recordMockExam,
  recordPomodoroSession,
  recordSprintResult,
  recordUnitVisit,
  sanitizeStore,
  saveCardNote,
  savePlaylist,
  subscribeStore,
  toggleBookmarkCard,
  toggleUnderstoodCard,
} from "../src/lib/storage";
import {
  clearAllStoredPdfs,
  deleteStoredPdf,
  getPdfBlob,
  listStoredPdfs,
  MAX_PDF_BYTES,
  savePdfFile,
  updatePdfMeta,
} from "../src/lib/pdfDb";
import { clearDataMemoryCache, loadUnitById } from "../src/lib/data";
import type { Manifest } from "../src/types/curriculum";
import {
  createSamplePdfFile,
  createSampleUnit,
  flushAsync,
  resetAllTestStorage,
} from "./setup";

describe("Hybrid Storage (localStorage + IndexedDB)", () => {
  beforeEach(async () => {
    clearDataMemoryCache();
    await resetAllTestStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mirrors localStorage updates to IndexedDB and notifies subscribers", async () => {
    const events: string[] = [];
    const unsubscribe = subscribeStore((store) => {
      events.push(`${store.profile.firstName}:${store.lastVisitedUnitId ?? ""}`);
    });

    loginWithName("Ayşe", "Yılmaz", "saglik-hizmetleri", 10);
    recordUnitVisit("10-saglik-hizmetleri-anatomi-u1");
    await flushAsync(40);

    const fromLocal = readStoreSync();
    const fromIdb = await readStoreFromIndexedDb();

    expect(fromLocal.profile.firstName).toBe("Ayşe");
    expect(fromLocal.profile.lastName).toBe("Yılmaz");
    expect(fromLocal.lastVisitedUnitId).toBe("10-saglik-hizmetleri-anatomi-u1");

    expect(fromIdb).not.toBeNull();
    expect(fromIdb?.profile.firstName).toBe("Ayşe");
    expect(fromIdb?.profile.fieldSlug).toBe("saglik-hizmetleri");
    expect(fromIdb?.lastVisitedUnitId).toBe("10-saglik-hizmetleri-anatomi-u1");
    expect(events.length).toBe(2);

    unsubscribe();
  });

  it("saves and updates unit progress, card notes, bookmarks, and understood state", () => {
    const unitId = "9-elektrik-elektronik-temel-elektrik-u1";

    toggleUnderstoodCard(unitId, 0);
    toggleUnderstoodCard(unitId, 2);
    toggleUnderstoodCard(unitId, 0); // toggle off

    toggleBookmarkCard(unitId, 1);
    toggleBookmarkCard(unitId, 3);
    toggleBookmarkCard(unitId, 1); // toggle off

    saveCardNote(unitId, 0, "  Ohm kanununda birimleri kontrol et!  ");
    saveCardNote(unitId, 1, "Geçici not");
    saveCardNote(unitId, 1, "   "); // whitespace deletes note

    const store = readStoreSync();
    const progress = store.units[unitId];

    expect(progress.understoodCards).toEqual([2]);
    expect(progress.bookmarkedCards).toEqual([3]);
    expect(progress.cardNotes).toEqual({ 0: "Ohm kanununda birimleri kontrol et!" });
  });

  it("persists playlists, exam schedules, mock exams, sprint history, and pomodoro stats", () => {
    const { id: plId } = savePlaylist("Vize Hazırlık", ["u1", "u2", "u1"]);
    savePlaylist("Final Hazırlık", ["u1", "u3"], plId);

    let store = readStoreSync();
    expect(store.playlists).toHaveLength(1);
    expect(store.playlists[0].name).toBe("Final Hazırlık");
    expect(store.playlists[0].unitIds).toEqual(["u1", "u3"]);

    store = deletePlaylist(plId);
    expect(store.playlists).toHaveLength(0);

    store = addExamSchedule({
      title: "1. Dönem 1. Yazılı",
      subjectKey: "9/elektrik-elektronik/temel-elektrik",
      subjectName: "Temel Elektrik",
      grade: 9,
      dateIso: "2026-11-20",
      unitNumbers: [1, 2],
    });
    expect(store.examSchedule).toHaveLength(1);
    const examId = store.examSchedule[0].id;
    store = deleteExamSchedule(examId);
    expect(store.examSchedule).toHaveLength(0);

    recordMockExam({
      subjectKey: "9/elektrik-elektronik/temel-elektrik",
      score: 18,
      total: 20,
      unitNumbers: [1, 2],
    });
    recordSprintResult({
      grade: 9,
      fieldSlug: "elektrik-elektronik",
      score: 140,
      correct: 14,
      total: 15,
      bestStreak: 9,
    });
    recordSprintResult({
      grade: 9,
      fieldSlug: "elektrik-elektronik",
      score: 90,
      correct: 9,
      total: 15,
      bestStreak: 4,
    });
    store = recordPomodoroSession(25);

    expect(store.mockExams).toHaveLength(1);
    expect(store.sprintBestScore).toBe(140);
    expect(store.sprintHistory).toHaveLength(2);
    expect(store.pomodoro.completedSessions).toBe(1);
    expect(store.pomodoro.totalFocusMinutes).toBe(25);
  });

  it("caches units offline in IndexedDB and falls back to offline cache when fetch fails", async () => {
    const unit = createSampleUnit();
    await cacheUnitOffline(unit);

    const single = await getCachedUnitOffline(unit.id);
    expect(single?.title).toBe(unit.title);

    const all = await getAllCachedUnitsOffline();
    expect(Object.keys(all)).toEqual([unit.id]);

    // Simulate manifest fetch succeeding, then unit fetch failing (offline)
    const manifest: Manifest = {
      schemaVersion: "2.0.0",
      scope: "test",
      grades: [
        {
          grade: 9,
          label: "9. Sınıf",
          fields: [
            {
              slug: "elektrik-elektronik",
              name: "Elektrik-Elektronik Teknolojisi",
              subjects: [
                {
                  slug: "temel-elektrik-atolyesi",
                  name: "Temel Elektrik-Elektronik Atölyesi",
                  units: [
                    {
                      id: unit.id,
                      unitNumber: 1,
                      title: unit.title,
                      estimatedMinutes: 25,
                      path: "public/data/9/elektrik-elektronik/temel-elektrik-atolyesi/unite-1.json",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("manifest.json")) {
        return new Response(JSON.stringify(manifest), { status: 200 });
      }
      throw new Error("Network offline");
    });

    const loaded = await loadUnitById(unit.id);
    expect(loaded.id).toBe(unit.id);
    expect(loaded.summaryCards[0].heading).toBe("Ohm Kanunu");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await clearCachedUnitsOffline();
    expect(await getCachedUnitOffline(unit.id)).toBeNull();
  });

  it("calculates daily streaks accurately (today, yesterday grace, gaps, and empty)", () => {
    const dayKey = (offsetDays: number) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + offsetDays);
      return getTodayKey(d);
    };

    expect(calculateDailyStreak({})).toBe(0);
    expect(calculateDailyStreak({ [dayKey(0)]: 2 })).toBe(1);
    expect(
      calculateDailyStreak({
        [dayKey(0)]: 3,
        [dayKey(-1)]: 1,
        [dayKey(-2)]: 4,
      })
    ).toBe(3);

    // No activity today yet, but yesterday & day before active => streak continues
    expect(
      calculateDailyStreak({
        [dayKey(-1)]: 2,
        [dayKey(-2)]: 5,
      })
    ).toBe(2);

    // Gap breaks streak
    expect(
      calculateDailyStreak({
        [dayKey(0)]: 1,
        [dayKey(-2)]: 3,
        [dayKey(-3)]: 2,
      })
    ).toBe(1);

    // Older than yesterday without today/yesterday => 0
    expect(
      calculateDailyStreak({
        [dayKey(-2)]: 5,
        [dayKey(-3)]: 5,
      })
    ).toBe(0);
  });

  it("sanitizes corrupted localStorage data and blocks prototype pollution keys", () => {
    localStorage.setItem(STORAGE_KEY, "{broken-json");
    const fallback = readStoreSync();
    expect(fallback.version).toBe(1);
    expect(fallback.profile.mode).toBe("guest");

    const malicious = JSON.parse(
      '{"units":{"__proto__":{"polluted":true},"constructor":{"bad":1},"ok-u1":{"understoodCards":[0],"masteredFlashcards":[],"matchingCompleted":false,"updatedAt":1}},"dailyActivity":{"__proto__":99,"2026-01-01":3}}'
    );
    const cleaned = sanitizeStore(malicious);
    expect(Object.prototype.hasOwnProperty.call(cleaned.units, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(cleaned.units, "constructor")).toBe(false);
    expect(cleaned.units["ok-u1"]).toBeDefined();
    expect(cleaned.dailyActivity["2026-01-01"]).toBe(3);
  });

  it("stores, filters, updates, validates, and deletes PDFs in IndexedDB", async () => {
    const pdf1 = createSamplePdfFile("elektrik-9.pdf", "EE");
    const pdf2 = createSamplePdfFile("saglik-10.pdf", "SG");

    const meta1 = await savePdfFile(pdf1, 9, "Temel Elektrik", "1. dönem", "elektrik-elektronik");
    const meta2 = await savePdfFile(pdf2, 10, "Anatomi", "Fizyoloji özeti", "saglik-hizmetleri");

    const all = await listStoredPdfs();
    expect(all).toHaveLength(2);

    const filtered = await listStoredPdfs({ grade: 10, fieldSlug: "saglik-hizmetleri" });
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(meta2.id);

    await updatePdfMeta(meta1.id, { note: "Güncellenmiş not" });
    const updatedList = await listStoredPdfs({ grade: 9 });
    expect(updatedList[0].note).toBe("Güncellenmiş not");

    const blob = await getPdfBlob(meta1.id);
    expect(blob).not.toBeNull();
    expect(blob?.size).toBe(meta1.size);

    // Validation checks
    const notPdf = new File([new TextEncoder().encode("plain text")], "fake.pdf");
    if (typeof notPdf.arrayBuffer !== "function") {
      Object.defineProperty(notPdf, "arrayBuffer", {
        value: async () => new TextEncoder().encode("plain text").buffer,
      });
    }
    await expect(savePdfFile(notPdf, 9, "Test", "")).rejects.toThrow("%PDF-");

    const emptyFile = new File([], "empty.pdf");
    await expect(savePdfFile(emptyFile, 9, "Test", "")).rejects.toThrow("Boş PDF");

    const oversized = { size: MAX_PDF_BYTES + 1, name: "huge.pdf" } as File;
    await expect(savePdfFile(oversized, 9, "Test", "")).rejects.toThrow("20 MB");

    await deleteStoredPdf(meta1.id);
    expect(await listStoredPdfs()).toHaveLength(1);
    await clearAllStoredPdfs();
    expect(await listStoredPdfs()).toHaveLength(0);
  });
});
