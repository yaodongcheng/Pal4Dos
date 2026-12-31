#!/usr/bin/env python3
"""Count collision-floor and collision-wall DFF triangles using pal4_rw."""
from __future__ import annotations
import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pal4_rw

SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"

def main() -> int:
    files = [p for p in SCENES.rglob("*.dff") if p.name.lower().endswith(("_floor.dff", "_wall.dff"))]
    by_kind = defaultdict(lambda: {"files": 0, "triangles": 0, "geometries": 0})
    errors = []
    for path in files:
        kind = "floor" if path.name.lower().endswith("_floor.dff") else "wall"
        try:
            actor = pal4_rw.parse_actor_dff(path.read_bytes())
            tris = sum(len(g.triangles) for g in actor.geometries)
            by_kind[kind]["files"] += 1; by_kind[kind]["triangles"] += tris
            by_kind[kind]["geometries"] += len(actor.geometries)
        except Exception as error:
            errors.append({"file": path.relative_to(SCENES).as_posix(), "error": str(error)})
    data = {"schema": "pal4dos-collision-dff-inventory-v1", "files": len(files),
            "by_kind": dict(by_kind), "errors": errors}
    (ROOT / "docs" / "SCENE-COLLISION.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(dict(by_kind), "errors", len(errors), errors[:4])
    return 0

if __name__ == "__main__": raise SystemExit(main())
