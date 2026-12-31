#!/usr/bin/env python3
"""Parse every scenedata .evf event record, including optional event clumps."""
from __future__ import annotations
import json
import struct
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from inventory_scene_objects import Reader

SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"

def optional_clump(r: Reader) -> bool:
    if len(r.data) - r.p < 12 or struct.unpack_from("<I", r.data, r.p)[0] != 16:
        return False
    r.u32(); size = r.u32(); r.u32(); body = r.p; omitted = 0
    def skip(expected):
        if r.u32() != expected: raise ValueError("unexpected event clump child")
        n = r.u32(); r.u32(); r.take(n)
    if r.u32() != 1: raise ValueError("missing event clump struct")
    structure = r.u32(); r.u32()
    if structure < 12 or r.p - 12 + structure > len(r.data): raise ValueError("invalid event clump struct")
    atomics = r.u32(); lights = r.u32(); cameras = r.u32()
    if lights or cameras: raise ValueError("unsupported event clump lights/cameras")
    r.take(structure - 12); skip(14); skip(26)
    for _ in range(atomics):
        if r.u32() != 20: raise ValueError("missing event atomic")
        atomic_size = r.u32(); r.u32(); skip(1)
        if r.u32() != 3: raise ValueError("missing event atomic extension")
        ext = r.u32(); ver = r.u32(); empty = 0; found = False
        for lengths in ((12,12,8,12),(12,8,4),(12,12,4),(8,8)):
            saved = r.p; valid = True
            try:
                for j, length in enumerate(lengths):
                    if r.u32() != 0x2101 + j or r.u32() != length or r.u32() != ver:
                        valid = False; break
            except ValueError: valid = False
            r.p = saved
            if valid and ext == len(lengths) * 12 + sum(lengths):
                found = True; empty = len(lengths); omitted = sum(lengths); break
        physical = empty * 12 if found else ext
        if physical > len(r.data) - r.p: raise ValueError("truncated event atomic extension")
        r.p += physical
        if found and atomic_size < omitted: raise ValueError("invalid event atomic size")
    skip(3)
    if r.p - body + omitted != size: raise ValueError("event clump size mismatch")
    return True

def main() -> int:
    files = sorted(SCENES.rglob("*.evf")); ok = 0; errors = []; total = clumps = 0
    types = Counter(); props = 0; samples = []
    for path in files:
        r = Reader(path.read_bytes())
        try:
            n = r.u32(); file_clumps = 0
            for _ in range(n):
                name = r.text(); shape = r.u32(); etype = r.u32(); effect = r.text()
                fields = [r.u32() for _ in range(2)]; world = r.text(); scene = r.text(); script = r.text()
                count = r.u32()
                if count > 100000 or count * 80 > len(r.data) - r.p: raise ValueError("invalid event property count")
                r.take(count * 80); [r.u32() for _ in range(2)]
                if optional_clump(r): file_clumps += 1
                total += 1; props += count; types[etype] += 1
                if len(samples) < 4: samples.append({"file": path.relative_to(SCENES).as_posix(), "name": name,
                    "shape": shape, "effect_type": etype, "effect": effect, "world": world, "scene": scene,
                    "script": script, "properties": count})
            if r.p != len(r.data): raise ValueError("trailing event bytes")
            ok += 1; clumps += file_clumps
        except Exception as error:
            errors.append({"file": path.relative_to(SCENES).as_posix(), "error": str(error)})
    data = {"schema": "pal4dos-event-inventory-v1", "files": len(files), "files_ok": ok, "records": total,
            "property_rows": props, "clumps": clumps, "effect_types": dict(types), "errors": errors, "samples": samples}
    (ROOT / "docs" / "SCENE-EVENTS.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print({k:v for k,v in data.items() if k not in ("samples", "errors")}, "errors", errors[:6], len(errors))
    return 0

if __name__ == "__main__": raise SystemExit(main())
