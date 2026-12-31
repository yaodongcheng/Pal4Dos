#!/usr/bin/env python3
"""Extract lightmap texture names from BSP materials and check DDS availability."""
from __future__ import annotations
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pal4_bsp as b

def main() -> int:
    inv = json.loads((ROOT / "docs" / "BSP-INVENTORY.json").read_text(encoding="utf-8"))
    bps_with = entries = hit = 0; names = set(); missing = set(); per_bsp = []
    for record in inv["records"]:
        data = (ROOT / "input" / "scene-original" / record["path"]).read_bytes()
        root = b._chunk(data, 0, len(data)); ch = b._children(data, root[1], root[2])
        mc = b._first(ch, 8); parts = b._children(data, mc[1], mc[2]); mats = [p for p in parts if p[0] == 7]
        found = set()
        for mat in mats:
            for part in b._children(data, mat[1], mat[2]):
                if part[0] != 3: continue
                for ext in b._children(data, part[1], part[2]):
                    if ext[0] == 0x120:
                        found.update(m.decode("ascii", "replace") for m in re.findall(rb"[A-Za-z0-9_.\\/-]*LightingMap[A-Za-z0-9_.\\/-]*", data[ext[1]:ext[2]]))
        if found: bps_with += 1
        names |= found; entries += len(found); per_bsp.append(len(found))
        dds = {p.stem.casefold() for p in (ROOT / "input" / "scene-original" / record["path"]).parent.glob("*.dds")}
        for n in found:
            if n.casefold() in dds: hit += 1
            else: missing.add(n)
    all_files = [p for g in ("world", "combatworld") for p in (ROOT / "input" / "scene-original" / g).rglob("*") if p.is_file() and p.suffix.lower() in (".dds", ".png")]
    candidates = {
        name: sorted(str(p.relative_to(ROOT / "input" / "scene-original")) for p in all_files if p.stem.casefold() == name.casefold())
        for name in sorted(missing) if any(p.stem.casefold() == name.casefold() for p in all_files)
    }
    data = {"schema": "pal4dos-bsp-lightmap-inventory-v1", "bsp_count": len(inv["records"]),
            "bps_with_lightmap_names": bps_with, "per_bsp_name_entries": entries, "distinct_names": len(names),
            "resolved_same_directory": hit, "missing_entries": entries - hit, "distinct_missing_names": len(missing),
            "missing_names": sorted(missing), "elsewhere_any_scene": candidates,
            "scope": "material lightmap names checked against same-directory DDS; elsewhere candidates are not automatically resolved; lightmap rendering not implemented"}
    (ROOT / "docs" / "BSP-LIGHTMAPS.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(bps_with, "BSPs with lightmaps;", entries, "per-BSP name entries;", hit, "resolved;", len(missing), "distinct missing")
    return 0

if __name__ == "__main__": raise SystemExit(main())
