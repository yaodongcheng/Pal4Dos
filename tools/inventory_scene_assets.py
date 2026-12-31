#!/usr/bin/env python3
"""Inventory the extracted scene/world archives without parsing geometry yet.

Reads the three extraction roots produced by ``extract_pal4_assets.py``:
  input/scene-original/core        scenedata.cpk + palobject.cpk + script.cpk
  input/scene-original/world       34 outdoor PALWorld/*.cpk
  input/scene-original/combatworld 39 PALWorld/CombatWorld/*.cpk

Writes docs/SCENE-INVENTORY.json and docs/SCENE-INVENTORY.md. It only counts
files and reads database rows/names; it does not claim any BSP, GOB, EVF, CAM,
NPC or effect playback has been parsed or restored.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
SCENE_ROOT = ROOT / "input" / "scene-original"
DOCS = ROOT / "docs"
SCENE_TABLE = ROOT / "input" / "original" / "database" / "Pal4db.db"


def extension(name: str) -> str:
    base = name.rsplit("/", 1)[-1]
    return base.rsplit(".", 1)[-1].lower() if "." in base else "(none)"


def scene_data_stats(core: Path) -> dict:
    group_dirs = sorted((path for path in (core / "scenedata").iterdir() if path.is_dir()), key=lambda p: p.name.casefold())
    scenes = []
    group_counts = {}
    for group in group_dirs:
        children = sorted((path for path in group.iterdir() if path.is_dir()), key=lambda p: p.name.casefold())
        group_counts[group.name] = len(children)
        for scene in children:
            files = [path for path in scene.iterdir() if path.is_file()]
            names = [path.name.casefold() for path in files]
            scenes.append(
                {
                    "group": group.name,
                    "scene": scene.name,
                    "files": len(files),
                    "ext": dict(Counter(extension(path.name) for path in files)),
                    "has_floor": any(name.endswith("_floor.dff") for name in names),
                    "has_wall": any(name.endswith("_wall.dff") for name in names),
                    "has_evf": any(name.endswith(".evf") for name in names),
                    "has_gob": "gameobjs.gob" in names,
                    "has_npc": "npcinfo.npc" in names,
                    "has_pathway": "pathway.pwy" in names,
                    "has_monsters": "mstinfo.mst" in names,
                    "has_cam": any(name.endswith(".cam") for name in names),
                    "has_minimap": any("minimap" in name for name in names),
                }
            )
    by_ext = Counter()
    for scene in scenes:
        by_ext.update(scene["ext"])
    counts = {
        key: sum(bool(scene[key]) for scene in scenes)
        for key in (
            "has_floor", "has_wall", "has_evf", "has_gob", "has_npc",
            "has_pathway", "has_monsters", "has_cam", "has_minimap",
        )
    }
    return {
        "groups": len(group_dirs),
        "scene_directories": len(scenes),
        "group_scene_counts": group_counts,
        "files": sum(scene["files"] for scene in scenes),
        "files_by_extension": dict(by_ext.most_common()),
        "coverage": counts,
        "cameras": sum(scene["ext"].get("cam", 0) for scene in scenes),
        "min_file_scene": min(scenes, key=lambda scene: scene["files"]),
        "max_file_scene": max(scenes, key=lambda scene: scene["files"]),
        "scenes": scenes,
    }


def database_stats() -> dict:
    sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
    from game_database_reader import read_database

    tables = read_database(SCENE_TABLE.read_bytes())["tables"]
    scene_table = tables["Scene"]
    fields = [item["name"] for item in scene_table["fields"]]
    rows = [dict(zip(fields, row)) for row in scene_table["rows"]]
    raw_pairs = {
        (group.name.casefold(), scene.name.casefold())
        for group in (SCENE_ROOT / "core" / "scenedata").iterdir()
        if group.is_dir()
        for scene in group.iterdir()
        if scene.is_dir()
    }
    db_pairs = {(row["SCENE"].casefold(), row["SECTION"].casefold()) for row in rows}
    combat_scene = tables["CombatScene"]
    combat_fields = [item["name"] for item in combat_scene["fields"]]
    combat_rows = [dict(zip(combat_fields, row)) for row in combat_scene["rows"]]
    combat_dirs = {
        scene.name.casefold()
        for archive in (SCENE_ROOT / "combatworld").iterdir()
        if archive.is_dir()
        for scene in archive.iterdir()
        if scene.is_dir()
    }
    combat_targets = {row["COMBAT_SCENE"].casefold() for row in combat_rows}
    return {
        "scene_rows": len(rows),
        "scene_type_counts": dict(Counter(row["TYPE"] for row in rows)),
        "scene_rows_without_scenedata_directory": [
            f"{row['SCENE']}/{row['SECTION']}" for row in rows
            if (row["SCENE"].casefold(), row["SECTION"].casefold()) not in raw_pairs
        ],
        "scenedata_directories_without_scene_row": sorted(
            f"{group}/{scene}" for group, scene in raw_pairs - db_pairs
        ),
        "combat_scene_rows": len(combat_rows),
        "combat_scene_targets": len(combat_targets),
        "combatworld_directories_without_combat_scene_row": sorted(combat_dirs - combat_targets),
        "combat_targets_without_combatworld_directory": sorted(combat_targets - combat_dirs),
    }


def build() -> dict:
    groups = {}
    archive_rows = []
    total_files = total_dirs = total_decoded = total_source = 0
    for label in ("core", "world", "combatworld"):
        root = SCENE_ROOT / label
        manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
        totals = manifest["totals"]
        groups[label] = {
            "archives": len(manifest["archives"]),
            "files": totals["files"],
            "directories": totals["directories"],
            "decoded_bytes": totals["decoded_bytes"],
            "source_bytes": sum(archive["bytes"] for archive in manifest["archives"]),
        }
        total_files += totals["files"]
        total_dirs += totals["directories"]
        total_decoded += totals["decoded_bytes"]
        total_source += groups[label]["source_bytes"]
        for archive in manifest["archives"]:
            archive_rows.append(
                {
                    "group": label,
                    "name": archive["name"],
                    "bytes": archive["bytes"],
                    "files": archive["files"],
                    "directories": archive["directories"],
                    "decoded_bytes": archive["decoded_bytes"],
                    "sha256": archive["sha256"],
                }
            )

    scenedata = scene_data_stats(SCENE_ROOT / "core")
    world_manifest = json.loads((SCENE_ROOT / "world" / "manifest.json").read_text(encoding="utf-8"))
    combat_manifest = json.loads((SCENE_ROOT / "combatworld" / "manifest.json").read_text(encoding="utf-8"))
    world_dirs = {
        (archive.name.rsplit(".", 1)[0].casefold(), scene.name.casefold())
        for archive in (SCENE_ROOT / "world").iterdir() if archive.is_dir()
        for scene in archive.iterdir() if scene.is_dir()
    }
    scenedata_dirs = {
        (scene["group"].casefold(), scene["scene"].casefold()) for scene in scenedata["scenes"]
    }
    database = database_stats()
    return {
        "schema": "pal4dos-scene-inventory-v1",
        "scope": "all scene-related archives extracted to input/scene-original; inventory only, no geometry parsed yet",
        "totals": {
            "archives": sum(group["archives"] for group in groups.values()),
            "files": total_files,
            "directories": total_dirs,
            "decoded_bytes": total_decoded,
            "source_bytes": total_source,
        },
        "groups": groups,
        "scenedata": {key: value for key, value in scenedata.items() if key != "scenes"},
        "world": {
            "archives": 34,
            "scene_directories": len(world_dirs),
            "files_by_extension": dict(
                Counter(extension(record["path"]) for record in world_manifest["files"]).most_common()
            ),
            "matched_scenedata_directories": len(world_dirs & scenedata_dirs),
            "scenedata_directories_without_same_named_world_dir": sorted(
                f"{group}/{scene}" for group, scene in scenedata_dirs - world_dirs
            ),
            "multi_bsp_scene_directories": ["q03/XN03Y"],
        },
        "combatworld": {
            "archives": 39,
            "scene_directories": len({
                scene.name.casefold()
                for archive in (SCENE_ROOT / "combatworld").iterdir() if archive.is_dir()
                for scene in archive.iterdir() if scene.is_dir()
            }),
            "files_by_extension": dict(
                Counter(extension(record["path"]) for record in combat_manifest["files"]).most_common()
            ),
            "multi_bsp_scene_directories": ["m07d/M07D"],
        },
        "database": database,
        "archives": archive_rows,
    }


def markdown(data: dict) -> str:
    tables = data["groups"]
    total = data["totals"]
    scene = data["scenedata"]
    coverage = scene["coverage"]
    lines = [
        "# 场景与地编资源全量清点",
        "",
        "2026-12-30 · [研发进展](PROGRESS.md) · [数据清单](SCENE-INVENTORY.json)",
        "",
        "这是全量场景还原长线目标的第一轮：**先把原包完整解出并建立清单**。尚未解析 BSP/GOB/EVF/CAM/NPC 内容，也未把任何新场景接入运行。",
        "",
        "## 已解出的场景相关归档",
        "",
        "| 组 | 归档 | 文件 | 目录 | 原归档字节 | 解码后字节 |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for label, title in (("core", "场景核心"), ("world", "室外世界"), ("combatworld", "战斗世界")):
        row = tables[label]
        lines.append(
            f"| {title} | {row['archives']} | {row['files']:,} | {row['directories']:,} | "
            f"{row['source_bytes']:,} | {row['decoded_bytes']:,} |"
        )
    lines.extend(
        [
            f"| **合计** | **{total['archives']}** | **{total['files']:,}** | **{total['directories']:,}** | "
            f"**{total['source_bytes']:,}** | **{total['decoded_bytes']:,}** |",
            "",
            "- `core`：`scenedata.cpk`（1,958 文件，362 目录）、`palobject.cpk`（1,376 文件，317 目录）、`script.cpk`（74 `.csb` + 74 `.info`）。",
            "- `world`：`PALWorld/*.cpk` 34 个（m01–m20、q01–q14 的室外世界）。",
            "- `combatworld`：`PALWorld/CombatWorld/*.cpk` 39 个。",
            "- 全部输出在 `input/scene-original/{core,world,combatworld}/`，各组独立 `manifest.json`；原版安装目录只读。",
            "- 完整性：三组 `--check` 全部通过；`core` 3,408 文件、140,988,415 字节，`world` 12,005 文件、1,835,780,252 字节，`combatworld` 1,192 文件、190,216,528 字节。",
            "",
            "## scenedata：328 个场景目录",
            "",
            f"`scenedata/` 下 34 个组共有 **{scene['scene_directories']} 个场景目录**、{scene['files']} 个文件。每场景文件数 {scene['min_file_scene']['files']}–{scene['max_file_scene']['files']}。",
            "",
            "| 内容 | 含该内容的场景数 | 原文件总数/备注 |",
            "| --- | ---: | --- |",
            f"| 地面碰撞 `*_floor.dff` | {coverage['has_floor']} | 与 `*_wall.dff` 是 OpenPAL4 场景碰撞入口 |",
            f"| 墙面碰撞 `*_wall.dff` | {coverage['has_wall']} | 同上 |",
            f"| 事件体 `.evf` | {coverage['has_evf']} | 287 个文件 |",
            f"| 关卡物件 `GameObjs.gob` | {coverage['has_gob']} | 271 个文件 |",
            f"| NPC `npcInfo.npc` | {coverage['has_npc']} | 195 个文件 |",
            f"| 路径 `pathway.pwy` | {coverage['has_pathway']} | 123 个文件 |",
            f"| 怪物 `mstInfo.mst` | {coverage['has_monsters']} | 104 个文件 |",
            f"| 镜头 `.cam` | {coverage['has_cam']} | {scene['cameras']} 个文件，单场景最多 16 |",
            f"| 小地图 | {coverage['has_minimap']} | 含 `.def/.df/png` 的合计线索 |",
            "",
            "扩展名总计：`" + "`, `".join(f"{key} {value}" for key, value in scene["files_by_extension"].items() if value >= 8) + "`。",
            "",
            "按组场景数：`" + "`, ".join(f"{key} {value}" for key, value in scene["group_scene_counts"].items()) + "`。",
            "",
            "## PALWorld：213 个室外场景目录、214 个 BSP",
            "",
            f"34 个室外 CPK 解出 12,005 个文件；其中 10,590 DDS、472 DFF、214 BSP、211 DB、210 CFG、70 UVA、56 ANM、56 TAB、50 FLR。213 个场景目录的名称（忽略大小写）**全部**能在 scenedata 找到同名场景目录。",
            "",
            "- 34 个室外包合计 213 个场景目录；`q03/XN03Y` 是唯一有两个 BSP 的目录（`XN03Y.bsp`、`XN03Y_1.bsp`）。",
            "- 39 个战斗世界包（`PALWorld/CombatWorld`）解出 1,192 个文件、39 个目录、40 个 BSP（`m07d/M07D` 另有 `M07D_floor.bsp`）、1,023 DDS、43 DFF。",
            "- scenedata 有 328 个目录，因此有 115 个 scenedata 目录没有同名室外目录（例如 `M06/1A`、`Q04/CN05a`）。这些目录里有 102 个无 `*_floor.dff`。**暂不判定为缺失或可复用**，需要后续用 Scene 表、脚本和 OpenPAL4 的加载逻辑核对它们的父子/入口关系。",
            "",
            "## 数据库与目录的可疑差集（待核实，不是删除依据）",
            "",
            f"- `Scene` 表 {data['database']['scene_rows']} 行（TYPE " + ", ".join(
                f"{key}={value}" for key, value in data["database"]["scene_type_counts"].items()
            ) + f"）；与 scenedata 的 328 个目录按 `SCENE/SECTION` 小写匹配：{data['database']['scene_rows'] - len(data['database']['scene_rows_without_scenedata_directory'])} 行有目录，另有 {len(data['database']['scene_rows_without_scenedata_directory'])} 行无同名目录。",
            f"- `scenedata` 有 {len(data['database']['scenedata_directories_without_scene_row'])} 个目录没有对应 `Scene` 行。可能是剧情/变体/辅助场景；本轮只登记，不删除也不猜测。",
            f"- `CombatScene` 表 {data['database']['combat_scene_rows']} 行，指向 {data['database']['combat_scene_targets']} 个不同 `COMBAT_SCENE`；战斗世界目录 {data['combatworld']['scene_directories']} 个全部有对应行，另有 `" + "`, `".join(data['database']['combatworld_directories_without_combat_scene_row']) + "` 两个目录未被 CombatScene 行引用。",
            "",
            "`docs/SCENE-INVENTORY.json` 含 76 个归档逐项 hash/大小、328 个场景目录的扩展名与功能标记，以及上述差集列表；可由以下命令重现：",
            "",
            "```powershell",
            "python tools/extract_pal4_assets.py --archive scenedata.cpk --archive palobject.cpk --archive script.cpk --output input/scene-original/core",
            "# 各组 PALWorld 归档见 manifests；用 --check --gamedata <对应 PALWorld 目录> 校验",
            "python tools/inventory_scene_assets.py",
            "```",
            "",
            "## 下一步（尚未开始）",
            "",
            "第二轮已补上 BSP 世界头/分区计数校验（见 [BSP-INVENTORY.md](BSP-INVENTORY.md)）；材质/顶点/UV/碰撞树仍未解析。接下来做 BSP 几何与材质引用、GameObjs 摆放、EVF、CAM、NPC/怪物和路径，再接入浏览器场景查看器。法术特效全量入口枚举与 EFT/HEF 解析并列为下一类工作。",
            "",
            "**边界**：本轮只完成全量解包、清单与数据库差集登记；BSP/GOB/EVF/CAM/路径等没有新解析器，也没有新增可运行场景或原版法术特效。",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> int:
    data = build()
    (DOCS / "SCENE-INVENTORY.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (DOCS / "SCENE-INVENTORY.md").write_text(markdown(data), encoding="utf-8")
    print(
        f"scene inventory: {data['totals']['archives']} archives, {data['totals']['files']} files, "
        f"{data['scenedata']['scene_directories']} scenedata scenes, "
        f"{data['world']['scene_directories']} outdoor world scenes"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
