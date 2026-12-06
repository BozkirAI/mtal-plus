// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  buildCurriculumIndex,
  filterSubjectsByFieldBranchGrade,
  normalizeRawUnit,
} from "../src/lib/data";
import {
  BRANCHES_BY_FIELD,
  getBranchesForField,
  isBranchOptionalForGrade,
  validateOnboardingInput,
} from "../src/lib/landingData";
import {
  exportPortableBackup,
  importPortableBackup,
  loginAsGuest,
  loginWithName,
  readStoreFromIndexedDb,
  readStoreSync,
  setFieldAndGrade,
  setSelectedBranch,
  upgradeGuestToNamed,
} from "../src/lib/storage";
import { MTAL_BRANCHES, type Manifest } from "../src/types/curriculum";
import { createSampleUnit, flushAsync, resetAllTestStorage } from "./setup";

describe("Branch (Alt Dal) Infrastructure & Filtering", () => {
  beforeEach(async () => {
    await resetAllTestStorage();
  });

  it("exposes official MEB branches per field and grade optionality", () => {
    expect(MTAL_BRANCHES.length).toBe(16);
    expect(BRANCHES_BY_FIELD["elektrik-elektronik"]).toHaveLength(10);
    expect(BRANCHES_BY_FIELD["saglik-hizmetleri"]).toHaveLength(3);
    expect(BRANCHES_BY_FIELD["muhasebe-finansman"]).toHaveLength(3);
    expect(BRANCHES_BY_FIELD.ortak).toEqual([]);

    expect(getBranchesForField("saglik-hizmetleri").map((b) => b.slug)).toEqual([
      "hemsire-yardimciligi",
      "ebe-yardimciligi",
      "saglik-bakim-teknisyenligi",
    ]);

    expect(isBranchOptionalForGrade(9)).toBe(true);
    expect(isBranchOptionalForGrade(10)).toBe(false);
    expect(isBranchOptionalForGrade(11)).toBe(false);
    expect(isBranchOptionalForGrade(12)).toBe(false);
  });

  it("validates branchSlug against the selected field in validateOnboardingInput", () => {
    const validBranch = validateOnboardingInput({
      mode: "named",
      firstName: "Ali",
      fieldSlug: "elektrik-elektronik",
      branchSlug: "  otomasyon-sistemleri ",
      grade: 11,
    });
    expect(validBranch.valid).toBe(true);
    expect(validBranch.normalized?.branchSlug).toBe("otomasyon-sistemleri");

    const mismatchedBranch = validateOnboardingInput({
      mode: "named",
      firstName: "Ali",
      fieldSlug: "saglik-hizmetleri",
      branchSlug: "otomasyon-sistemleri",
      grade: 11,
    });
    expect(mismatchedBranch.valid).toBe(false);
    expect(mismatchedBranch.errors[0]).toContain("alt dal");

    const optionalGrade9 = validateOnboardingInput({
      mode: "guest",
      fieldSlug: "muhasebe-finansman",
      grade: 9,
    });
    expect(optionalGrade9.valid).toBe(true);
    expect(optionalGrade9.normalized?.branchSlug).toBeUndefined();
  });

  it("persists selectedBranch and profile.branch across login, switching, IndexedDB, and backup round-trip", async () => {
    const guest = loginAsGuest("elektrik-elektronik", 10, "asansor-sistemleri");
    expect(guest.selectedBranch).toBe("asansor-sistemleri");
    expect(guest.profile.branch).toBe("asansor-sistemleri");

    const upgraded = upgradeGuestToNamed("Berk", "Öztürk");
    expect(upgraded.profile.branch).toBe("asansor-sistemleri");
    expect(upgraded.selectedBranch).toBe("asansor-sistemleri");

    // Staying in same field preserves branch unless overridden
    const nextGrade = setFieldAndGrade("elektrik-elektronik", 11);
    expect(nextGrade.selectedBranch).toBe("asansor-sistemleri");
    expect(nextGrade.profile.branch).toBe("asansor-sistemleri");

    // Explicit branch change
    const updatedBranch = setSelectedBranch("otomasyon-sistemleri");
    expect(updatedBranch.selectedBranch).toBe("otomasyon-sistemleri");
    expect(updatedBranch.profile.branch).toBe("otomasyon-sistemleri");

    await flushAsync(40);
    const idbStore = await readStoreFromIndexedDb();
    expect(idbStore?.selectedBranch).toBe("otomasyon-sistemleri");
    expect(idbStore?.profile.branch).toBe("otomasyon-sistemleri");

    // Switching to another field without specifying branch clears stale branch
    const switchedField = setFieldAndGrade("saglik-hizmetleri", 11);
    expect(switchedField.selectedBranch).toBeUndefined();
    expect(switchedField.profile.branch).toBeUndefined();

    // Named login with branch and portable backup round-trip
    loginWithName("Ece", "Kılıç", "muhasebe-finansman", 11, "Kocaeli MTAL", "dis-ticaret-ofis-hizmetleri");
    const bundle = await exportPortableBackup({ includeCachedUnits: false, includePdfs: false });
    expect(bundle.store.selectedBranch).toBe("dis-ticaret-ofis-hizmetleri");
    expect(bundle.store.profile.branch).toBe("dis-ticaret-ofis-hizmetleri");

    await resetAllTestStorage();
    const res = await importPortableBackup(JSON.stringify(bundle), "replace");
    expect(res.ok).toBe(true);
    const restored = readStoreSync();
    expect(restored.selectedBranch).toBe("dis-ticaret-ofis-hizmetleri");
    expect(restored.profile.branch).toBe("dis-ticaret-ofis-hizmetleri");
  });

  it("filters subjects by field, grade, and branch while always including ortak and field-common courses", () => {
    const manifest: Manifest = {
      schemaVersion: "2.0.0",
      scope: "test",
      grades: [
        {
          grade: 11,
          label: "11. Sınıf",
          fields: [
            {
              slug: "ortak",
              name: "Ortak Dersler",
              subjects: [
                {
                  slug: "ortak-etik",
                  name: "Mesleki Etik",
                  units: [
                    {
                      id: "11-ortak-etik-u1",
                      unitNumber: 1,
                      title: "Etik İlkeler",
                      estimatedMinutes: 20,
                      path: "public/data/11/ortak/ortak-etik/unite-1.json",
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
                  slug: "alan-ortak-ders",
                  name: "Endüstriyel Elektronik",
                  branches: [],
                  units: [
                    {
                      id: "11-ee-end-u1",
                      unitNumber: 1,
                      title: "Güç Elektroniği",
                      estimatedMinutes: 30,
                      path: "public/data/11/elektrik-elektronik/alan-ortak-ders/unite-1.json",
                    },
                  ],
                },
                {
                  slug: "otomasyon-atolyesi",
                  name: "Otomasyon Atölyesi",
                  branches: ["otomasyon-sistemleri", "endustriyel-bakim-onarim"],
                  units: [
                    {
                      id: "11-ee-otom-u1",
                      unitNumber: 1,
                      title: "PLC Programlama",
                      estimatedMinutes: 35,
                      path: "public/data/11/elektrik-elektronik/otomasyon-atolyesi/unite-1.json",
                    },
                  ],
                },
                {
                  slug: "yg-sistemleri",
                  name: "Yüksek Gerilim Sistemleri",
                  branches: ["yuksek-gerilim-sistemleri", "elektrik-tesisatlari-ve-dagitim"],
                  units: [
                    {
                      id: "11-ee-yg-u1",
                      unitNumber: 1,
                      title: "Trafo Merkezleri",
                      estimatedMinutes: 35,
                      path: "public/data/11/elektrik-elektronik/yg-sistemleri/unite-1.json",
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

    // Selected branch = otomasyon-sistemleri -> gets ortak + field-common + otomasyon-atolyesi
    const otomSubjects = filterSubjectsByFieldBranchGrade(
      index,
      "elektrik-elektronik",
      11,
      "otomasyon-sistemleri"
    );
    expect(otomSubjects.map((s) => s.subjectSlug).sort()).toEqual([
      "alan-ortak-ders",
      "ortak-etik",
      "otomasyon-atolyesi",
    ]);

    // No branch selected -> gets all field subjects + ortak
    const allEe11 = filterSubjectsByFieldBranchGrade(index, "elektrik-elektronik", 11);
    expect(allEe11.map((s) => s.subjectSlug).sort()).toEqual([
      "alan-ortak-ders",
      "ortak-etik",
      "otomasyon-atolyesi",
      "yg-sistemleri",
    ]);

    // RawUnit normalization preserves branches
    const normWithBranch = normalizeRawUnit(
      createSampleUnit({ branches: ["otomasyon-sistemleri"] })
    );
    expect(normWithBranch.branches).toEqual(["otomasyon-sistemleri"]);
  });
});
