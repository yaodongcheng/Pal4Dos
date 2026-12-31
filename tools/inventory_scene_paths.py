#!/usr/bin/env python3
"""Parse all scenedata pathway.pwy files using the PathwayRecord::Load layout."""
from __future__ import annotations
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from inventory_scene_objects import Reader

SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"

def main() -> int:
    files = sorted(SCENES.rglob("pathway.pwy")); records = points = empty = 0; samples = []
    for path in files:
        r = Reader(path.read_bytes()); count = r.u32(); file_records = 0
        for _ in range(count):
            name = r.text(); marker = r.u32()
            if marker == 0:
                empty += 1; continue
            radius = struct.unpack("<f", struct.pack("<I", r.u32()))[0]
            kind = r.take(1)[0]; n = r.u32()
            if n > 100000 or n * 12 > len(r.data) - r.p: raise ValueError(f"invalid point count: {path}")
            pts = [r.point() for _ in range(n)]
            records += 1; file_records += 1; points += n
            if len(samples) < 5: samples.append({"file": path.relative_to(SCENES).as_posix(), "name": name,
                                                  "grid_marker": marker, "radius": radius, "kind": kind,
                                                  "points": n, "first_point": pts[0] if pts else None})
        if r.p != len(r.data): raise ValueError(f"trailing bytes: {path}")
    data = {"schema": "pal4dos-pathway-inventory-v1", "files": len(files), "records": records,
            "points": points, "empty_marker_records": empty, "samples": samples}
    (ROOT / "docs" / "SCENE-PATHWAYS.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(data["files"], "files;", records, "pathways;", points, "points;", empty, "empty markers")
    return 0

if __name__ == "__main__": raise SystemExit(main())
