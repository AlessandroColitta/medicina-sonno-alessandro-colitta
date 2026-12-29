#!/usr/bin/env python3
"""
Fetch public Google Scholar citation metrics and yearly histogram for HKPvho4AAAAJ
and update data/scholar-stats.json if valid data is retrieved.

Resilience guarantee:
If Google Scholar blocks or rate-limits the runner IP (e.g. CAPTCHA / unusual traffic),
this script DOES NOT attempt to bypass it and DOES NOT overwrite existing data/scholar-stats.json.
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path
from typing import Any

SCHOLAR_ID = "HKPvho4AAAAJ"
PROFILE_URL = f"https://scholar.google.com/citations?user={SCHOLAR_ID}&hl=en"
REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = REPO_ROOT / "data" / "scholar-stats.json"


def parse_scholar_html(html_text: str) -> dict[str, Any] | None:
    lower = html_text.lower()
    if "not a robot" in lower or "unusual traffic" in lower or "gsc_rsb_std" not in html_text:
        return None

    # Parse Cited by table: 6 values in order [cit_all, cit_recent, h_all, h_recent, i10_all, i10_recent]
    std_vals = re.findall(r'<td[^>]*class="gsc_rsb_std"[^>]*>(\d+)</td>', html_text)
    if len(std_vals) < 6:
        return None

    since_match = re.search(r"Since\s+(\d{4})", html_text)
    since_year = int(since_match.group(1)) if since_match else 2021

    # Parse yearly histogram: years in span.gsc_g_t, values in span.gsc_g_al
    years = [int(y) for y in re.findall(r'<span[^>]*class="gsc_g_t"[^>]*>(\d{4})</span>', html_text)]
    counts = [int(c) for c in re.findall(r'<span[^>]*class="gsc_g_al"[^>]*>(\d+)</span>', html_text)]

    if not years or len(years) != len(counts):
        # Fallback: some layouts pair anchor style z-index with count; keep only if lengths match
        return None

    citations_per_year = [{"year": y, "citations": c} for y, c in zip(years, counts)]

    return {
        "scholar_id": SCHOLAR_ID,
        "profile_url": PROFILE_URL,
        "updated_at": date.today().isoformat(),
        "source": "google_scholar",
        "metrics": {
            "citations_all": int(std_vals[0]),
            "citations_recent": int(std_vals[1]),
            "h_index_all": int(std_vals[2]),
            "h_index_recent": int(std_vals[3]),
            "i10_index_all": int(std_vals[4]),
            "i10_index_recent": int(std_vals[5]),
            "since_year": since_year,
        },
        "citations_per_year": citations_per_year,
    }


def main() -> int:
    req = urllib.request.Request(
        PROFILE_URL,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            html_text = resp.read().decode("utf-8", errors="replace")
    except Exception as exc:
        print(f"[scholar] Network fetch skipped ({exc}); preserving existing stats.")
        return 0

    parsed = parse_scholar_html(html_text)
    if not parsed:
        print("[scholar] Profile not parseable or rate-limited; preserving existing stats.")
        return 0

    # Compare without updated_at to avoid noisy commits when numbers haven't changed
    existing: dict[str, Any] = {}
    if OUT_PATH.exists():
        try:
            existing = json.loads(OUT_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing = {}

    if (
        existing.get("metrics") == parsed["metrics"]
        and existing.get("citations_per_year") == parsed["citations_per_year"]
    ):
        print("[scholar] No citation changes detected.")
        return 0

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(parsed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[scholar] Updated {OUT_PATH} (citations={parsed['metrics']['citations_all']}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
