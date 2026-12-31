#!/usr/bin/env python3
"""Summarize object/task pairing for every nested Effect group in all EFT/HEF files."""
from __future__ import annotations
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
import effect_inventory as ei

def main() -> int:
    files = [p for p in (ROOT / "input/original/Effect/script").glob("*") if p.suffix.lower() in (".eft", ".hef")]
    groups = tasks = objects = mismatches = 0; task_classes = Counter(); object_classes = Counter(); per = []
    for p in sorted(files):
        root, consumed = ei.read(p); nodes = list(ei.walk(root)); file_groups = 0
        for effect in (n for n in nodes if n["name"] == "Effect"):
            file_groups += 1; groups += 1
            objs = next((c["children"] for c in effect["children"] if c["name"] == "ObjectList"), [])
            tl = next((c["children"] for c in effect["children"] if c["name"] == "TaskList"), [])
            tp = next((c["children"] for c in effect["children"] if c["name"] == "TaskParamList"), [])
            if len(tl) != len(tp): mismatches += 1
            objects += len(objs); tasks += len(tp); task_classes.update(t["name"] for t in tp)
        per.append({"file": p.name, "groups": file_groups})
    data = {"schema": "pal4dos-effect-plan-summary-v1", "files": len(files), "files_with_effect_groups": sum(x["groups"] > 0 for x in per), "effect_groups": groups,
            "object_entries": objects, "tasks": tasks, "task_list_param_length_mismatches": mismatches,
            "task_classes": dict(task_classes.most_common()), "per_file_groups": per,
            "scope": "object/task pairing only; no task execution, sampling, random or rendering"}
    (ROOT / "docs" / "EFFECT-PLANS-SUMMARY.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(files), "files;", groups, "effect groups;", objects, "objects;", tasks, "tasks; mismatches", mismatches, "classes", len(task_classes))
    return 0

if __name__ == "__main__": raise SystemExit(main())
