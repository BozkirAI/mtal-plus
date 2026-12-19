import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SITE_ORIGIN = "https://plus.bozkiredu.org";
const TODAY = new Date().toISOString().slice(0, 10);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const manifestPath = join(process.cwd(), "public", "data", "manifest.json");
const distDir = join(process.cwd(), "dist");
const distIndexPath = join(distDir, "index.html");

const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
const templateHtml = readFileSync(distIndexPath, "utf-8");

const sitemapEntries = [
  { loc: `${SITE_ORIGIN}/`, changefreq: "weekly", priority: "1.0" },
  { loc: `${SITE_ORIGIN}/elektrik-elektronik/`, changefreq: "weekly", priority: "0.9" },
  { loc: `${SITE_ORIGIN}/saglik-hizmetleri/`, changefreq: "weekly", priority: "0.9" },
  { loc: `${SITE_ORIGIN}/muhasebe-finansman/`, changefreq: "weekly", priority: "0.9" },
  { loc: `${SITE_ORIGIN}/?sayfa=sozluk`, changefreq: "monthly", priority: "0.8" },
  { loc: `${SITE_ORIGIN}/?sayfa=referans`, changefreq: "monthly", priority: "0.8" },
];

const FIELD_NAMES = {
  "elektrik-elektronik": "Elektrik-Elektronik Teknolojisi",
  "saglik-hizmetleri": "Sağlık Hizmetleri",
  "muhasebe-finansman": "Muhasebe ve Finansman",
  ortak: "Ortak Alan Dersleri",
};

const coursesByField = new Map();
let generatedCourseCount = 0;

function writeCourseHtml({ relUrl, title, description, mainHtml }) {
  const canonicalUrl = `${SITE_ORIGIN}${relUrl}`;
  let html = templateHtml;

  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );

  // Replace root pre-render <main> content with course-specific semantic HTML
  html = html.replace(
    /<div id="app"[^>]*>[\s\S]*?<\/div>\s*<script type="module"/,
    `<div id="app" data-shell="bozkiredu-mtal-plus">\n      ${mainHtml}\n    </div>\n    <script type="module"`
  );

  const cleanRel = relUrl.replace(/^\/+|\/+$/g, "");
  const outDir = join(distDir, cleanRel);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "index.html"), html, "utf-8");
}

for (const gradeEntry of manifest.grades) {
  for (const fieldEntry of gradeEntry.fields) {
    if (!coursesByField.has(fieldEntry.slug)) {
      coursesByField.set(fieldEntry.slug, []);
    }

    for (const subj of fieldEntry.subjects) {
      const unitTitlesPreview = subj.units
        .slice(0, 5)
        .map((u) => `${u.unitNumber}. ${u.title}`)
        .join(", ");
      const unitNamesDesc =
        subj.units.length > 5 ? `${unitTitlesPreview} ve diğer üniteler` : unitTitlesPreview;

      const relUrl = `/${fieldEntry.slug}/${gradeEntry.grade}/${subj.slug}/`;
      const title = `${gradeEntry.grade}. Sınıf ${subj.name} Çalışma Özetleri ve Test | BozkırEdu`;
      const description = `${gradeEntry.grade}. sınıf ${fieldEntry.name} ${subj.name} bağımsız çalışma özetleri (${subj.units.length} ünite): ${unitNamesDesc}. Ücretsiz konu anlatımı, bilgi kartları ve testler. MEB ile bağlantılı değildir.`;

      const unitListItems = subj.units
        .map(
          (u) =>
            `<li><a href="/?unite=${encodeURIComponent(u.id)}">Ünite ${u.unitNumber}: ${escapeHtml(u.title)}</a> (~${u.estimatedMinutes} dk)</li>`
        )
        .join("\n          ");

      const mainHtml = `<main style="max-width:760px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;font-size:16px;line-height:1.6;color:#0a0a0a">
        <p style="font-size:14px;color:#525252;margin:0 0 8px"><a href="/">BozkırEdu MTAL+</a> / <a href="/${fieldEntry.slug}/">${escapeHtml(fieldEntry.name)}</a> / ${gradeEntry.grade}. Sınıf</p>
        <h1 style="font-size:32px;line-height:1.15;margin:0 0 12px">${gradeEntry.grade}. Sınıf ${escapeHtml(subj.name)} Çalışma Özetleri ve Testler</h1>
        <p style="font-size:16px;margin:0 0 16px">${escapeHtml(description)}</p>
        <h2 style="font-size:22px;line-height:1.25;margin:24px 0 8px">Ünite Listesi (${subj.units.length} Ünite)</h2>
        <ol style="padding-left:20px">${unitListItems}</ol>
        <p style="font-size:14px;color:#525252;border-top:1px solid #e5e5e5;padding-top:16px;margin-top:24px">BozkırEdu MTAL+, T.C. Millî Eğitim Bakanlığı (MEB) veya herhangi bir resmi kurum ile bağlantılı değildir; 5580 sayılı Kanun kapsamında özel öğretim kurumu değildir. Telifli MEB ders kitaplarının kopyasını değil, 2026 mesleki eğitim öğretim programlarıyla uyumlu özgün çalışma özetleri ve alıştırmalar sunar. Ücretsiz, reklamsız ve MIT lisanslıdır; tüm veriler yalnızca cihazınızda (localStorage / IndexedDB) saklanır (0 KB dış veri çıkışı). <a href="https://bozkiredu.org">bozkiredu.org</a></p>
      </main>`;

      writeCourseHtml({ relUrl, title, description, mainHtml });
      sitemapEntries.push({
        loc: `${SITE_ORIGIN}${relUrl}`,
        changefreq: "monthly",
        priority: "0.75",
      });
      coursesByField.get(fieldEntry.slug).push({
        grade: gradeEntry.grade,
        name: subj.name,
        relUrl,
        unitCount: subj.units.length,
      });
      generatedCourseCount++;
    }
  }
}

// Generate 3 main field hub HTML pages
for (const slug of ["elektrik-elektronik", "saglik-hizmetleri", "muhasebe-finansman"]) {
  const list = coursesByField.get(slug) ?? [];
  const fieldTitle = FIELD_NAMES[slug];
  const relUrl = `/${slug}/`;
  const title = `${fieldTitle} (9–12. Sınıf) MTAL Çalışma Özetleri ve Testler | BozkırEdu`;
  const description = `${fieldTitle} alanı 9, 10, 11 ve 12. sınıf için ${list.length} ders modülüyle uyumlu bağımsız çalışma özetleri: ücretsiz ünite özetleri, terim sözlüğü, simülatörler ve testler. MEB ile bağlantılı değildir.`;

  const listItems = list
    .map(
      (c) =>
        `<li><a href="${c.relUrl}">${c.grade}. Sınıf — ${escapeHtml(c.name)}</a> (${c.unitCount} ünite)</li>`
    )
    .join("\n          ");

  const mainHtml = `<main style="max-width:760px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;font-size:16px;line-height:1.6;color:#0a0a0a">
        <p style="font-size:14px;color:#525252;margin:0 0 8px"><a href="/">BozkırEdu MTAL+</a> / ${escapeHtml(fieldTitle)}</p>
        <h1 style="font-size:32px;line-height:1.15;margin:0 0 12px">${escapeHtml(fieldTitle)} Çalışma Özetleri ve Üniteler</h1>
        <p style="font-size:16px;margin:0 0 16px">${escapeHtml(description)}</p>
        <h2 style="font-size:22px;line-height:1.25;margin:24px 0 8px">Tüm Sınıflar (${list.length} Ders Modülü)</h2>
        <ul style="padding-left:20px">${listItems}</ul>
        <p style="font-size:14px;color:#525252;border-top:1px solid #e5e5e5;padding-top:16px;margin-top:24px">BozkırEdu MTAL+, T.C. Millî Eğitim Bakanlığı (MEB) veya herhangi bir resmi kurum ile bağlantılı değildir; 5580 sayılı Kanun kapsamında özel öğretim kurumu değildir. Telifli MEB ders kitaplarının kopyasını değil, 2026 mesleki eğitim öğretim programlarıyla uyumlu özgün çalışma özetleri ve alıştırmalar sunar. Ücretsiz, reklamsız ve MIT lisanslıdır; tüm veriler yalnızca cihazınızda (localStorage / IndexedDB) saklanır (0 KB dış veri çıkışı). <a href="https://bozkiredu.org">bozkiredu.org</a></p>
      </main>`;

  writeCourseHtml({ relUrl, title, description, mainHtml });
}

// Build complete XML sitemap (99+ URLs) and write both dist/sitemap.xml & public/sitemap.xml
const xmlLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
];
for (const entry of sitemapEntries) {
  xmlLines.push("  <url>");
  xmlLines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
  xmlLines.push(`    <lastmod>${TODAY}</lastmod>`);
  xmlLines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
  xmlLines.push(`    <priority>${entry.priority}</priority>`);
  xmlLines.push("  </url>");
}
xmlLines.push("</urlset>");
const sitemapXml = `${xmlLines.join("\n")}\n`;

writeFileSync(join(distDir, "sitemap.xml"), sitemapXml, "utf-8");
writeFileSync(join(process.cwd(), "public", "sitemap.xml"), sitemapXml, "utf-8");

console.log(
  `[seo] Generated ${generatedCourseCount} course pages + 3 field hub pages + sitemap (${sitemapEntries.length} URLs).`
);
