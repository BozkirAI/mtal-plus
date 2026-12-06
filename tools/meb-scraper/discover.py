#!/usr/bin/env python3
"""Discover all official MEB textbooks on meslek.meb.gov.tr (grades 9-12) via clean GET requests."""

import json
import time
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup

BASE_URL = "https://meslek.meb.gov.tr/"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}


def classify_field(field_name: str, title: str, href: str) -> str | None:
    fn = field_name.strip().lower()
    tl = title.strip().lower()
    hl = href.strip().lower()
    if "mesleki gelişim atölyesi" in tl or "mesleki gelisim" in hl or fn == "ortak" or "mesleki gelişim" in fn:
        if "mesleki gelişim" in tl or "mesleki gelişim" in fn or fn == "ortak":
            return "ortak"
    if "elektrik-elektronik" in fn or "elektrik elektronik" in fn:
        return "elektrik-elektronik"
    if "sağlık hizmetleri" in fn or "saglik hizmetleri" in fn:
        return "saglik-hizmetleri"
    if "muhasebe ve finansman" in fn:
        return "muhasebe-finansman"
    return None


def parse_grade_page(html: str, grade: int) -> list[dict]:
    soup = BeautifulSoup(html, "lxml")
    books = []
    for col in soup.find_all("div", class_="col-lg-3"):
        ul = col.find("ul", class_="list-group")
        if not ul:
            continue
        link = col.find("a", href=True)
        if not link:
            continue
        href = link["href"].strip()
        items = [li.get_text(" ", strip=True) for li in ul.find_all("li")]
        title = items[0] if len(items) > 0 else ""
        field_name = items[1] if len(items) > 1 else ""
        grade_label = items[2] if len(items) > 2 else f"{grade}. Sınıf"
        course_type = items[3] if len(items) > 3 else ""
        pub_date = items[4] if len(items) > 4 else ""
        slug = classify_field(field_name, title, href)
        if not slug:
            continue
        books.append({
            "fieldSlug": slug,
            "fieldName": field_name,
            "grade": grade,
            "gradeLabel": grade_label,
            "title": title,
            "courseType": course_type,
            "pubDate": pub_date,
            "href": href,
            "url": urljoin(BASE_URL, href),
        })
    return books


def main():
    all_by_field: dict[str, dict[str, list[dict]]] = {
        "ortak": {},
        "elektrik-elektronik": {},
        "saglik-hizmetleri": {},
        "muhasebe-finansman": {},
    }

    for grade in [9, 10, 11, 12]:
        url = f"{BASE_URL}dm_listele.aspx?sinif_kodu={grade}&kurum_id=1"
        r = requests.get(url, headers=HEADERS, timeout=45)
        r.raise_for_status()
        with open(f"tools/meb-scraper/dm_listele_{grade}.html", "w", encoding="utf-8") as f:
            f.write(r.text)
        books = parse_grade_page(r.text, grade)
        print(f"=== GRADE {grade} (matched {len(books)} books) ===")
        for slug in all_by_field:
            matched = [b for b in books if b["fieldSlug"] == slug]
            all_by_field[slug][str(grade)] = matched
            if matched:
                print(f"  [{slug}] ({len(matched)}):")
                for b in matched:
                    print(f"    - {b['title']} | {b['courseType']} | {b['pubDate']} | {b['href']}")
        time.sleep(0.4)

    with open("tools/meb-scraper/discovered_books.json", "w", encoding="utf-8") as f:
        json.dump(all_by_field, f, ensure_ascii=False, indent=2)
    print("\nSaved tools/meb-scraper/discovered_books.json")


if __name__ == "__main__":
    main()
