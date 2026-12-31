#!/usr/bin/env python3
"""Join Magic/Stunt TARGET_EF names to the actual parsed EFT graph inventory."""
from __future__ import annotations
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
import effect_inventory as ei
from game_database_reader import read_database

def rows(tables, name):
    fields = [f["name"] for f in tables[name]["fields"]]
    return [dict(zip(fields, row)) for row in tables[name]["rows"]]

def main() -> int:
    inv = ei.inventory(ROOT / "input/original/Effect/script")
    by_id = {r["id"].casefold(): r for r in inv["effects"]}
    tables = read_database((ROOT / "input/original/database/Pal4db.db").read_bytes())["tables"]
    result = {"schema": "pal4dos-spell-effect-join-v1", "groups": {}}
    texture_dir = ROOT / "input/original/Effect/tex"
    texture_names = {p.stem.casefold() for p in texture_dir.rglob("*") if p.is_file()}
    for label, table in (("magic", "Magic"), ("stunt", "Stunt")):
        users = defaultdict(list)
        for row in rows(tables, table):
            name = str(row["TARGET_EF"]).strip()
            if name: users[name].append({"id": row["ID"], "name": row["NAME"]})
        entries = []
        for name, used_by in sorted(users.items(), key=lambda kv: kv[0].casefold()):
            record = by_id.get(name.casefold())
            entries.append({"target_effect": name, "used_by": used_by, "graph_found": record is not None,
                            "bytes": record["bytes"] if record else None,
                            "timing_fields": len(record["timing_fields"]) if record else None,
                            "element_counts": record["element_counts"] if record else None})
        refs = Counter(); missing = Counter()
        for entry in entries:
            if not entry["graph_found"]: continue
            root, consumed = ei.read(ROOT / "input/original/Effect/script" / (entry["target_effect"] + ".eft"))
            for node in ei.walk(root):
                for key, value in node["attributes"].items():
                    if isinstance(value, str) and key.endswith("Texture") and value:
                        refs[entry["target_effect"]] += 1
                        if Path(value.replace("\\", "/")).stem.casefold() not in texture_names: missing[value] += 1
        result["groups"][label] = {"unique_targets": len(entries), "found": sum(x["graph_found"] for x in entries),
                                   "missing": [x["target_effect"] for x in entries if not x["graph_found"]],
                                   "total_graph_bytes": sum(x["bytes"] or 0 for x in entries),
                                   "texture_refs": sum(refs.values()), "missing_textures": dict(missing), "entries": entries}
    (ROOT / "docs" / "SPELL-EFFECT-JOIN.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for label, g in result["groups"].items():
        print(label, g["unique_targets"], "targets;", g["found"], "found;", g["total_graph_bytes"], "bytes;", g["missing"])
    return 0

if __name__ == "__main__": raise SystemExit(main())
