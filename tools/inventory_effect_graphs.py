#!/usr/bin/env python3
"""Parse every extracted EFT/HEF with OpenPAL4's reader and record graph totals."""
from __future__ import annotations
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "OpenPAL4" / "tools" / "portable"))
import effect_inventory as ei


def main() -> int:
    root = ROOT / "input" / "original" / "Effect"
    files = [p for p in (root / "script").glob("*") if p.suffix.lower() in (".eft", ".hef")]
    stems = {p.stem.casefold() for p in files if p.suffix.lower() == ".eft"}
    textures = {p.name.casefold() for p in (root / "tex").rglob("*") if p.is_file()}
    nodes = types = timings = texture_refs = nested_labels = external_labels = missing_external = 0
    types = Counter()
    missing_textures = Counter()
    missing_texture_refs = defaultdict(set)
    errors = []
    for path in sorted(files, key=lambda p: p.name.casefold()):
        try:
            tree, consumed = ei.read(path)
            if consumed != path.stat().st_size:
                raise ValueError("file not fully consumed")
            all_nodes = list(ei.walk(tree))
            nodes += len(all_nodes)
            types.update(node["name"] for node in all_nodes if node["name"] not in {"TASK", "TaskList", "TaskParamList"})
            timings += sum(
                isinstance(value, (int, float)) and ("Time" in key or "Life" in key)
                for node in all_nodes for key, value in node["attributes"].items()
            )
            nested = {
                node["attributes"].get("Attr_EffectObject_Label", "").casefold()
                for node in all_nodes if node["name"] == "Effect" and node["attributes"].get("Attr_EffectObject_Label")
            }
            for node in all_nodes:
                for key, value in node["attributes"].items():
                    if not isinstance(value, str) or not value:
                        continue
                    if key == "Attr_EffectObject_Label":
                        if value.casefold() in nested:
                            nested_labels += 1
                        elif value.casefold() in stems:
                            external_labels += 1
                        else:
                            missing_external += 1
                    if key.endswith("Texture"):
                        texture_refs += 1
                        name = Path(value.replace("\\", "/")).name
                        candidates = {name.casefold(), Path(name).stem.casefold() + ".dds"}
                        if not (candidates & textures):
                            missing_textures[value] += 1; missing_texture_refs[value].add(path.name)
        except Exception as error:  # keep working on the rest and record exact file
            errors.append({"file": path.name, "error": str(error)})
    data = {
        "schema": "pal4dos-effect-graph-inventory-v1",
        "scope": "full EFT/HEF graph parse with OpenPAL4 effect_inventory; not rendering",
        "files": len(files), "by_ext": dict(Counter(p.suffix.lower()[1:] for p in files)),
        "errors": errors, "nodes": nodes, "timing_values": timings,
        "top_node_types": dict(types.most_common(30)),
        "effect_object_labels": {"nested": nested_labels, "external_eft": external_labels, "missing": missing_external},
        "texture_refs": texture_refs, "missing_textures": dict(missing_textures),
        "missing_texture_references": {key: sorted(value) for key, value in missing_texture_refs.items()},
    }
    (ROOT / "docs" / "EFFECT-GRAPH-INVENTORY.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"{len(files)} effect files, {nodes} nodes, {timings} timing values, errors={len(errors)}, "
          f"texture refs={texture_refs}, missing={dict(missing_textures)}")
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
