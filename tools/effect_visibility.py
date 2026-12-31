#!/usr/bin/env python3
"""Derive candidate visibility windows from H_TY01_2 scheduled Show/Hide tasks."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def main() -> int:
    data = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-SCHEDULE.json").read_text(encoding="utf-8"))
    nested = data["groups"][1]; rows = nested["rows"]; windows = []
    for object_index in range(7):
        tasks = [row for row in rows if row["object_index"] == object_index]
        shows = [row["run_start"] for row in tasks if row["class"] == "ShowobjTask"]
        hides = [row["run_start"] for row in tasks if row["class"] == "HideobjTask"]
        windows.append({"object_index": object_index, "show_start": shows[0] if shows else None,
                        "hide_start": hides[0] if hides else None,
                        "candidate_visible_window": [shows[0], hides[0]] if shows and hides else None})
    result = {"schema": "pal4dos-effect-visibility-windows-v1", "group": nested["label"], "windows": windows,
              "assumption": "candidate window from first Show run_start to first Hide run_start; state side effects not applied or verified"}
    (ROOT / "docs" / "EFFECT-H_TY01_2-VISIBILITY.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print([(w["object_index"], w["candidate_visible_window"]) for w in windows])
    return 0

if __name__ == "__main__": raise SystemExit(main())
