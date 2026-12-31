#!/usr/bin/env python3
"""Check every unique BSP diffuse name against files in that scene directory."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / "input" / "scene-original"

def main() -> int:
    data = json.loads((ROOT / "docs" / "BSP-INVENTORY.json").read_text(encoding="utf-8"))
    entries = hit = 0; missing_names = set(); missing_records = []; all_names = set()
    all_scene_files = [
        p for group in ("world", "combatworld") for p in (SCENES / group).rglob("*")
        if p.is_file() and p.suffix.lower() in (".dds", ".png")
    ]
    for record in data["records"]:
        scene = (SCENES / record["path"]).parent
        files = {p.stem.casefold() for p in scene.iterdir() if p.is_file() and p.suffix.lower() in (".dds", ".png")}
        missing = []
        for name in record["material_texture_names"]:
            entries += 1; all_names.add(name)
            if name.casefold() in files: hit += 1
            else: missing.append(name); missing_names.add(name)
        if missing:
            missing_records.append({"bsp": record["path"], "names": len(record["material_texture_names"]), "missing": missing})
    actor_files = [
        p for p in (ROOT / "input" / "original" / "PALActor").rglob("*")
        if p.is_file() and p.suffix.lower() in (".dds", ".png")
    ]
    result = {"schema": "pal4dos-bsp-texture-coverage-v1", "bsp_count": len(data["records"]),
              "per_bsp_unique_name_entries": entries, "resolved": hit, "missing": entries - hit,
              "distinct_names": len(all_names), "distinct_missing_names": len(missing_names),
              "missing_names": sorted(missing_names), "missing_records": missing_records,
              "elsewhere": {
                  name: sorted(str(p.relative_to(SCENES)) for p in all_scene_files if p.stem.casefold() == name.casefold())
                  for name in sorted(missing_names)
              },
              "actor_candidates": {
                  name: sorted(str(p.relative_to(ROOT / "input" / "original")) for p in actor_files if p.stem.casefold() == name.casefold())
                  for name in sorted(missing_names) if not any(p.stem.casefold() == name.casefold() for p in all_scene_files)
              },
              "scope": "diffuse texture names checked against same extracted scene directory; mask/lightmap/UV animation not checked"}
    (ROOT / "docs" / "BSP-TEXTURE-COVERAGE.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    elsewhere = sum(bool(v) for v in result["elsewhere"].values())
    print(entries, "per-BSP names,", hit, "hit,", entries-hit, "missing;", len(missing_names), "distinct missing;", len(missing_records), "BSPs;", elsewhere, "found elsewhere;",
          [k for k, v in result["elsewhere"].items() if not v])
    return 0

if __name__ == "__main__": raise SystemExit(main())
