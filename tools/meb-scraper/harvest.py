#!/usr/bin/env python3
"""Reusable MEB textbook downloader & per-unit extractor with catalog.json maintenance."""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from extractor import download_pdf, extract_book, slugify

ROOT = Path(__file__).resolve().parents[2]
PDF_ROOT = ROOT / "raw-books" / "pdfs"
EXTRACTED_ROOT = ROOT / "raw-books" / "extracted"
CATALOG_PATH = ROOT / "raw-books" / "catalog.json"
SELECTION_PATH = Path(__file__).resolve().parent / "selected_books.json"

CATALOG_LOCK = threading.Lock()


def load_catalog() -> dict[str, Any]:
    if CATALOG_PATH.exists():
        return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    return {
        "source": "https://meslek.meb.gov.tr",
        "institution": "Mesleki ve Teknik Anadolu Lisesi (MTAL)",
        "updatedAt": None,
        "fields": {},
        "books": [],
    }


def save_catalog(catalog: dict[str, Any]) -> None:
    catalog["updatedAt"] = datetime.now(timezone.utc).isoformat()
    CATALOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = CATALOG_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(CATALOG_PATH)


def upsert_book(catalog: dict[str, Any], record: dict[str, Any]) -> None:
    book_id = record["id"]
    books = catalog.setdefault("books", [])
    for idx, b in enumerate(books):
        if b.get("id") == book_id:
            books[idx] = record
            break
    else:
        books.append(record)
    books.sort(key=lambda b: (b.get("fieldSlug", ""), int(b.get("grade", 0)), b.get("id", "")))


def process_one_book(scope: str, scope_name: str, item: dict[str, Any], idx: int, total: int, force: bool, write_catalog: bool = True) -> dict[str, Any]:
    grade = int(item["grade"])
    subj_slug = item.get("subjectSlug") or slugify(item["title"])
    book_id = f"{scope}-{grade}-{subj_slug}"
    pdf_path = PDF_ROOT / scope / str(grade) / f"{subj_slug}.pdf"
    out_dir = EXTRACTED_ROOT / scope / str(grade) / subj_slug

    # Retry download up to 3 times on transient connection resets
    last_err = None
    dl = None
    for attempt in range(1, 4):
        try:
            dl = download_pdf(item["url"], pdf_path, force=force)
            break
        except Exception as e:
            last_err = e
            print(f"  [retry {attempt}/3] {item['title']}: {e}", file=sys.stderr, flush=True)
            time.sleep(2 * attempt)
    if dl is None:
        return {
            "id": book_id,
            "fieldSlug": scope,
            "fieldName": scope_name,
            "grade": grade,
            "subjectSlug": subj_slug,
            "title": item["title"],
            "courseType": item.get("courseType", "Alan Dersi"),
            "priority": item.get("priority", "core"),
            "pubDate": item.get("pubDate", ""),
            "officialUrl": item["url"],
            "status": "error",
            "error": str(last_err),
        }

    meta = {
        "id": book_id,
        "fieldSlug": scope,
        "fieldName": scope_name,
        "grade": grade,
        "subjectSlug": subj_slug,
        "title": item["title"],
        "courseType": item.get("courseType", "Alan Dersi"),
        "priority": item.get("priority", "core"),
        "pubDate": item.get("pubDate", ""),
        "officialUrl": item["url"],
        "extractedDir": str(out_dir.relative_to(ROOT).as_posix()),
        "status": "ok",
    }
    record = extract_book(pdf_path, out_dir, meta)
    record_rel = dict(record)
    record_rel["pdfPath"] = str(pdf_path.relative_to(ROOT).as_posix())
    if record_rel.get("tocRawFile"):
        record_rel["tocRawFile"] = str(Path(record_rel["tocRawFile"]).relative_to(ROOT).as_posix())
    if record_rel.get("backmatterFile"):
        record_rel["backmatterFile"] = str(Path(record_rel["backmatterFile"]).relative_to(ROOT).as_posix())
    rel_units = []
    for u in record_rel["units"]:
        u_copy = dict(u)
        u_copy["textFile"] = str(Path(u["textFile"]).relative_to(ROOT).as_posix())
        rel_units.append(u_copy)
    record_rel["units"] = rel_units
    (out_dir / "book.json").write_text(
        json.dumps(record_rel, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    if write_catalog:
        with CATALOG_LOCK:
            catalog = load_catalog()
            upsert_book(catalog, record_rel)
            save_catalog(catalog)

    print(
        f"[{scope} {idx}/{total}] G{grade} | {item['title']} | {dl['status']} ({dl['bytes']/(1024*1024):.1f} MB) | "
        f"{record_rel['pageCount']}p -> {record_rel['unitCount']} units",
        flush=True,
    )
    return record_rel


def harvest_scope(scope: str, force: bool = False, workers: int = 3, write_catalog: bool = True) -> list[dict[str, Any]]:
    selection = json.loads(SELECTION_PATH.read_text(encoding="utf-8"))
    if scope not in selection:
        raise SystemExit(f"Unknown scope: {scope}. Available: {list(selection.keys())}")

    scope_cfg = selection[scope]
    books_cfg = scope_cfg["books"]
    if write_catalog:
        with CATALOG_LOCK:
            catalog = load_catalog()
            catalog.setdefault("fields", {})[scope] = {
                "name": scope_cfg["name"],
                "grades": sorted({int(b["grade"]) for b in books_cfg}),
                "bookCount": len(books_cfg),
                "notes": scope_cfg.get("notes", ""),
            }
            save_catalog(catalog)

    harvested = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = {
            ex.submit(process_one_book, scope, scope_cfg["name"], item, idx, len(books_cfg), force, write_catalog): item
            for idx, item in enumerate(books_cfg, start=1)
        }
        for fut in as_completed(futures):
            rec = fut.result()
            harvested.append(rec)

    ok_count = sum(1 for r in harvested if r.get("status") == "ok")
    err_count = len(harvested) - ok_count
    print(f"=== SCOPE {scope} COMPLETE: {ok_count} ok, {err_count} errors ===", flush=True)
    return harvested


def main():
    parser = argparse.ArgumentParser(description="Harvest MEB official textbooks")
    parser.add_argument("--scope", required=True, help="Field scope slug or 'all'")
    parser.add_argument("--force", action="store_true", help="Force re-download PDFs")
    parser.add_argument("--workers", type=int, default=3, help="Concurrent downloads (default 3)")
    parser.add_argument("--no-catalog", action="store_true", help="Skip updating catalog.json (rebuild later)")
    args = parser.parse_args()

    selection = json.loads(SELECTION_PATH.read_text(encoding="utf-8"))
    scopes = list(selection.keys()) if args.scope == "all" else [args.scope]
    for sc in scopes:
        harvest_scope(sc, force=args.force, workers=args.workers, write_catalog=not args.no_catalog)


if __name__ == "__main__":
    main()
