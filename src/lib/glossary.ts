import type { GlossaryEntry } from "../types/curriculum";

export function normalizeGlossaryText(text: string): string {
  return text.toLocaleLowerCase("tr-TR").trim();
}

export function getTurkishLetter(text: string): string {
  const cleaned = text.trim().replace(/^[^A-Za-zÇĞİÖŞÜçğıöşü0-9]+/, "");
  if (!cleaned) return "#";
  const first = cleaned[0].toLocaleUpperCase("tr-TR");
  if (/^[A-ZÇĞİÖŞÜ]$/.test(first)) return first;
  return "#";
}

export interface GlossaryFilterOptions {
  query?: string;
  fieldSlug?: string;
  grade?: number | "all";
  subjectSlug?: string;
  letter?: string;
  includeCommon?: boolean;
}

export function filterGlossaryEntries(
  entries: readonly GlossaryEntry[],
  options: GlossaryFilterOptions = {}
): GlossaryEntry[] {
  const q = options.query ? normalizeGlossaryText(options.query) : "";
  const includeCommon = options.includeCommon !== false;

  return entries.filter((entry) => {
    if (options.fieldSlug && options.fieldSlug !== "all") {
      const matchesField = entry.fieldSlug === options.fieldSlug;
      const matchesCommon = includeCommon && entry.fieldSlug === "ortak";
      if (!matchesField && !matchesCommon) return false;
    }

    if (options.grade && options.grade !== "all" && entry.grade !== options.grade) {
      return false;
    }

    if (options.subjectSlug && entry.subjectSlug !== options.subjectSlug) {
      return false;
    }

    if (options.letter && options.letter !== "ALL") {
      const letter = entry.letter || getTurkishLetter(entry.term);
      if (letter !== options.letter) return false;
    }

    if (!q) return true;

    return (
      normalizeGlossaryText(entry.term).includes(q) ||
      normalizeGlossaryText(entry.definition).includes(q) ||
      normalizeGlossaryText(entry.subject).includes(q) ||
      (entry.note ? normalizeGlossaryText(entry.note).includes(q) : false)
    );
  });
}

export interface GlossaryLetterGroup {
  letter: string;
  entries: GlossaryEntry[];
}

export function groupGlossaryByLetter(
  entries: readonly GlossaryEntry[]
): GlossaryLetterGroup[] {
  const map = new Map<string, GlossaryEntry[]>();

  for (const entry of entries) {
    const letter = entry.letter || getTurkishLetter(entry.term);
    const list = map.get(letter);
    if (list) {
      list.push(entry);
    } else {
      map.set(letter, [entry]);
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => {
      if (a === "#") return 1;
      if (b === "#") return -1;
      return a.localeCompare(b, "tr-TR");
    })
    .map(([letter, list]) => ({
      letter,
      entries: [...list].sort((x, y) => x.term.localeCompare(y.term, "tr-TR")),
    }));
}

export function getAvailableGlossaryLetters(
  entries: readonly GlossaryEntry[]
): string[] {
  const set = new Set<string>();
  for (const entry of entries) {
    set.add(entry.letter || getTurkishLetter(entry.term));
  }
  return Array.from(set).sort((a, b) => {
    if (a === "#") return 1;
    if (b === "#") return -1;
    return a.localeCompare(b, "tr-TR");
  });
}
