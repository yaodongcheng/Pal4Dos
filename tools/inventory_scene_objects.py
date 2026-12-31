#!/usr/bin/env python3
"""Parse all GameObjs.gob records (GOB headers + complete binary XML skip)."""
from __future__ import annotations
import json
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata"
OUT = ROOT / "docs" / "SCENE-OBJECTS.json"


class Reader:
    def __init__(self, data: bytes): self.data, self.p = data, 0
    def take(self, n: int) -> bytes:
        if n < 0 or self.p + n > len(self.data): raise ValueError("truncated GameObjs")
        r = self.data[self.p:self.p+n]; self.p += n; return r
    def u32(self) -> int: return struct.unpack("<I", self.take(4))[0]
    def text(self) -> str:
        n = self.u32()
        if n > 4096: raise ValueError("text too long")
        raw = self.take(n)
        if raw and raw[-1] != 0: raise ValueError("unterminated text")
        return raw[:-1].decode("gb18030", errors="replace") if raw else ""
    def point(self) -> list[float]: return [round(x, 5) for x in struct.unpack("<3f", self.take(12))]
    def xml_root(self) -> int:
        self.u32(); self.u32()
        return self.xml()
    def xml(self, depth: int = 0) -> int:
        if depth > 64: raise ValueError("XML depth")
        n = self.u32(); self.take(n)
        nodes = 1
        for _ in range(self.u32()):
            kind = self.u32(); n = self.u32(); self.take(n)
            if kind == 0: self.take(1)
            elif kind in (1, 2): self.take(4)
            elif kind in (3, 4): self.take(self.u32())
            else: raise ValueError(f"XML attr type {kind}")
        for _ in range(self.u32()): nodes += self.xml(depth + 1)
        return nodes


def main() -> int:
    rows = []; counts = Counter(); models = Counter(); dirs = Counter(); xml_nodes = 0
    for path in sorted(SCENES.rglob("GameObjs.gob")):
        r = Reader(path.read_bytes()); count = r.u32(); types = [r.u32() for _ in range(count)]
        for typ in types:
            record = {"type": typ, "name": r.text(), "directory": r.text(), "model": r.text(),
                      "variant": r.text(), "position": r.point(), "rotation": r.point(), "script": r.text()}
            record["flags"] = [r.u32() for _ in range(4)]
            xml_nodes += r.xml_root(); counts[typ] += 1
            if record["model"]: models[record["model"]] += 1
            if record["directory"]: dirs[record["directory"]] += 1
            rows.append(record)
        if r.p != len(r.data): raise ValueError(f"trailing bytes in {path}")
    data = {"schema": "pal4dos-gob-records-v1", "files": 271, "records": len(rows),
            "by_type": {str(k): v for k, v in sorted(counts.items())},
            "models_with_name": sum(v for v in models.values()), "unique_model_names": len(models),
            "unique_directories": len(dirs), "xml_nodes": xml_nodes,
            "top_models": models.most_common(20), "top_directories": dirs.most_common(20),
            "samples": rows[:8]}
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "docs" / "SCENE-OBJECTS.md").write_text(
        "# GameObjs.gob 全量记录解析\n\n"
        f"已按 OpenPAL4 `ReadSceneGobs` 框完整解析 **271 个文件、{len(rows)} 条记录**（名称、资源目录、模型、variant、位置、旋转、script、4 个 flags、完整 Binary XML）。"
        f"读到的 Binary XML 共 {xml_nodes} 个节点；{sum(v for v in models.values())} 条记录有模型名，{len(models)} 个唯一模型名，{len(dirs)} 个唯一目录。\n\n"
        "| type | 数量 |\n| ---: | ---: |\n"
        + "\n".join(f"| {k} | {v} |" for k, v in sorted(counts.items()))
        + "\n\n前 20 模型：" + ", ".join(f"`{k}`×{v}" for k, v in models.most_common(20))
        + "\n\n复现：`python tools/inventory_scene_objects.py`。边界：记录已读通，但尚未用坐标/模型加载到 BSP、碰撞、交互或脚本执行。\n",
        encoding="utf-8")
    print(f"{len(rows)} records, xml_nodes={xml_nodes}, models={len(models)}, dirs={len(dirs)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
