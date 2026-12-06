import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const MANIFEST_PATH = path.join(ROOT_DIR, "public", "data", "manifest.json");
const OUTPUT_PATH = path.join(ROOT_DIR, "public", "glossary.json");

function getTurkishLetter(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^[^A-Za-zÇĞİÖŞÜçğıöşü0-9]+/, "");
  if (!cleaned) return "#";
  const first = cleaned[0].toLocaleUpperCase("tr-TR");
  if (/^[A-ZÇĞİÖŞÜ]$/.test(first)) return first;
  return "#";
}

function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error("[FAIL] public/data/manifest.json bulunamadı.");
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const entries = [];
  const seenKeys = new Set();

  for (const gradeEntry of manifest.grades || []) {
    for (const field of gradeEntry.fields || []) {
      for (const subject of field.subjects || []) {
        for (const unitRef of subject.units || []) {
          const absPath = path.resolve(ROOT_DIR, unitRef.path);
          if (!fs.existsSync(absPath)) continue;
          const unit = JSON.parse(fs.readFileSync(absPath, "utf8"));

          if (Array.isArray(unit.glossaryTerms)) {
            for (const gt of unit.glossaryTerms) {
              const term = String(gt?.term || "").trim();
              const definition = String(gt?.definition || "").trim();
              if (!term || !definition) continue;
              const dedupeKey = `${unit.id}::${term.toLocaleLowerCase("tr-TR")}`;
              if (seenKeys.has(dedupeKey)) continue;
              seenKeys.add(dedupeKey);

              entries.push({
                term,
                definition,
                ...(gt.note ? { note: String(gt.note).trim() } : {}),
                letter: getTurkishLetter(term),
                grade: gradeEntry.grade,
                field: field.name,
                fieldSlug: field.slug,
                subject: subject.name,
                subjectSlug: subject.slug,
                unitId: unit.id,
                unitNumber: unit.unitNumber,
                unitTitle: unit.title,
              });
            }
          }

          if (Array.isArray(unit.summaryCards)) {
            unit.summaryCards.forEach((card, cardIndex) => {
              const term = String(card?.heading || "").trim();
              const definition = String(card?.coreIdea || "").trim();
              if (!term || !definition) return;
              const dedupeKey = `${unit.id}::${term.toLocaleLowerCase("tr-TR")}`;
              if (seenKeys.has(dedupeKey)) return;
              seenKeys.add(dedupeKey);

              entries.push({
                term,
                definition,
                letter: getTurkishLetter(term),
                grade: gradeEntry.grade,
                field: field.name,
                fieldSlug: field.slug,
                subject: subject.name,
                subjectSlug: subject.slug,
                unitId: unit.id,
                unitNumber: unit.unitNumber,
                unitTitle: unit.title,
                cardIndex,
              });
            });
          }
        }
      }
    }
  }

  entries.sort((a, b) => a.term.localeCompare(b.term, "tr-TR"));

  const payload = {
    generatedAt: new Date().toISOString(),
    count: entries.length,
    entries,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload), "utf8");
  const bytes = fs.statSync(OUTPUT_PATH).size;
  console.log(
    `[OK] public/glossary.json üretildi | ${entries.length} kavram | ${(bytes / 1024).toFixed(1)} KB`
  );
}

main();
