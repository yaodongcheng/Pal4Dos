#!/usr/bin/env python3
"""Sample which H_TY01_2.1 tasks are running and which candidate windows are visible."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def main() -> int:
    schedule = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-SCHEDULE.json").read_text(encoding="utf-8"))
    vis = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-VISIBILITY.json").read_text(encoding="utf-8"))
    rows = schedule["groups"][1]["rows"]; windows = vis["windows"]
    times = [0, .05, .1, .2, .3, .4, .6, .8, 1.0, 1.2, 1.25]
    # Initial scale values from the actual H_TY01_2.1 OxnList definitions
    # (Strip/BillBoard widths .1; RtkPrtStdAtomic was 1). All six ScaleTask
    # entries have Scale_Result=0, documented as a per-second change rate.
    initial_scale = [[.1, .1, .1], [.1, .1, .1], [.1, .1, .1], [.1, .1, .1],
                     [.1, .1, .1], [.1, .1, .1], [1.0, 1.0, 1.0]]
    scales = []
    for oi in range(7):
        task = next((t for t in rows if t["object_index"] == oi and t["class"] == "ScaleTask"), None)
        if task is None:
            scales.append(None); continue
        attrs = next(t for t in json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.json").read_text(encoding="utf-8"))["groups"][1]["tasks"] if t["object_index"] == oi and t["class"] == "ScaleTask")["attrs"]
        rates = [attrs.get("Attr_Task_Scale_x", 0), attrs.get("Attr_Task_Scale_y", 0), attrs.get("Attr_Task_Scale_z", 0)]
        scales.append((task["run_start"], task["finish"], rates))
    # Initial RGBA from the actual H_TY01_2.1 OxnList attributes. All five
    # ChangeColorTask rows have Alpha=1 (per ChangeColorTask::LoadConfig this
    # preserves current RGB, only animating alpha), Rollback=0, Total=0, Time_Bias=0.
    initial_color = [[255,13,0,250], [255,184,176,255], [255,157,136,255], [255,196,185,150],
                     [255,44,6,250], [255,35,30,150], [255,129,125,255]]
    plan_tasks = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.json").read_text(encoding="utf-8"))["groups"][1]["tasks"]
    change_by_object = {}
    rotation_by_object = {}
    for row, task in zip(rows, plan_tasks):
        if task["class"] == "ChangeColorTask":
            attrs = task["attrs"]
            if attrs.get("Attr_Task_ChangeColor_Alpha") != 1 or attrs.get("Attr_Task_ChangeColor_Rollback", 0) != 0 or attrs.get("Attr_Task_ChangeColor_Total", 0) != 0 or attrs.get("Attr_Task_ChangeColor_Time_Bias", 0.0) != 0.0:
                raise ValueError("H_TY01_2 ChangeColor flags no longer match deterministic subset")
            change_by_object[task["object_index"]] = (row["run_start"], row["finish"], attrs["Attr_Task_ChangeColor_End_Alpha"])
        if task["class"] == "RotateTask":
            attrs = task["attrs"]
            if attrs.get("Attr_Task_Rotate_Result", 0) != 0 or attrs.get("Attr_Add_Vel", 0) != 0 or attrs.get("Attr_Task_Rotate_Rollback", 0) != 0 or attrs.get("Attr_Task_Rotate_Time_Bias", 0.0) != 0.0:
                raise ValueError("H_TY01_2 RotateTask flags no longer match deterministic subset")
            rotation_by_object[task["object_index"]] = (row["run_start"], row["finish"],
                                                       [attrs.get("Attr_Task_Rotate_x", 0), attrs.get("Attr_Task_Rotate_y", 0), attrs.get("Attr_Task_Rotate_z", 0)])
    samples = []
    for t in times:
        active = [i for i, r in enumerate(rows) if r["run_start"] <= t < r["finish"]]
        visible = [w["object_index"] for w in windows
                   if w["candidate_visible_window"] and w["candidate_visible_window"][0] <= t < w["candidate_visible_window"][1]]
        object_scales = []
        for oi, item in enumerate(scales):
            if item is None:
                object_scales.append(initial_scale[oi]); continue
            start, finish, rates = item
            elapsed = max(0.0, min(t, finish) - start)
            object_scales.append([round(initial_scale[oi][j] + rates[j] * elapsed, 5) for j in range(3)])
        object_rgba = []
        for oi in range(7):
            color = list(initial_color[oi]); change = change_by_object.get(oi)
            if change and t >= change[0]:
                start, finish, end_alpha = change
                progress = 1.0 if t >= finish else (t - start) / (finish - start)
                color[3] = round(color[3] + (end_alpha - color[3]) * progress)
            object_rgba.append(color)
        object_rotation = [None] * 7
        # Object 5 tdt1 initial Attr_Strip_Rotate_x=90. Result=0 means the
        # configured Rotate_* values are applied as per-second angular velocity
        # (EffectRotateTask::Start, words 26..28 = configured rotation keys).
        rotation = rotation_by_object.get(5)
        if rotation:
            start, finish, velocity = rotation
            elapsed = max(0.0, min(t, finish) - start)
            object_rotation[5] = [round(70 * 0 + 90 + velocity[0] * elapsed, 4),
                                  round(velocity[1] * elapsed, 4), round(velocity[2] * elapsed, 4)]
        samples.append({"t": t, "active_task_indices": active,
                        "visible_object_candidates": visible,
                        "object_scale_xyz": object_scales,
                        "object_rgba_8bit": object_rgba,
                        "object_rotation_deg_where_sampled": object_rotation,
                        "task_count_by_class": {c: sum(rows[i]["class"] == c for i in active)
                                                for c in sorted({rows[i]["class"] for i in active})}})
    data = {"schema": "pal4dos-effect-state-snapshots-v1", "group": vis["group"], "times": times,
            "samples": samples, "boundary": "interval membership + deterministic Scale/alpha/rotation from 60Hz schedule; no original frame comparison"}
    (ROOT / "docs" / "EFFECT-H_TY01_2-SNAPSHOTS.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print([(s["t"], len(s["active_task_indices"]), len(s["visible_object_candidates"])) for s in samples])
    return 0

if __name__ == "__main__": raise SystemExit(main())
