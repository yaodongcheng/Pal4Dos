#!/usr/bin/env python3
"""Run the 60 Hz wait/run scheduler over every Effect group in all EFT/HEF files."""
from __future__ import annotations
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
sys.path.insert(0, str(ROOT / "tools"))
import effect_inventory as ei
import effect_scheduler as scheduler

def main() -> int:
    files = sorted(p for p in (ROOT / "input/original/Effect/script").glob("*") if p.suffix.lower() in (".eft", ".hef"))
    total = finite = unbounded = over = 0; longest = []; per_file = []
    for p in files:
        root, _ = ei.read(p); effects = [n for n in ei.walk(root) if n["name"] == "Effect"]
        ok = neg = other = 0
        for effect in effects:
            params = next((c["children"] for c in effect["children"] if c["name"] == "TaskParamList"), [])
            tasks = []
            for param in params:
                tasks.append({"object_index": 0, "class": param["name"], "attrs": param["attributes"]})
            total += 1
            if any(float(t["attrs"].get("Attr_Task_Expect_Time", 0)) < 0 for t in tasks):
                unbounded += 1; neg += 1; continue
            try:
                result = scheduler.schedule(tasks, 1.0 / 60.0, 12000)
            except ValueError:
                over += 1; other += 1; continue
            finite += 1; ok += 1
            longest.append({"file": p.name, "label": effect["attributes"].get("Attr_Label", ""),
                            "frames": result["frames"], "seconds": result["seconds"]})
        per_file.append({"file": p.name, "effect_groups": len(effects), "finite": ok,
                         "unbounded_negative_expect": neg, "other_failures": other})
    longest.sort(key=lambda r: -r["frames"])
    data = {"schema": "pal4dos-effect-schedule-coverage-v1", "files": len(files), "effect_groups": total,
            "finite": finite, "unbounded_negative_expect": unbounded, "other_failures": over,
            "maximum_finite_frames_at_60hz": longest[0] if longest else None,
            "top_longest_finite": longest[:15], "per_file": per_file,
            "scope": "phase/timing only from TaskParamList; no object state, particle, RNG, attachment, hit or rendering"}
    (ROOT / "docs" / "EFFECT-SCHEDULE-COVERAGE.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(files), "files;", total, "groups;", finite, "finite;", unbounded, "unbounded by negative expect;", over, "other failures;", longest[0] if longest else None)
    return 0

if __name__ == "__main__": raise SystemExit(main())
