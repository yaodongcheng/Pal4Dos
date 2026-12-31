#!/usr/bin/env python3
"""Parse all scenedata .cam / npcInfo.npc record files and record failures."""
from __future__ import annotations
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from inventory_scene_objects import Reader

SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"

def run():
    result = {"schema": "pal4dos-cam-npc-inventory-v1", "cameras": {}, "npcs": {}}
    cam_ok = cam_files = 0; cam_values = 0; errors = []
    for path in sorted(SCENES.rglob("*.cam")):
        cam_files += 1; r = Reader(path.read_bytes())
        try:
            n = r.u32()
            for _ in range(n):
                r.text(); [r.u32() for _ in range(13)]; r.xml_root()
            if r.p != len(r.data): raise ValueError("trailing bytes")
            cam_ok += 1; cam_values += n
        except ValueError as error:
            errors.append({"file": path.relative_to(SCENES).as_posix(), "error": str(error)})
    npc_ok = 0; npcs = 0; npc_scenes = 0
    for path in sorted(SCENES.rglob("npcInfo.npc")):
        r = Reader(path.read_bytes()); n = r.u32()
        for _ in range(n):
            r.text(); r.text(); r.text(); r.point(); r.point(); [r.u32() for _ in range(3)]
            r.xml_root(); r.xml_root()
        if r.p != len(r.data): raise ValueError(f"trailing npc bytes: {path}")
        npc_ok += 1; npcs += n; npc_scenes += bool(n)
    result["cameras"] = {"files": cam_files, "files_ok": cam_ok, "records": cam_values, "errors": errors}
    result["npcs"] = {"files": npc_ok, "records": npcs, "scenes_with_npcs": npc_scenes}
    (ROOT / "docs" / "SCENE-CAM-NPCS.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(result)

if __name__ == "__main__": run()
