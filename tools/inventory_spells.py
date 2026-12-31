#!/usr/bin/env python3
"""Enumerate Magic/Stunt effect entries and check them against Effect.cpk.

Writes docs/SPELL-INVENTORY.json and docs/SPELL-INVENTORY.md. This is an entry
inventory only: it does not parse EFT/HEF tasks or play any effect.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
DATABASE = ROOT / "input" / "original" / "database" / "Pal4db.db"
EFFECT_SCRIPTS = ROOT / "input" / "original" / "Effect" / "script"
DOCS = ROOT / "docs"


def rows_of(tables: dict, name: str) -> tuple[list[str], list[dict]]:
    table = tables[name]
    fields = [item["name"] for item in table["fields"]]
    return fields, [dict(zip(fields, row)) for row in table["rows"]]


def summarize(
    records: list[dict], files: set[str], fields: tuple[str, ...], check_fields: tuple[str, ...]
) -> dict:
    result = {"rows": len(records)}
    for field in fields:
        values = [str(record[field]).strip() for record in records if str(record[field]).strip()]
        item = {"nonempty": len(values), "unique": len(set(values))}
        if field in check_fields:
            item["resolved"] = sum(value.casefold() in files for value in values)
            item["missing"] = sorted({value for value in values if value.casefold() not in files})
        result[field] = item
    return result


def main() -> int:
    sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
    from game_database_reader import read_database

    tables = read_database(DATABASE.read_bytes())["tables"]
    effect_files = {
        path.stem.casefold(): path.name
        for path in EFFECT_SCRIPTS.glob("*")
        if path.suffix.lower() in (".eft", ".hef")
    }
    magic_fields, magic = rows_of(tables, "Magic")
    stunt_fields, stunts = rows_of(tables, "Stunt")
    skill_fields, skills = rows_of(tables, "Skill")
    data = {
        "schema": "pal4dos-spell-inventory-v1",
        "scope": "entry references only; EFT/HEF playback and skill resolution not implemented",
        "effect_script_files": len(effect_files),
        "magic": {
            **summarize(
                magic, effect_files,
                ("ANIMATION", "EFFECT", "TARGET_EF", "TARGET_BIND"),
                ("EFFECT", "TARGET_EF"),
            ),
            "rows_data": [
                {key: row[key] for key in ("ID", "NAME", "ATTACHED_SKILL", "ANIMATION", "EFFECT", "TARGET_EF", "TARGET_BIND")}
                for row in magic
            ],
        },
        "stunt": {
            **summarize(
                stunts, effect_files,
                ("ANIMATION", "EFFECT", "TARGET_EF", "TARGET_BIND", "MODEL"),
                ("EFFECT", "TARGET_EF"),
            ),
            "ai_cmd_type_counts": dict(Counter(str(row["AI_CMD_TYPE"]) for row in stunts)),
        },
        "skill": summarize(skills, effect_files, ("EF", "EF1", "BIND", "BIND1"), ("EF", "EF1")),
    }
    candidate_files = sorted(effect_files.values())
    candidates = {}
    for section in ("magic", "stunt", "skill"):
        for field, stats in data[section].items():
            if not isinstance(stats, dict): continue
            for name in stats.get("missing", []):
                candidates[name] = sorted(f for f in candidate_files if f.casefold().startswith(name.casefold()))
    data["similar_file_candidates"] = candidates
    (DOCS / "SPELL-INVENTORY.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    magic_target = data["magic"]["TARGET_EF"]
    stunt_target = data["stunt"]["TARGET_EF"]
    md = f"""# 仙术 / 特技特效入口全量清点

2026-12-30 · [研发进展](PROGRESS.md) · [数据 JSON](SPELL-INVENTORY.json) · [飞羽箭原始特效样本](P01-UI-EFFECTS.md)

本轮暂停 BSP 几何的继续实现，先把法术侧的“要对上哪些原版特效”做成全量入口表。只查数据库和 Effect 脚本文件名，**未解析具体 EFT 任务、未播放、未接运行时**。

## 数据库规模

| 表 | 行数 | 关键结果 |
| --- | ---: | --- |
| Magic | 143 | `TARGET_EF` 非空 {magic_target['nonempty']} 条、{magic_target['unique']} 个唯一名，{magic_target['resolved']}/{magic_target['nonempty']} 在 `Effect/script` 中有同名 EFT/HEF；无缺失。`EFFECT` 全为空。|
| Stunt | 218 | `TARGET_EF` 非空 {stunt_target['nonempty']} 条、{stunt_target['unique']} 个唯一名，{stunt_target['resolved']}/{stunt_target['nonempty']} 直接命中；**1 个未命中 `H_483_X01`**，对应 ID 15079「开山斧」，同目录只有近似名 `H_483_X01.1.eft`（未确认是否同效），需后续按原加载规则核实。|
| Skill | 700 | `EF` 4 条中 3 条同名命中（缺 `H_TY05_3`，需核实）、`EF1` 22 条全部命中；`BIND` / `BIND1` 是挂点名。它们与法术状态/触发的关系未解析。|

`Magic.ANIMATION` 有 {data['magic']['ANIMATION']['nonempty']} 条非空、{data['magic']['ANIMATION']['unique']} 个唯一名，**未把它当特效文件字段检查**：其中一部分与 TARGET_EF 同名，另有 X01–X04 等角色动作名（是否来自 PALActor 的 ANM 需再核对）。`Magic.EFFECT` 全空，当前字段证据指向 `TARGET_EF`，不要凭空把 `ANIMATION` 全当特效。

`Stunt.AI_CMD_TYPE` 分布：{data['stunt']['ai_cmd_type_counts']}；四名主角的 25 条中有 24 条进入原版 Stunt 列表（猎兽 type 3 被跳过），此前已在 [P01-UI-EFFECTS.md](P01-UI-EFFECTS.md) 记录。

## 下一阶段

1. 按原始 `TARGET_EF` 引用解析 EFT/HEF 的依赖（纹理、子效果、声音）并提取发射器/任务时间轴。
2. 先做 FlyArrow `H_TY01_2.eft` 之外的通用 EFT 解析器：不能只硬编码一个样本；需覆盖 Magic 的 45 个唯一目标和 Stunt 的 58 个唯一目标（含上述 1 个待核实名）。
3. 另核实 `Magic.ANIMATION` 的 X01–X04 与角色动作/模型的关系，不把“未命中 Effect/script”误报为缺失特效。

## 证据边界

`SPELL-INVENTORY.json` 列出 Magic 的 143 条入口（ID、NAME、ATTACHED_SKILL、ANIMATION、EFFECT、TARGET_EF、TARGET_BIND）及 Stunt/Skill 汇总。它只证明入口名和文件名层面的对应；**没有新实现任何法术播放，也没有把占位/自绘当原版**。
"""
    (DOCS / "SPELL-INVENTORY.md").write_text(md, encoding="utf-8")
    print(
        f"Magic {data['magic']['rows']}: TARGET_EF {magic_target['resolved']}/{magic_target['nonempty']} resolved, "
        f"{len(magic_target['missing'])} missing; Stunt: {stunt_target['resolved']}/{stunt_target['nonempty']} resolved, "
        f"missing {stunt_target['missing']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
