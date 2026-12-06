import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const MANIFEST_REL_PATH = "public/data/manifest.json";
const GRADE_DIRS = ["9", "10", "11", "12"];
const VALID_FIELDS = new Set([
  "saglik-hizmetleri",
  "elektrik-elektronik",
  "muhasebe-finansman",
  "bilisim",
  "ortak",
]);

function parseArgs(argv) {
  let fieldFilter = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--field" && argv[i + 1]) {
      fieldFilter = argv[i + 1].trim();
      i += 1;
    } else if (argv[i].startsWith("--field=")) {
      fieldFilter = argv[i].slice("--field=".length).trim();
    }
  }
  return { fieldFilter };
}

function readUtf8Json(absPath) {
  const buf = fs.readFileSync(absPath);
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    throw new Error("UTF-8 BOM içeriyor (BOM'suz UTF-8 olmalı)");
  }
  const text = buf.toString("utf8");
  if (text.includes("\uFFFD")) {
    throw new Error("Bozuk UTF-8 karakteri (\\uFFFD) içeriyor");
  }
  return { data: JSON.parse(text), bytes: buf.length };
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function collectJsonFiles(fieldFilter) {
  const found = [];
  for (const g of GRADE_DIRS) {
    const gDir = path.join(ROOT_DIR, "public", "data", g);
    if (!fs.existsSync(gDir)) continue;
    const fields = fs.readdirSync(gDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const f of fields) {
      if (fieldFilter && f.name !== fieldFilter) continue;
      const fDir = path.join(gDir, f.name);
      const subjects = fs.readdirSync(fDir, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const s of subjects) {
        const sDir = path.join(fDir, s.name);
        const files = fs.readdirSync(sDir, { withFileTypes: true });
        for (const file of files) {
          if (file.isFile() && file.name.endsWith(".json")) {
            found.push(`public/data/${g}/${f.name}/${s.name}/${file.name}`);
          }
        }
      }
    }
  }
  return found.sort();
}

function checkHygiene() {
  const errors = [];
  const publicDir = path.join(ROOT_DIR, "public");
  if (!fs.existsSync(publicDir)) return errors;

  const stack = [publicDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".pdf")) {
        errors.push(`public/ altında PDF dosyası bulunmamalı: ${path.relative(ROOT_DIR, full)}`);
      }
    }
  }
  return errors;
}

function validateManifest(manifest, fieldFilter) {
  const errors = [];
  const entries = [];
  const seenUnitIds = new Set();

  if (!manifest || typeof manifest !== "object") {
    return { errors: ["manifest.json geçerli bir nesne değil"], entries };
  }
  if (!isNonEmptyString(manifest.schemaVersion)) {
    errors.push("manifest.schemaVersion eksik");
  }
  if (!Array.isArray(manifest.grades)) {
    errors.push("manifest.grades dizi olmalı");
    return { errors, entries };
  }

  for (const gradeEntry of manifest.grades) {
    if (![9, 10, 11, 12].includes(gradeEntry.grade)) {
      errors.push(`Geçersiz sınıf numarası: ${gradeEntry.grade}`);
    }
    if (!Array.isArray(gradeEntry.fields)) {
      errors.push(`${gradeEntry.grade}. sınıf fields dizisi eksik`);
      continue;
    }
    for (const fieldEntry of gradeEntry.fields) {
      if (fieldFilter && fieldEntry.slug !== fieldFilter) continue;
      if (!VALID_FIELDS.has(fieldEntry.slug)) {
        errors.push(`Tanımsız alan slug'ı: ${fieldEntry.slug}`);
      }
      if (!Array.isArray(fieldEntry.subjects)) {
        errors.push(`${fieldEntry.slug} subjects dizisi eksik`);
        continue;
      }
      for (const subjectEntry of fieldEntry.subjects) {
        if (!Array.isArray(subjectEntry.units)) {
          errors.push(`${subjectEntry.slug} units dizisi eksik`);
          continue;
        }
        for (const unitMeta of subjectEntry.units) {
          if (!isNonEmptyString(unitMeta.id)) {
            errors.push(`Manifest ünite id eksik (${subjectEntry.slug})`);
          } else if (seenUnitIds.has(unitMeta.id)) {
            errors.push(`Yinelenen manifest ünite id: ${unitMeta.id}`);
          } else {
            seenUnitIds.add(unitMeta.id);
          }
          if (!isNonEmptyString(unitMeta.path)) {
            errors.push(`Manifest ünite path eksik (${unitMeta.id})`);
          } else {
            entries.push({
              grade: gradeEntry.grade,
              fieldSlug: fieldEntry.slug,
              subjectSlug: subjectEntry.slug,
              unit: unitMeta,
            });
          }
        }
      }
    }
  }

  return { errors, entries };
}

function validateUnitFile(relPath, expectedMeta, seenFileUnitIds) {
  const absPath = path.resolve(ROOT_DIR, relPath);
  const errors = [];
  const warnings = [];
  let bytes = 0;
  let cardCount = 0;
  let questionCount = 0;

  if (!fs.existsSync(absPath)) {
    return { path: relPath, bytes: 0, cardCount: 0, questionCount: 0, errors: ["Dosya bulunamadı"], warnings };
  }

  let unit;
  try {
    ({ data: unit, bytes } = readUtf8Json(absPath));
  } catch (err) {
    return { path: relPath, bytes: 0, cardCount: 0, questionCount: 0, errors: [err.message], warnings };
  }

  if (!isNonEmptyString(unit.id)) {
    errors.push("id zorunlu");
  } else if (seenFileUnitIds.has(unit.id)) {
    errors.push(`Yinelenen ünite id: ${unit.id}`);
  } else {
    seenFileUnitIds.add(unit.id);
  }

  if (expectedMeta && unit.id !== expectedMeta.unit.id) {
    errors.push(`Manifest id (${expectedMeta.unit.id}) ile dosya id (${unit.id}) uyuşmuyor`);
  }

  if (![9, 10, 11, 12].includes(unit.grade)) {
    errors.push(`Geçersiz grade: ${unit.grade}`);
  }
  if (!isNonEmptyString(unit.field) || !VALID_FIELDS.has(unit.field)) {
    errors.push(`Geçersiz veya eksik field: ${unit.field}`);
  }
  if (!isNonEmptyString(unit.subject)) {
    errors.push("subject zorunlu");
  }
  if (typeof unit.unitNumber !== "number" || unit.unitNumber < 1) {
    errors.push("unitNumber >= 1 sayı olmalı");
  }
  if (!isNonEmptyString(unit.title)) {
    errors.push("title zorunlu");
  }
  if (typeof unit.estimatedMinutes !== "number" || unit.estimatedMinutes < 1) {
    errors.push("estimatedMinutes >= 1 sayı olmalı");
  }
  if (unit.branches !== undefined) {
    if (!Array.isArray(unit.branches) || unit.branches.some((b) => !isNonEmptyString(b))) {
      errors.push("branches tanımlıysa boş olmayan string dizisi olmalı");
    }
  }

  if (!Array.isArray(unit.summaryCards) || unit.summaryCards.length === 0) {
    errors.push("summaryCards en az 1 kart içermeli");
  } else {
    cardCount = unit.summaryCards.length;
    unit.summaryCards.forEach((c, idx) => {
      if (!isNonEmptyString(c?.heading)) errors.push(`summaryCards[${idx}].heading eksik`);
      if (!isNonEmptyString(c?.coreIdea)) errors.push(`summaryCards[${idx}].coreIdea eksik`);
      if (!isNonEmptyString(c?.examTip)) errors.push(`summaryCards[${idx}].examTip eksik`);
    });
  }

  if (!Array.isArray(unit.quickCheck) || unit.quickCheck.length === 0) {
    errors.push("quickCheck en az 1 soru içermeli");
  } else {
    questionCount = unit.quickCheck.length;
    unit.quickCheck.forEach((q, idx) => {
      if (!isNonEmptyString(q?.question)) errors.push(`quickCheck[${idx}].question eksik`);
      if (!Array.isArray(q?.options) || q.options.length !== 4 || q.options.some((o) => !isNonEmptyString(o))) {
        errors.push(`quickCheck[${idx}].options tam 4 dolu seçenek içermeli`);
      }
      if (![0, 1, 2, 3].includes(q?.correctIndex)) {
        errors.push(`quickCheck[${idx}].correctIndex 0..3 arasında olmalı`);
      }
      if (!isNonEmptyString(q?.explanation)) {
        errors.push(`quickCheck[${idx}].explanation eksik`);
      }
    });
  }

  if (Array.isArray(unit.trueFalse)) {
    unit.trueFalse.forEach((tf, idx) => {
      if (!isNonEmptyString(tf?.statement)) errors.push(`trueFalse[${idx}].statement eksik`);
      if (typeof tf?.isTrue !== "boolean") errors.push(`trueFalse[${idx}].isTrue boolean olmalı`);
      if (!isNonEmptyString(tf?.explanation)) errors.push(`trueFalse[${idx}].explanation eksik`);
    });
  } else {
    warnings.push("trueFalse etkinliği eklenmemiş");
  }

  if (Array.isArray(unit.fillBlanks)) {
    unit.fillBlanks.forEach((fb, idx) => {
      if (!isNonEmptyString(fb?.prompt)) errors.push(`fillBlanks[${idx}].prompt eksik`);
      if (!isNonEmptyString(fb?.answer)) errors.push(`fillBlanks[${idx}].answer eksik`);
    });
  }

  if (Array.isArray(unit.matchingPairs)) {
    unit.matchingPairs.forEach((mp, idx) => {
      if (!isNonEmptyString(mp?.left) || !isNonEmptyString(mp?.right)) {
        errors.push(`matchingPairs[${idx}] left ve right dolu olmalı`);
      }
    });
  }

  if (Array.isArray(unit.flashcards)) {
    unit.flashcards.forEach((fc, idx) => {
      if (!isNonEmptyString(fc?.front) || !isNonEmptyString(fc?.back)) {
        errors.push(`flashcards[${idx}] front ve back dolu olmalı`);
      }
    });
  }

  if (Array.isArray(unit.ordering)) {
    unit.ordering.forEach((ord, idx) => {
      if (!isNonEmptyString(ord?.prompt)) errors.push(`ordering[${idx}].prompt eksik`);
      if (!Array.isArray(ord?.items) || ord.items.length < 2) {
        errors.push(`ordering[${idx}].items en az 2 adım içermeli`);
      }
    });
  }

  if (Array.isArray(unit.caseStudies)) {
    unit.caseStudies.forEach((cs, idx) => {
      if (!isNonEmptyString(cs?.title) || !isNonEmptyString(cs?.scenario) || !isNonEmptyString(cs?.question)) {
        errors.push(`caseStudies[${idx}] title, scenario ve question zorunlu`);
      }
      if (!Array.isArray(cs?.options) || cs.options.length !== 4) {
        errors.push(`caseStudies[${idx}].options tam 4 seçenek olmalı`);
      }
      if (![0, 1, 2, 3].includes(cs?.correctIndex)) {
        errors.push(`caseStudies[${idx}].correctIndex 0..3 arasında olmalı`);
      }
      if (!isNonEmptyString(cs?.explanation)) {
        errors.push(`caseStudies[${idx}].explanation eksik`);
      }
    });
  }

  if (Array.isArray(unit.glossaryTerms)) {
    unit.glossaryTerms.forEach((gt, idx) => {
      if (!isNonEmptyString(gt?.term) || !isNonEmptyString(gt?.definition)) {
        errors.push(`glossaryTerms[${idx}] term ve definition zorunlu`);
      }
    });
  }

  return { path: relPath, bytes, cardCount, questionCount, errors, warnings };
}

function main() {
  const { fieldFilter } = parseArgs(process.argv.slice(2));
  const hygieneErrors = checkHygiene();
  for (const err of hygieneErrors) {
    console.error(`[HYGIENE FAIL] ${err}`);
  }

  const manifestAbs = path.resolve(ROOT_DIR, MANIFEST_REL_PATH);
  if (!fs.existsSync(manifestAbs)) {
    console.error(`[FAIL] ${MANIFEST_REL_PATH} bulunamadı.`);
    process.exit(1);
  }

  let manifestData;
  try {
    ({ data: manifestData } = readUtf8Json(manifestAbs));
  } catch (err) {
    console.error(`[FAIL] ${MANIFEST_REL_PATH}: ${err.message}`);
    process.exit(1);
  }

  const { errors: manifestErrors, entries } = validateManifest(manifestData, fieldFilter);
  for (const err of manifestErrors) {
    console.error(`[MANIFEST FAIL] ${err}`);
  }

  const diskFiles = collectJsonFiles(fieldFilter);
  const manifestPathMap = new Map(entries.map((e) => [e.unit.path, e]));
  const seenFileUnitIds = new Set();

  // Validate all manifest entries + any disk files (even before build:manifest is re-run when --field is used)
  const pathsToValidate = Array.from(new Set([...entries.map((e) => e.unit.path), ...diskFiles])).sort();
  const orphanFiles = fieldFilter ? [] : diskFiles.filter((p) => !manifestPathMap.has(p));

  for (const orphan of orphanFiles) {
    console.error(`[ORPHAN FAIL] Manifestte olmayan JSON: ${orphan} (npm run build:manifest çalıştırın)`);
  }

  const results = pathsToValidate.map((p) =>
    validateUnitFile(p, manifestPathMap.get(p), seenFileUnitIds)
  );

  let pass = 0;
  let fail = 0;
  let warn = 0;
  for (const r of results) {
    if (r.errors.length === 0) {
      pass += 1;
      console.log(`[PASS] ${r.path} | ${(r.bytes / 1024).toFixed(1)} KB | kart=${r.cardCount} | soru=${r.questionCount}`);
    } else {
      fail += 1;
      console.error(`[FAIL] ${r.path}`);
      for (const e of r.errors) console.error(`  [ERR]  ${e}`);
    }
    warn += r.warnings.length;
    for (const w of r.warnings) console.warn(`  [WARN] ${w}`);
  }

  const totalErrors =
    hygieneErrors.length +
    manifestErrors.length +
    orphanFiles.length +
    results.reduce((acc, r) => acc + r.errors.length, 0);

  console.log("---");
  console.log(
    `Özet${fieldFilter ? ` (${fieldFilter})` : ""}: toplam=${results.length}, PASS=${pass}, FAIL=${fail}, uyarı=${warn}, hata=${totalErrors}`
  );

  process.exit(totalErrors === 0 ? 0 : 1);
}

main();
