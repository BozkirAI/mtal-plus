#!/usr/bin/env python3
"""Rebuild raw-books/catalog.json deterministically from all extracted book.json files and audit TOC quality."""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTRACTED_ROOT = ROOT / "raw-books" / "extracted"
CATALOG_PATH = ROOT / "raw-books" / "catalog.json"
SELECTION_PATH = Path(__file__).resolve().parent / "selected_books.json"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--scope", help="Optional filter scope to print details for")
    args = parser.parse_args()

    selection = json.loads(SELECTION_PATH.read_text(encoding="utf-8"))
    books = []
    for p in sorted(EXTRACTED_ROOT.rglob("book.json")):
        raw = p.read_text(encoding="utf-8").strip()
        if not raw:
            continue
        try:
            b = json.loads(raw)
        except json.JSONDecodeError:
            continue
        books.append(b)
    books.sort(key=lambda b: (b.get("fieldSlug", ""), int(b.get("grade", 0)), b.get("id", "")))

    fields = {}
    for slug, cfg in selection.items():
        field_books = [b for b in books if b.get("fieldSlug") == slug]
        if field_books:
            fields[slug] = {
                "name": cfg["name"],
                "grades": sorted({int(b["grade"]) for b in field_books}),
                "bookCount": len(field_books),
                "totalUnits": sum(int(b.get("unitCount", 0)) for b in field_books),
                "totalPages": sum(int(b.get("pageCount", 0)) for b in field_books),
                "notes": cfg.get("notes", ""),
            }

    catalog = {
        "source": "https://meslek.meb.gov.tr",
        "institution": "Mesleki ve Teknik Anadolu Lisesi (MTAL)",
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "totalBooks": len(books),
        "totalUnits": sum(int(b.get("unitCount", 0)) for b in books),
        "totalPages": sum(int(b.get("pageCount", 0)) for b in books),
        "fields": fields,
        "books": books,
    }
    CATALOG_PATH.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")

    target_books = [b for b in books if not args.scope or b.get("fieldSlug") == args.scope]
    for b in target_books:
        flag = ""
        if b["unitCount"] > 18 or b["unitCount"] == 0:
            flag = " [CHECK_UNITS]"
        elif any("Öğrenme Birimi" in u["title"] and len(u["title"]) < 20 for u in b["units"]):
            flag = " [GENERIC_TITLE]"
        titles = " | ".join(f"{u['unitNumber']}.{u['title'][:36]}" for u in b["units"][:12])
        print(f"[{b['fieldSlug']}] G{b['grade']} {b['subjectSlug']} ({b['pageCount']}p, {b['unitCount']}u){flag}: {titles}")


if __name__ == "__main__":
    main()
