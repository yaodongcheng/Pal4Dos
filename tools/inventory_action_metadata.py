#!/usr/bin/env python3
"""Inventory actor AMF headers and AMD effect-bind-hook string triples."""
from __future__ import annotations
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIGINAL = ROOT / "input" / "original"

def main() -> int:
    script = ORIGINAL / "Effect" / "script"
    effect_names = {p.stem.casefold() for p in script.iterdir() if p.is_file() and p.suffix.lower() in (".eft", ".hef")}
    amf = sorted(ORIGINAL.rglob("*.amf")); amd = sorted(ORIGINAL.rglob("*.amd"))
    amfs = []; valid = 0
    for p in amf:
        data = p.read_bytes(); ok = data[:64].find(b"_pal4__Actor__Action_Message_File__") >= 0; valid += ok
        amfs.append({"path": p.relative_to(ORIGINAL).as_posix(), "bytes": len(data), "header": ok})
    records = []; hooks = Counter(); unresolved = Counter(); bind_count = resolved = nameless = 0
    for p in amd:
        strings = [m.group().decode("ascii", "replace") for m in re.finditer(rb"[ -~]{4,}", p.read_bytes())]
        bindings = []
        for i in range(len(strings) - 2):
            if strings[i + 1] == "bind" and strings[i + 2].startswith("hook_"):
                if strings[i].startswith("hook_"):
                    nameless += 1; continue
                name, hook = strings[i], strings[i + 2]; match = name.casefold() in effect_names
                bindings.append({"effect_string": name, "hook": hook, "resolved_effect": match})
                hooks[hook] += 1; bind_count += 1; resolved += match
                if not match: unresolved[name] += 1
        records.append({"path": p.relative_to(ORIGINAL).as_posix(), "bytes": p.stat().st_size,
                        "strings": strings, "bindings": bindings})
    data = {"schema": "pal4dos-action-metadata-inventory-v1", "amf_files": len(amf), "amf_valid_signature": valid,
            "amf_bytes": sum(x["bytes"] for x in amfs), "amd_files": len(amd),
            "amd_files_with_bindings": sum(bool(x["bindings"]) for x in records),
            "bindings": bind_count, "resolved_effect": resolved, "unresolved_effect_strings": dict(unresolved),
            "nameless_bind_occurrences": nameless,
            "hook_counts": dict(hooks.most_common()), "amf": amfs, "amd": records,
            "scope": "AMF signature/header only (not command-stream decoded); AMD string triple extraction only, not full binary decoder"}
    (ROOT / "docs" / "ACTION-METADATA-INVENTORY.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(amf), "AMF valid", valid, ";", len(amd), "AMD;", bind_count, "bindings;", resolved, "resolved;", dict(unresolved))
    return 0

if __name__ == "__main__": raise SystemExit(main())
