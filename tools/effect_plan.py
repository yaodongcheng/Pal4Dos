#!/usr/bin/env python3
"""Extract a task/object schedule plan for H_TY01_2.eft (no playback yet)."""
from __future__ import annotations
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
import effect_inventory as ei

def walk_nodes(root):
    return list(ei.walk(root))

def main() -> int:
    path = ROOT / "input" / "original" / "Effect" / "script" / "H_TY01_2.eft"
    root, consumed = ei.read(path); nodes = walk_nodes(root)
    groups = []
    for effect in [node for node in nodes if node["name"] == "Effect"]:
        children = {name: child for child in effect["children"] for name in [child["name"]]}
        object_list = next(c for c in effect["children"] if c["name"] == "ObjectList")
        task_list = next(c for c in effect["children"] if c["name"] == "TaskList")
        params = next(c for c in effect["children"] if c["name"] == "TaskParamList")
        oxn = next(c for c in effect["children"] if c["name"] == "OxnList")
        defs = {}
        for node in walk_nodes(oxn):
            label = node["attributes"].get("Attr_Label")
            if label: defs[label] = node["name"]
        objects = []
        for item in object_list["children"]:
            label = item["attributes"].get("ObjectId", "")
            objects.append({"label": label, "class": defs.get(label, "?")})
        tasks = []
        if len(task_list["children"]) != len(params["children"]):
            raise ValueError("TaskList and TaskParamList lengths differ")
        for task, parameter in zip(task_list["children"], params["children"]):
            attrs = dict(parameter["attributes"])
            attrs.pop("Attr_Class_Name", None)
            tasks.append({"object_index": task["attributes"].get("TaskId"), "class": parameter["name"], "attrs": attrs})
        groups.append({"label": effect["attributes"].get("Attr_EffectObject_Label", "H_TY01_2"),
                       "object_count": len(objects), "task_count": len(tasks), "objects": objects,
                       "class_counts": dict(Counter(t["class"] for t in tasks)), "tasks": tasks})
    data = {"schema": "pal4dos-effect-plan-v1", "file": "Effect/script/H_TY01_2.eft", "bytes": path.stat().st_size,
            "effect_groups": len(groups), "object_count": sum(g["object_count"] for g in groups),
            "task_count": sum(g["task_count"] for g in groups), "groups": groups}
    out = ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    lines = ["# H_TY01_2 EFT 时间轴/任务结构计划", "",
             "2026-12-30 · [EFT 图清单](EFFECT-GRAPH-INVENTORY.md) · [JSON](EFFECT-H_TY01_2-PLAN.json)", "",
             "只从原 EFT 读取对象/任务参数，尚未实现任务执行或渲染。", ""]
    for g in groups:
        lines += [f"## {g['label']} · {g['object_count']} objects / {g['task_count']} tasks", "",
                  "| object index | 对象标签 | 类型 |", "| ---: | --- | --- |"]
        for i,o in enumerate(g["objects"]): lines.append(f"| {i} | {o['label']} | {o['class']} |")
        lines += ["", "任务类型：" + ", ".join(f"{k}×{v}" for k,v in g["class_counts"].items()) + ""]
    (ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("groups", len(groups), "objects", data["object_count"], "tasks", data["task_count"])
    return 0

if __name__ == "__main__": raise SystemExit(main())
