#!/usr/bin/env python3
"""Download and extract official MEB textbook PDFs into structured per-unit text + JSON."""

import json
import re
import unicodedata
from pathlib import Path
from typing import Any
from urllib.parse import quote, urlsplit, urlunsplit

import pymupdf
import requests

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}

TR_MAP = str.maketrans({
    "ç": "c", "Ç": "c",
    "ğ": "g", "Ğ": "g",
    "ı": "i", "İ": "i", "I": "i",
    "ö": "o", "Ö": "o",
    "ş": "s", "Ş": "s",
    "ü": "u", "Ü": "u",
    "â": "a", "Â": "a",
    "î": "i", "Î": "i",
    "û": "u", "Û": "u",
})

SKIP_TOC_KEYWORDS = (
    "ders kitabinin tanitimi",
    "ders materyalinin tanitimi",
    "ders materyali tanitim",
    "materyalin tanitimi",
    "kitabi taniyalim",
    "kitabimizi taniyalim",
    "olcme ve degerlendirme",
    "performans gorevi",
    "ogrenme gunlugu",
    "atolye gorevi",
    "kaynakca",
    "genel ag kaynakcasi",
    "gorsel kaynakca",
    "gorsel ve genel ag",
    "cevap anahtar",
    "terimler sozlugu",
    "sozluk",
    "ekler",
    "turkiyenin mulki",
    "turk dunyasi haritasi",
    "guvenlik uyarilari",
    "istiklal marsi",
    "ataturkun genclige",
    "organizasyon semasi",
    "kisaltmalar",
    "kapak tasma",
    "arka kapak",
)


def ascii_fold(text: str) -> str:
    s = unicodedata.normalize("NFKD", text)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.translate(TR_MAP).lower()
    s = re.sub(r"[^a-z0-9\s]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def slugify(text: str, max_len: int = 64) -> str:
    s = ascii_fold(text)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    if len(s) > max_len:
        s = s[:max_len].rstrip("-")
    return s or "untitled"


def tr_upper(s: str) -> str:
    return s.replace("i", "İ").replace("ı", "I").upper()


def encode_url(url: str) -> str:
    parts = urlsplit(url)
    encoded_path = quote(parts.path, safe="/%()[]!$&'*+,;=@:-._~")
    return urlunsplit((parts.scheme, parts.netloc, encoded_path, parts.query, parts.fragment))


def download_pdf(url: str, dest: Path, force: bool = False) -> dict[str, Any]:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and not force:
        with open(dest, "rb") as f:
            header = f.read(5)
        if header == b"%PDF-" and dest.stat().st_size > 10_000:
            return {"status": "cached", "bytes": dest.stat().st_size, "path": str(dest)}

    safe_url = encode_url(url)
    r = requests.get(safe_url, headers=HEADERS, stream=True, timeout=180)
    r.raise_for_status()
    tmp = dest.with_suffix(".pdf.part")
    total = 0
    with open(tmp, "wb") as f:
        for chunk in r.iter_content(chunk_size=131072):
            if chunk:
                f.write(chunk)
                total += len(chunk)
    with open(tmp, "rb") as f:
        header = f.read(5)
    if header != b"%PDF-":
        tmp.unlink(missing_ok=True)
        raise ValueError(f"Downloaded file is not a valid PDF ({header!r}) from {safe_url}")
    tmp.replace(dest)
    return {"status": "downloaded", "bytes": total, "path": str(dest)}


def clean_page_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\u00ad", "")
    lines = [ln.rstrip() for ln in text.split("\n")]
    out = []
    blank_count = 0
    for ln in lines:
        stripped = ln.strip()
        if not stripped:
            blank_count += 1
            if blank_count <= 1:
                out.append("")
        else:
            blank_count = 0
            out.append(stripped)
    return "\n".join(out).strip()


def extract_edition_info(doc: pymupdf.Document) -> dict[str, Any]:
    front_text = "\n".join(doc[i].get_text("text") for i in range(min(10, len(doc))))
    years = re.findall(r"\b(202[0-9])\b", front_text)
    isbn_match = re.search(r"ISBN[:\s]*([0-9\-X]+)", front_text, re.I)
    baski_match = re.search(r"(\d+\.?\s*Baskı[^\n]*|Baskı[^\n]{0,60})", front_text, re.I)
    return {
        "editionYear": max(years) if years else None,
        "yearsMentioned": sorted(set(years)),
        "isbn": isbn_match.group(1).strip() if isbn_match else None,
        "editionNote": baski_match.group(1).strip() if baski_match else None,
    }


def is_toc_marker(text: str) -> bool:
    folded = ascii_fold(text)
    compact = folded.replace(" ", "")
    return "icindekiler" in folded or "icindekiler" in compact


def find_toc_pages(doc: pymupdf.Document) -> list[int]:
    toc_pages = []
    in_toc = False
    for i in range(min(22, len(doc))):
        txt = doc[i].get_text("text")
        if is_toc_marker(txt):
            in_toc = True
            toc_pages.append(i)
            continue
        if in_toc:
            folded = ascii_fold(txt)
            num_lines = len(re.findall(r"(\.{2,}|\s)\d{1,3}\s*$", txt, re.M))
            standalone_nums = len(re.findall(r"^\s*\d{1,3}\s*$", txt, re.M))
            unit_hits = len(re.findall(r"(ogrenme birimi|unite|\b\d+\.\d+\b)", folded))
            if (num_lines >= 3 or standalone_nums >= 6 or unit_hits >= 2) and len(toc_pages) < 12:
                toc_pages.append(i)
            else:
                break
    return toc_pages


def is_skip_title(title: str) -> bool:
    folded = ascii_fold(title)
    if len(folded) < 3:
        return True
    if any(kw in folded for kw in SKIP_TOC_KEYWORDS):
        return True
    if folded.startswith(("uygulama", "temrin", "proje ", "proje:", "deney", "etkinlik")):
        return True
    if re.match(r"^(?:uygulama|temrin|proje)\b", folded):
        return True
    if folded in ("sayfa", "unite", "ogrenme birimi", "bolum", "konular", "icindekiler"):
        return True
    return False


def normalize_toc_lines(toc_text: str) -> list[str]:
    """Rejoin TOC entries split across 2-3 lines (number alone, dotted title, page alone)."""
    raw = [re.sub(r"\s+", " ", ln).strip() for ln in toc_text.split("\n")]
    raw = [ln for ln in raw if ln and ascii_fold(ln) not in ("icindekiler", "sayfa")]

    # Pass 1: join standalone numbering like "1." or "1.1." or "1.2.1." with next line if next line is text
    pass1: list[str] = []
    i = 0
    while i < len(raw):
        ln = raw[i]
        if re.match(r"^\d+(?:\.\d+)*\.$", ln) and i + 1 < len(raw):
            nxt = raw[i + 1]
            # Don't merge if nxt is another pure number or standalone "ÜNİTE" badge in Maarif format
            if not re.match(r"^\d+(?:\.\d+)*\.?$", nxt) and ascii_fold(nxt) not in ("unite", "ogrenme birimi"):
                pass1.append(f"{ln} {nxt}")
                i += 2
                continue
        pass1.append(ln)
        i += 1

    # Pass 2: join line ending in dots (or subtopic without trailing page) with next line if next line is pure page number
    pass2: list[str] = []
    i = 0
    while i < len(pass1):
        ln = pass1[i]
        if i + 1 < len(pass1) and re.match(r"^\d{1,3}$", pass1[i + 1]):
            if re.search(r"[\.·…]{2,}\s*$", ln) or re.match(r"^\d+(?:\.\d+)*\.?\s+\D", ln):
                pass2.append(f"{ln} {pass1[i + 1]}")
                i += 2
                continue
        pass2.append(ln)
        i += 1

    return pass2


def parse_toc_from_text(toc_text: str) -> list[dict[str, Any]]:
    """Parse MEB textbook İçindekiler (Maarif ÜNİTE, classic ÖĞRENME BİRİMİ, and split-line formats)."""
    lines = normalize_toc_lines(toc_text)

    units_by_num: dict[int, dict[str, Any]] = {}
    orphan_headers: list[tuple[str, int]] = []

    # Case & Turkish-I/İ insensitive via ascii_fold checks on unit headers
    trailing_page_re = re.compile(r"^(.*?)(?:[\.\s·…]{2,}|\s+)(\d{1,3})$")
    subtopic_re = re.compile(r"^(\d+\.\d+(?:\.\d+)*)\.?\s+(.+)$")

    def ensure_unit(u_num: int) -> dict[str, Any]:
        if u_num not in units_by_num:
            units_by_num[u_num] = {
                "unitNumber": u_num,
                "title": "",
                "printedStartPage": None,
                "subtopics": [],
            }
        return units_by_num[u_num]

    def clean_unit_title(t: str) -> str:
        t = t.strip(" .·…-:")
        t = re.sub(r"^(?:\d+\.\s*)?(?:ÖĞRENME\s+B[İI]R[İI]M[İI]|[ÜU]N[İI]TE)\s*[:\-]?\s*", "", t, flags=re.I)
        return t.strip(" .·…-:")

    i = 0
    while i < len(lines):
        ln = lines[i]
        if re.match(r"^\d{1,3}\.?$", ln):
            i += 1
            continue

        folded_ln = ascii_fold(ln)

        # 1. Explicit "N. ÖĞRENME BİRİMİ: TITLE ... 20" or "ÖĞRENME BİRİMİ N: TITLE ... 20" or "N. ÜNİTE ..."
        m_u1 = re.match(r"^(\d+)\s+(?:ogrenme birimi|unite)\b", folded_ln)
        m_u2 = re.match(r"^(?:ogrenme birimi|unite)\s+(\d+)\b", folded_ln)
        if m_u1 or m_u2:
            u_num = int((m_u1 or m_u2).group(1))
            # Extract original-case remainder after the header marker
            rest = re.sub(
                r"^(?:\d+\.?\s*(?:ÖĞRENME\s+B[İI]R[İI]M[İI]|[ÜU]N[İI]TE)|(?:ÖĞRENME\s+B[İI]R[İI]M[İI]|[ÜU]N[İI]TE)\s*\d+)\s*[:\-]?\s*",
                "",
                ln,
                flags=re.I,
            ).strip()
            page_num = None
            m_p = trailing_page_re.match(rest)
            if m_p:
                rest = m_p.group(1).strip(" .·…-:")
                page_num = int(m_p.group(2))
            if not rest and i + 1 < len(lines):
                nxt = lines[i + 1]
                if not subtopic_re.match(nxt) and not is_skip_title(nxt) and not re.match(r"^\d+\.?\s*(?:ogrenme birimi|unite)\b", ascii_fold(nxt)):
                    i += 1
                    m_p2 = trailing_page_re.match(nxt)
                    if m_p2:
                        rest = m_p2.group(1).strip(" .·…-:")
                        page_num = int(m_p2.group(2))
                    else:
                        rest = nxt.strip(" .·…-:")
                        if i + 1 < len(lines) and re.match(r"^\d{1,3}$", lines[i + 1]):
                            i += 1
                            page_num = int(lines[i])
            if 1 <= u_num <= 25:
                u = ensure_unit(u_num)
                rest_clean = clean_unit_title(rest)
                if rest_clean and not is_skip_title(rest_clean) and not re.match(r"^\d+\.\d+", rest_clean):
                    if len(rest_clean) > len(u["title"]):
                        u["title"] = rest_clean
                if page_num is not None and (u["printedStartPage"] is None or page_num < u["printedStartPage"]):
                    u["printedStartPage"] = page_num
            i += 1
            continue

        # 2. Subtopic "1.1. TITLE ... 20" (keep level-2 subtopics like 1.1, 1.2; skip deeper 1.1.1.1 clutter if noisy)
        m_sub = subtopic_re.match(ln)
        if m_sub:
            code = m_sub.group(1).rstrip(".")
            body = m_sub.group(2).strip()
            page_num = None
            m_p = trailing_page_re.match(body)
            if m_p:
                body = m_p.group(1).strip(" .·…-")
                page_num = int(m_p.group(2))
            elif i + 1 < len(lines) and re.match(r"^\d{1,3}$", lines[i + 1]):
                i += 1
                page_num = int(lines[i])
            parts = code.split(".")
            top_num = int(parts[0])
            if 1 <= top_num <= 20:
                u = ensure_unit(top_num)
                # Store 2-level and 3-level subtopics cleanly
                if len(parts) <= 3 and not is_skip_title(body):
                    if not any(st["code"] == code for st in u["subtopics"]):
                        u["subtopics"].append({
                            "code": code,
                            "title": body,
                            "printedPage": page_num,
                        })
            i += 1
            continue

        # 3. Top-level numbered unit "1. MUHASEBEYE GİRİŞ .... 18" OR unnumbered Maarif unit "İLETİŞİMİN GÜCÜ .... 14"
        m_num_unit = re.match(r"^(\d+)\.\s+(.+?)(?:[\.\s·…]{2,}|\s+)(\d{1,3})$", ln)
        if m_num_unit:
            u_num = int(m_num_unit.group(1))
            title = clean_unit_title(m_num_unit.group(2))
            page_num = int(m_num_unit.group(3))
            if 1 <= u_num <= 20 and not is_skip_title(title) and not re.match(r"^\d+\.\d+", title):
                u = ensure_unit(u_num)
                if not u["title"] or len(title) > len(u["title"]):
                    u["title"] = title
                if u["printedStartPage"] is None or page_num < u["printedStartPage"]:
                    u["printedStartPage"] = page_num
            i += 1
            continue

        # Unnumbered dotted line: candidate orphan header (like Maarif "İLETİŞİMİN GÜCÜ ...... 14")
        m_dot = re.match(r"^(.+?)\s*[\.·…]{3,}\s*(\d{1,3})$", ln)
        if m_dot:
            title = clean_unit_title(m_dot.group(1))
            page_num = int(m_dot.group(2))
            if not is_skip_title(title) and not re.match(r"^\d+(?:\.\d+)*\.?\s", title):
                orphan_headers.append((title, page_num))
            i += 1
            continue

        i += 1

    # Filter out bogus unit numbers that have no subtopics and no title, or outliers (e.g. unit 25 when max real is 8)
    units = [units_by_num[k] for k in sorted(units_by_num.keys())]
    # Keep only contiguous-ish units starting from 1..N (drop stray numbers like 25 from stray text)
    if len(units) >= 2:
        cleaned_units = []
        expected_max = 1
        for u in units:
            if u["unitNumber"] <= expected_max + 2 or len(u["subtopics"]) >= 2:
                cleaned_units.append(u)
                expected_max = max(expected_max, u["unitNumber"])
        units = cleaned_units

    # Match orphan headers to units with empty titles
    if orphan_headers:
        used_orphans = set()
        for u in units:
            first_sub_page = next((st["printedPage"] for st in u["subtopics"] if st["printedPage"] is not None), None)
            if first_sub_page is None:
                continue
            best_idx = None
            best_dist = 999
            for oi, (otitle, opage) in enumerate(orphan_headers):
                if oi in used_orphans:
                    continue
                dist = first_sub_page - opage
                if 0 <= dist <= 6 and dist < best_dist:
                    best_dist = dist
                    best_idx = oi
            if best_idx is not None:
                otitle, opage = orphan_headers[best_idx]
                used_orphans.add(best_idx)
                if not u["title"]:
                    u["title"] = otitle
                if u["printedStartPage"] is None or opage < u["printedStartPage"]:
                    u["printedStartPage"] = opage

        if not units and len(orphan_headers) <= 15:
            for idx_o, (otitle, opage) in enumerate(orphan_headers, start=1):
                units.append({
                    "unitNumber": idx_o,
                    "title": otitle,
                    "printedStartPage": opage,
                    "subtopics": [],
                })

    for u in units:
        if u["printedStartPage"] is None:
            for st in u["subtopics"]:
                if st["printedPage"] is not None:
                    u["printedStartPage"] = st["printedPage"]
                    break
        if not u["title"]:
            u["title"] = f"Öğrenme Birimi {u['unitNumber']}"

    def code_key(st: dict[str, Any]):
        return tuple(int(p) for p in st["code"].split(".") if p.isdigit())

    for u in units:
        u["subtopics"].sort(key=code_key)

    return units


def detect_page_offset(doc: pymupdf.Document, units: list[dict[str, Any]]) -> int:
    offsets = []
    for idx in range(min(15, len(doc)), min(60, len(doc))):
        lines = [ln.strip() for ln in doc[idx].get_text("text").split("\n") if ln.strip()]
        if not lines:
            continue
        for edge in (lines[0], lines[-1]):
            m = re.match(r"^(\d{1,3})$", edge)
            if m:
                val = int(m.group(1))
                if 8 <= val <= len(doc) + 10 and abs(idx - val) <= 15:
                    offsets.append(idx - val)
                    break
    if len(offsets) >= 5:
        return max(set(offsets), key=offsets.count)

    candidates = []
    for u in units:
        p = u.get("printedStartPage")
        title = u.get("title", "")
        if not p or not title or len(title) < 4:
            continue
        keywords = [
            w for w in ascii_fold(title).split()
            if len(w) >= 4 and w not in ("ogrenme", "birimi", "unite", "icin")
        ]
        if not keywords:
            continue
        for idx in range(max(0, p - 6), min(len(doc), p + 12)):
            folded = ascii_fold(doc[idx].get_text("text"))
            if "icindekiler" in folded:
                continue
            hits = sum(1 for kw in keywords[:4] if kw in folded)
            if hits >= min(2, len(keywords)):
                candidates.append(idx - p)
                break
    if candidates:
        candidates.sort()
        return candidates[len(candidates) // 2]
    return -1


def refine_unit_title_from_opener(doc: pymupdf.Document, unit: dict[str, Any]) -> None:
    """If title is generic 'Öğrenme Birimi N', check opener page and previous page for the real title."""
    if not re.match(r"^(Öğrenme Birimi|Ünite)\s+\d+$", unit["title"], re.I):
        return
    p_idx = unit.get("pdfStartPage")
    if p_idx is None:
        return
    for cand_page in (p_idx, p_idx - 1, p_idx - 2, p_idx + 1):
        if not (0 <= cand_page < len(doc)):
            continue
        txt = doc[cand_page].get_text("text")
        lines = [re.sub(r"\s+", " ", ln).strip() for ln in txt.split("\n") if ln.strip()]
        for idx, ln in enumerate(lines[:20]):
            fl = ascii_fold(ln)
            if "ogrenme birimi" in fl or fl.endswith("unite") or re.match(r"^\d+\s+unite$", fl):
                # Check if title is on same line after colon
                after = re.sub(r"^.*?(?:ÖĞRENME\s+B[İI]R[İI]M[İI]|[ÜU]N[İI]TE)\s*[:\-]?\s*", "", ln, flags=re.I).strip()
                if len(after) >= 4 and not is_skip_title(after) and not re.match(r"^\d+", after):
                    unit["title"] = after
                    return
                for nxt in lines[idx + 1 : idx + 5]:
                    fn = ascii_fold(nxt)
                    if (
                        len(nxt) >= 4
                        and not re.match(r"^\d+(?:\.\d+)?\.?\s*", nxt)
                        and not is_skip_title(nxt)
                        and not any(
                            fn.startswith(p)
                            for p in ("bu ogrenme", "bu unitede", "neler ogrenecek", "temel kavram", "konular", "hazirlik", "ogrenme birimi")
                        )
                    ):
                        unit["title"] = nxt.strip(" .:-")
                        return


def find_units_by_scanning_pages(doc: pymupdf.Document, start_idx: int = 5) -> list[dict[str, Any]]:
    found = {}
    for idx in range(start_idx, len(doc)):
        txt = doc[idx].get_text("text")
        if is_toc_marker(txt):
            continue
        lines = [re.sub(r"\s+", " ", ln).strip() for ln in txt.split("\n") if ln.strip()]
        for li, ln in enumerate(lines[:15]):
            fl = ascii_fold(ln)
            m = re.match(r"^(\d+)\s+(?:ogrenme birimi|unite)\b(.*)$", fl)
            if not m:
                m = re.match(r"^(?:ogrenme birimi|unite)\s+(\d+)\b(.*)$", fl)
            if m:
                u_num = int(m.group(1))
                if 1 <= u_num <= 20 and u_num not in found:
                    title = ""
                    after = re.sub(r"^.*?(?:ÖĞRENME\s+B[İI]R[İI]M[İI]|[ÜU]N[İI]TE)\s*\d*\s*[:\-]?\s*", "", ln, flags=re.I).strip()
                    if len(after) >= 4 and not is_skip_title(after):
                        title = after
                    else:
                        for nxt in lines[li + 1 : li + 4]:
                            fn = ascii_fold(nxt)
                            if len(nxt) >= 4 and not re.match(r"^\d", nxt) and not is_skip_title(nxt) and not fn.startswith(("bu ", "neler ", "konular", "temel kavram")):
                                title = nxt.strip(" .:-")
                                break
                    found[u_num] = {
                        "unitNumber": u_num,
                        "title": title or f"Öğrenme Birimi {u_num}",
                        "printedStartPage": idx + 1,
                        "pdfStartPage": idx,
                        "subtopics": [],
                    }
    return [found[k] for k in sorted(found.keys())]


def find_backmatter_start(doc: pymupdf.Document, after_idx: int) -> int:
    for idx in range(max(after_idx, len(doc) - 30), len(doc)):
        folded = ascii_fold(doc[idx].get_text("text"))
        if re.search(r"\b(kaynakca|genel ag kaynakcasi|gorsel kaynakcasi|cevap anahtari)\b", folded):
            # Make sure it's near top of page (first 250 chars)
            if any(k in folded[:250] for k in ("kaynakca", "cevap anahtari")):
                return idx
    return len(doc)


def extract_book(
    pdf_path: Path,
    out_dir: Path,
    meta: dict[str, Any],
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("unit-*.txt"):
        old.unlink()

    doc = pymupdf.open(str(pdf_path))
    page_count = len(doc)
    edition = extract_edition_info(doc)

    embedded_toc = doc.get_toc()
    toc_pages = find_toc_pages(doc)
    raw_toc_text = "\n\n".join(clean_page_text(doc[i].get_text("text")) for i in toc_pages)
    if raw_toc_text:
        (out_dir / "toc-raw.txt").write_text(raw_toc_text, encoding="utf-8")

    units = parse_toc_from_text(raw_toc_text) if raw_toc_text else []

    if len(units) < 2 and embedded_toc:
        emb_units = []
        for level, title, page in embedded_toc:
            if level == 1 and not is_skip_title(title):
                emb_units.append({
                    "unitNumber": len(emb_units) + 1,
                    "title": title.strip(),
                    "printedStartPage": page,
                    "pdfStartPage": max(0, page - 1),
                    "subtopics": [],
                })
            elif level >= 2 and emb_units and not is_skip_title(title):
                emb_units[-1]["subtopics"].append({
                    "code": f"{emb_units[-1]['unitNumber']}.{len(emb_units[-1]['subtopics']) + 1}",
                    "title": title.strip(),
                    "printedPage": page,
                })
        if len(emb_units) >= 2:
            units = emb_units

    if len(units) < 2:
        scanned = find_units_by_scanning_pages(doc, start_idx=(max(toc_pages) + 1 if toc_pages else 4))
        if len(scanned) >= len(units) and scanned:
            units = scanned

    offset = detect_page_offset(doc, units) if units else -1
    content_start = (max(toc_pages) + 1) if toc_pages else min(5, page_count - 1)

    for u in units:
        if "pdfStartPage" not in u or u["pdfStartPage"] is None:
            if u.get("printedStartPage") is not None:
                p_idx = u["printedStartPage"] + offset
                u["pdfStartPage"] = max(content_start, min(page_count - 1, p_idx))
            else:
                u["pdfStartPage"] = content_start
        refine_unit_title_from_opener(doc, u)

    units.sort(key=lambda x: (x.get("pdfStartPage", 0), x.get("unitNumber", 0)))
    last_unit_start = units[-1]["pdfStartPage"] if units else content_start
    backmatter_idx = find_backmatter_start(doc, last_unit_start + 1)

    if not units:
        chunk_size = 35
        for n, start_p in enumerate(range(content_start, backmatter_idx, chunk_size), start=1):
            end_p = min(backmatter_idx - 1, start_p + chunk_size - 1)
            units.append({
                "unitNumber": n,
                "title": f"Bölüm {n} (Sayfa {start_p + 1}-{end_p + 1})",
                "printedStartPage": start_p + 1,
                "pdfStartPage": start_p,
                "pdfEndPage": end_p,
                "subtopics": [],
            })
    else:
        for i, u in enumerate(units):
            start_p = u["pdfStartPage"]
            if i + 1 < len(units):
                next_start = units[i + 1]["pdfStartPage"]
                end_p = max(start_p, next_start - 1)
            else:
                end_p = max(start_p, backmatter_idx - 1)
            u["pdfEndPage"] = min(page_count - 1, end_p)

    extracted_units = []
    for i, u in enumerate(units, start=1):
        start_p = u["pdfStartPage"]
        end_p = u["pdfEndPage"]
        unit_slug = slugify(u["title"], max_len=48)
        filename = f"unit-{i:02d}-{unit_slug}.txt"
        pages_text = []
        for p in range(start_p, end_p + 1):
            pt = clean_page_text(doc[p].get_text("text"))
            if pt:
                pages_text.append(f"--- [PDF Sayfa {p + 1}] ---\n{pt}")
        full_text = "\n\n".join(pages_text)
        unit_path = out_dir / filename
        unit_path.write_text(full_text, encoding="utf-8")
        extracted_units.append({
            "unitNumber": u.get("unitNumber", i),
            "title": u["title"],
            "printedStartPage": u.get("printedStartPage"),
            "pdfStartPage": start_p + 1,
            "pdfEndPage": end_p + 1,
            "pageCount": end_p - start_p + 1,
            "charCount": len(full_text),
            "subtopics": u.get("subtopics", []),
            "textFile": str(unit_path.as_posix()),
        })

    glossary_file = None
    if backmatter_idx < page_count:
        bm_text = "\n\n".join(
            f"--- [PDF Sayfa {p + 1}] ---\n{clean_page_text(doc[p].get_text('text'))}"
            for p in range(backmatter_idx, page_count)
        )
        if bm_text.strip():
            gf = out_dir / "backmatter.txt"
            gf.write_text(bm_text, encoding="utf-8")
            glossary_file = str(gf.as_posix())

    doc.close()

    book_record = {
        **meta,
        "pdfPath": str(pdf_path.as_posix()),
        "pageCount": page_count,
        "edition": edition,
        "tocPages": [p + 1 for p in toc_pages],
        "tocRawFile": str((out_dir / "toc-raw.txt").as_posix()) if raw_toc_text else None,
        "pageOffset": offset,
        "unitCount": len(extracted_units),
        "units": extracted_units,
        "backmatterFile": glossary_file,
    }
    (out_dir / "book.json").write_text(
        json.dumps(book_record, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return book_record
