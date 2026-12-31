#!/usr/bin/env python3
"""Join Magic/Stunt TARGET_EF records to the 60Hz schedule coverage of each file."""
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
    joined = json.loads((ROOT / "docs" / "SPELL-EFFECT-JOIN.json").read_text(encoding="utf-8"))
    result = {"schema": "pal4dos-spell-schedule-coverage-v1", "groups": {}}
    for label, group in joined["groups"].items():
        entries = []; totals = {"effect_groups": 0, "finite": 0, "unbounded_negative_expect": 0}
        for entry in group["entries"]:
            if not entry["graph_found"]: continue
            root, _ = ei.read(ROOT / "input/original/Effect/script" / (entry["target_effect"] + ".eft"))
            finite = unbounded = 0
            for effect in (n for n in ei.walk(root) if n["name"] == "Effect"):
                params = next((c["children"] for c in effect["children"] if c["name"] == "TaskParamList"), [])
                tasks = [{"object_index": 0, "class": t["name"], "attrs": t["attributes"]} for t in params]
                if any(float(t["attrs"].get("Attr_Task_Expect_Time", 0)) < 0 for t in tasks): unbounded += 1
                else:
                    scheduler.schedule(tasks, 1.0 / 60.0, 12000)
                    finite += 1
            entries.append({"target_effect": entry["target_effect"], "finite": finite, "unbounded_negative_expect": unbounded})
            totals["effect_groups"] += finite + unbounded; totals["finite"] += finite; totals["unbounded_negative_expect"] += unbounded
        totals["targets"] = sum(x["finite"] + x["unbounded_negative_expect"] > 0 for x in entries)
        totals["targets_with_unbounded"] = sum(x["unbounded_negative_expect"] > 0 for x in entries)
        totals["targets_all_finite"] = sum(x["unbounded_negative_expect"] == 0 for x in entries)
        result["groups"][label] = {"totals": totals, "targets": entries}
    (ROOT / "docs" / "SPELL-SCHEDULE-COVERAGE.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for label, g in result["groups"].items(): print(label, g["totals"])
    return 0

if __name__ == "__main__": raise SystemExit(main())
