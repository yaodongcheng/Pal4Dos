#!/usr/bin/env python3
"""Deterministic 60 Hz wait/run scheduler over the parsed H_TY01_2 task list.

Only phases and times are computed; visual state changes are not applied yet.
Follows GomTaskContainer::Update ordering for wait modes 1/2/3.
"""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLAN = ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.json"


def schedule(tasks: list[dict], dt: float = 1.0 / 60.0, max_frames: int = 3600) -> dict:
    state = [{"phase": 2, "wait": 0.0, "total": 0.0, "run": 0.0, "finish": None,
              "start": None} for _ in tasks]
    for frame in range(max_frames):
        for i, (task, s) in enumerate(zip(tasks, state)):
            attrs = task["attrs"]
            mode = attrs.get("Attr_Task_Wait_Mode", 0)
            wait_time = attrs.get("Attr_Task_Wait_Time", 0.0)
            expect = attrs.get("Attr_Task_Expect_Time", 0.0)
            if s["phase"] == 2:
                s["total"] += dt; s["wait"] += dt
                previous = state[i - 1] if i else None
                if mode == 1 and previous is not None:
                    complete = previous["phase"] == 4 and (s["wait"] - previous["finish"]) > wait_time
                elif mode in (1, 2):
                    complete = s["wait"] >= wait_time
                elif mode == 3:
                    complete = True
                else:
                    complete = False
                if complete:
                    s["phase"] = 3
                    s["start"] = round((frame + 1) * dt, 6)
            elif s["phase"] == 3:
                s["total"] += dt; s["run"] += dt
                if expect >= 0 and s["run"] >= expect:
                    s["finish"] = round(s["total"], 6); s["phase"] = 4
        if all(s["phase"] == 4 for s in state):
            break
    else:
        raise ValueError("tasks did not finish in frame cap")
    return {
        "dt": dt, "frames": frame + 1, "seconds": round((frame + 1) * dt, 6),
        "rows": [
            {"object_index": task["object_index"], "class": task["class"],
             "mode": task["attrs"].get("Attr_Task_Wait_Mode"), "wait_time": task["attrs"].get("Attr_Task_Wait_Time"),
             "expect_time": task["attrs"].get("Attr_Task_Expect_Time"),
             "run_start": s["start"], "finish": s["finish"], "final_phase": s["phase"]}
            for task, s in zip(tasks, state)
        ],
    }


def main() -> int:
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    result = {"schema": "pal4dos-effect-schedule-v1", "file": plan["file"], "groups": []}
    for group in plan["groups"]:
        scheduled = schedule(group["tasks"])
        scheduled["label"] = group["label"]
        result["groups"].append(scheduled)
    out = ROOT / "docs" / "EFFECT-H_TY01_2-SCHEDULE.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    lines = ["# H_TY01_2 · 60Hz 任务调度采样", "",
             "按 `GomTaskContainer::Update` 的等待→运行→结束 phase 与 wait_mode 1/2/3 规则模拟；只算时间，不应用对象状态。", ""]
    for group in result["groups"]:
        lines += [f"## {group['label']} · {group['frames']} 帧 / {group['seconds']} 秒", "",
                  "| object | task | start(s) | finish(s) |", "| ---: | --- | ---: | ---: |"]
        for row in group["rows"]:
            lines.append(f"| {row['object_index']} | {row['class']} | {row['run_start']:.6f} | {row['finish']:.6f} |")
        lines.append("")
    (ROOT / "docs" / "EFFECT-H_TY01_2-SCHEDULE.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print([(g["label"], g["frames"], g["seconds"]) for g in result["groups"]])
    return 0

if __name__ == "__main__": raise SystemExit(main())
