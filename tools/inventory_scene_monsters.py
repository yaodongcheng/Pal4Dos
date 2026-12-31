#!/usr/bin/env python3
"""Parse all mstInfo.mst records with the MonsterInfoRecord sequence."""
from __future__ import annotations
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from inventory_scene_objects import Reader

SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"

def main() -> int:
    files = sorted(SCENES.rglob("mstInfo.mst")); records = values = 0; resources = set(); samples = []
    for path in files:
        r = Reader(path.read_bytes()); n = r.u32()
        for _ in range(n):
            name = r.text(); resource = r.text(); r.point(); r.point()
            fields = [r.u32() for _ in range(5)]; count = fields[4]
            if count > 1_000_000: raise ValueError(f"invalid monster value count: {path}")
            if count: r.take(count * 4); values += count
            r.xml_root(); r.xml_root(); records += 1; resources.add(resource)
            if len(samples) < 4:
                samples.append({"file": path.relative_to(SCENES).as_posix(), "name": name,
                                "resource": resource, "fields": fields, "values": count})
        if r.p != len(r.data): raise ValueError(f"trailing monster bytes: {path}")
    data = {"schema": "pal4dos-monster-inventory-v1", "files": len(files), "records": records,
            "value_words": values, "unique_resources": len(resources), "samples": samples}
    (ROOT / "docs" / "SCENE-MONSTERS.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(files), "files;", records, "records;", values, "value words;", len(resources), "resources")
    return 0

if __name__ == "__main__": raise SystemExit(main())
