#!/usr/bin/env python3
"""Join all parsed scene metadata into one per-scene coverage matrix."""
from __future__ import annotations
import json
import struct
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"
DOCS = ROOT / "docs"

def count(path: Path) -> int:
    b = path.read_bytes()
    return struct.unpack_from("<I", b)[0] if len(b) >= 4 else -1

def main() -> int:
    bsp = json.loads((DOCS / "BSP-INVENTORY.json").read_text(encoding="utf-8"))
    missing_by_bsp = {r["bsp"]: r["missing"] for r in json.loads((DOCS / "BSP-TEXTURE-COVERAGE.json").read_text(encoding="utf-8"))["missing_records"]}
    by_world = {}
    for r in bsp["records"]:
        p = Path(r["path"]); by_world[(p.parts[1].casefold(), p.parent.name.casefold())] = r
    world_names = defaultdict(set)
    for g, s in by_world: world_names[g].add(s)
    rows = []
    for group in sorted((p for p in SCENES.iterdir() if p.is_dir()), key=lambda p: p.name.casefold()):
        for scene in sorted((p for p in group.iterdir() if p.is_dir()), key=lambda p: p.name.casefold()):
            files = {p.name.casefold(): p for p in scene.iterdir() if p.is_file()}
            w = by_world.get((group.name.casefold(), scene.name.casefold()))
            candidates = sorted((n for n in world_names[group.name.casefold()] if scene.name.casefold().startswith(n)), key=len, reverse=True)
            gob = files.get("gameobjs.gob"); evfs = [p for n, p in files.items() if n.endswith(".evf")]
            npc = files.get("npcinfo.npc"); mst = files.get("mstinfo.mst"); pwy = files.get("pathway.pwy")
            row = {"group": group.name, "scene": scene.name, "files": len(files),
                   "gobs": count(gob) if gob else 0, "npcs": count(npc) if npc else 0,
                   "events": sum(count(p) for p in evfs), "monsters": count(mst) if mst else 0,
                   "paths": count(pwy) if pwy else 0,
                   "cams": sum(n.endswith(".cam") for n in files),
                   "floor": any(n.endswith("_floor.dff") for n in files),
                   "wall": any(n.endswith("_wall.dff") for n in files),
                   "world_bsp": w["path"] if w else None,
                   "world_parent_candidate": None if w else (candidates[0] if candidates else None),
                   "bsp_triangles": w["triangles"] if w else None,
                   "bsp_materials": w["materials"] if w else None,
                   "texture_missing": len(missing_by_bsp.get(w["path"], [])) if w else None}
            rows.append(row)
    data = {"schema": "pal4dos-scene-matrix-v1", "rows": rows, "scene_count": len(rows)}
    (DOCS / "SCENE-MATRIX.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    lines = ["# 场景覆盖总表", "", "2026-12-30 · [场景清单](SCENE-INVENTORY.md) · [JSON](SCENE-MATRIX.json)", "",
             "每个 scenedata 场景一行：GOB/NPC/事件/怪物/路径为文件头记录数，cams 为 .cam 文件数；BSP 三角面/材质/缺贴图只在 213 个有同名世界目录的场景有值。**未映射的 115 个场景是否复用其他 BSP 尚未确认。**", "",
             "| 组 | 场景 | 文件 | GOB | NPC | EVF | 怪 | 路径 | CAM | floor | wall | BSP 三角面 | 材质 | 缺贴图 |",
             "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |"]
    for r in rows:
        lines.append(f"| {r['group']} | {r['scene']} | {r['files']} | {r['gobs']} | {r['npcs']} | {r['events']} | {r['monsters']} | {r['paths']} | {r['cams']} | {'✓' if r['floor'] else '—'} | {'✓' if r['wall'] else '—'} | {r['bsp_triangles'] or '—'} | {r['bsp_materials'] or '—'} | {r['texture_missing'] if r['texture_missing'] is not None else '—'} |")
    lines += ["", "汇总：", f"- scenedata 场景 {len(rows)}，其中带同名 BSP {sum(r['world_bsp'] is not None for r in rows)}。",
              f"- GOB 总数 {sum(r['gobs'] for r in rows)}，NPC 总数 {sum(r['npcs'] for r in rows)}，EVF 总数 {sum(r['events'] for r in rows)}，怪物总数 {sum(r['monsters'] for r in rows)}，路径记录总数 {sum(r['paths'] for r in rows)}，CAM 文件数 {sum(r['cams'] for r in rows)}。",
              f"- 有缺贴图 BSP 的场景：{sum(bool(r['texture_missing']) for r in rows)}（共 15 条名称记录，详见贴图覆盖表）。",
              f"- 115 个无同名 BSP 的场景中，{sum(r['world_parent_candidate'] is not None for r in rows)} 个名称是某同名组 world 场景的前缀（候选，如 M06/1A→M06/1）；仍无任何前缀候选的只有 {sum(r['world_bsp'] is None and r['world_parent_candidate'] is None for r in rows)} 个：Q07/N01、Q09/N04（两者有 floor/wall DFF，可能不是普通 BSP 场景）。这只是命名线索，不是加载语义结论。"]
    (DOCS / "SCENE-MATRIX.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(len(rows), "rows; with BSP", sum(r["world_bsp"] is not None for r in rows), "gobs", sum(r["gobs"] for r in rows), "npcs", sum(r["npcs"] for r in rows), "events", sum(r["events"] for r in rows), "monsters", sum(r["monsters"] for r in rows), "paths", sum(r["paths"] for r in rows))
    return 0

if __name__ == "__main__": raise SystemExit(main())
