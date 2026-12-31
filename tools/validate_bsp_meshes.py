#!/usr/bin/env python3
"""Validate renderable per-material grouping for every BSP using pal4_bsp.read_mesh."""
from __future__ import annotations
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pal4_bsp

def main() -> int:
    inv = json.loads((ROOT / "docs" / "BSP-INVENTORY.json").read_text(encoding="utf-8"))
    rows = []; total_triangles = total_vertices = total_groups = 0; errors = []
    uv0_checked = uv0_nonfinite_groups = uv0_all_zero_groups = uv0_length_mismatches = 0
    uv1_checked = uv1_all_zero_groups = uv1_length_mismatches = uv1_nonfinite_groups = 0
    for record in inv["records"]:
        path = ROOT / "input" / "scene-original" / record["path"]
        try:
            mesh = pal4_bsp.read_mesh(path.read_bytes())
            triangles = sum(len(group["indices"]) // 3 for group in mesh["materials"])
            vertices = sum(len(group["positions"]) for group in mesh["materials"])
            uv0_checked += len(mesh["materials"])
            if triangles != record["triangles"]: raise ValueError("triangle count mismatch")
            for group in mesh["materials"]:
                if len(group["uvs"]) != len(group["positions"]): uv0_length_mismatches += 1
                if any(not math.isfinite(v) for uv in group["uvs"] for v in uv): uv0_nonfinite_groups += 1
                if not any(u != 0 or v != 0 for u, v in group["uvs"]): uv0_all_zero_groups += 1
                uv1_checked += 1
                if len(group["uv1s"]) != len(group["positions"]): uv1_length_mismatches += 1
                if any(not math.isfinite(v) for uv in group["uv1s"] for v in uv): uv1_nonfinite_groups += 1
                if not any(u != 0 or v != 0 for u, v in group["uv1s"]): uv1_all_zero_groups += 1
            rows.append({"path": record["path"], "triangles": triangles, "grouped_vertices": vertices,
                         "material_groups": len(mesh["materials"])})
            total_triangles += triangles; total_vertices += vertices; total_groups += len(mesh["materials"])
        except Exception as error:
            errors.append({"path": record["path"], "error": str(error)})
    data = {"schema": "pal4dos-bsp-geometry-validation-v1", "bsp_count": len(rows),
            "triangles": total_triangles, "grouped_vertices": total_vertices,
            "material_groups": total_groups, "uv0_group_arrays_checked": uv0_checked,
            "uv0_length_mismatches": uv0_length_mismatches, "uv0_nonfinite_groups": uv0_nonfinite_groups,
            "uv0_all_zero_groups": uv0_all_zero_groups, "uv1_group_arrays_checked": uv1_checked,
            "uv1_length_mismatches": uv1_length_mismatches, "uv1_nonfinite_groups": uv1_nonfinite_groups,
            "uv1_all_zero_groups": uv1_all_zero_groups, "errors": errors, "records": rows}
    (ROOT / "docs" / "BSP-GEOMETRY.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(rows), "BSPs;", total_triangles, "triangles;", total_vertices, "grouped vertices;", total_groups, "groups; errors", len(errors))
    return int(bool(errors))

if __name__ == "__main__": raise SystemExit(main())
