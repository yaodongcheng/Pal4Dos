#!/usr/bin/env python3
"""Read every 16-byte BSP lightmap config (saturation rgb + brightness)."""
from __future__ import annotations
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / "input" / "scene-original"

def main() -> int:
    records = []; invalid = 0
    for p in sorted(SCENES.rglob("*_ltMap.cfg")):
        data = p.read_bytes(); values = struct.unpack("<4f", data) if len(data) == 16 else None
        if values is None or not all(math.isfinite(x) for x in values): invalid += 1
        records.append({"path": p.relative_to(SCENES).as_posix(), "saturation": list(values[:3]) if values else None,
                        "brightness": values[3] if values else None})
    data = {"schema": "pal4dos-bsp-lighting-config-v1", "files": len(records), "invalid": invalid,
            "world": sum(r["path"].startswith("world/") for r in records),
            "combatworld": sum(r["path"].startswith("combatworld/") for r in records),
            "records": records}
    (ROOT / "docs" / "BSP-LIGHTING.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(records), "configs; world", data["world"], "combatworld", data["combatworld"], "invalid", invalid)
    return 0

if __name__ == "__main__": raise SystemExit(main())
