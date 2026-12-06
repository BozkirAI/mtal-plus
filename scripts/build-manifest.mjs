import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "public", "data");
const MANIFEST_PATH = path.join(DATA_DIR, "manifest.json");

const GRADE_LABELS = {
  9: "9. Sınıf",
  10: "10. Sınıf",
  11: "11. Sınıf",
  12: "12. Sınıf",
};

const FIELD_NAMES = {
  "saglik-hizmetleri": "Sağlık Hizmetleri",
  "elektrik-elektronik": "Elektrik-Elektronik Teknolojisi",
  "muhasebe-finansman": "Muhasebe ve Finansman",
  bilisim: "Bilişim Teknolojileri",
  ortak: "Ortak Dersler",
};

function slugToTitle(slug) {
  return slug
    .split("-")
    .map((w) => (w ? w[0].toLocaleUpperCase("tr-TR") + w.slice(1) : ""))
    .join(" ");
}

function main() {
  const grades = [];

  for (const gradeNum of [9, 10, 11, 12]) {
    const gradeDir = path.join(DATA_DIR, String(gradeNum));
    const fields = [];

    if (fs.existsSync(gradeDir) && fs.statSync(gradeDir).isDirectory()) {
      const fieldDirs = fs
        .readdirSync(gradeDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

      for (const fieldSlug of fieldDirs) {
        const fieldDir = path.join(gradeDir, fieldSlug);
        const subjectDirs = fs
          .readdirSync(fieldDir, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
          .sort();

        const subjects = [];
        let resolvedFieldName = FIELD_NAMES[fieldSlug] || slugToTitle(fieldSlug);

        for (const subjectSlug of subjectDirs) {
          const subjectDir = path.join(fieldDir, subjectSlug);
          const unitFiles = fs
            .readdirSync(subjectDir, { withFileTypes: true })
            .filter((f) => f.isFile() && f.name.endsWith(".json"))
            .map((f) => f.name)
            .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

          const units = [];
          let resolvedSubjectName = slugToTitle(subjectSlug);

          for (const fileName of unitFiles) {
            const absPath = path.join(subjectDir, fileName);
            const relPath = `public/data/${gradeNum}/${fieldSlug}/${subjectSlug}/${fileName}`;
            try {
              const raw = JSON.parse(fs.readFileSync(absPath, "utf8"));
              if (typeof raw.fieldName === "string" && raw.fieldName.trim()) {
                resolvedFieldName = raw.fieldName.trim();
              }
              if (typeof raw.subject === "string" && raw.subject.trim()) {
                resolvedSubjectName = raw.subject.trim();
              }
              units.push({
                id: String(raw.id || `${gradeNum}-${fieldSlug}-${subjectSlug}-${fileName.replace(/\.json$/, "")}`),
                unitNumber: Number(raw.unitNumber) || units.length + 1,
                title: String(raw.title || fileName.replace(/\.json$/, "")),
                estimatedMinutes: Number(raw.estimatedMinutes) || 20,
                path: relPath,
              });
            } catch (err) {
              console.warn(`[WARN] ${relPath} okunamadı: ${err.message}`);
            }
          }

          if (units.length > 0) {
            units.sort((a, b) => a.unitNumber - b.unitNumber);
            subjects.push({
              slug: subjectSlug,
              name: resolvedSubjectName,
              units,
            });
          }
        }

        if (subjects.length > 0) {
          fields.push({
            slug: fieldSlug,
            name: resolvedFieldName,
            subjects,
          });
        }
      }
    }

    grades.push({
      grade: gradeNum,
      label: GRADE_LABELS[gradeNum],
      fields,
    });
  }

  const manifest = {
    schemaVersion: "2.0.0",
    scope:
      "MTAL 9-12 Çoklu Alan (Sağlık Hizmetleri, Elektrik-Elektronik Teknolojisi, Muhasebe ve Finansman, Bilişim, Ortak)",
    generatedAt: new Date().toISOString(),
    grades,
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  const totalUnits = grades.reduce(
    (sum, g) =>
      sum +
      g.fields.reduce(
        (fsSum, f) => fsSum + f.subjects.reduce((sSum, s) => sSum + s.units.length, 0),
        0
      ),
    0
  );
  console.log(`[OK] public/data/manifest.json güncellendi | ${totalUnits} ünite indekslendi`);
}

main();
