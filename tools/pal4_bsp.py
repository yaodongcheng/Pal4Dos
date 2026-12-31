#!/usr/bin/env python3
"""Read the structure and drawable geometry of extracted PAL4 BSP worlds.

This ports the chunk framing and the world/plane/sector count validation from
OpenPAL4's ``game/core/scene/bsp_scene.cpp`` (ReadBspScene). Collision trees
and dynamic materials are outside this mesh reader.

  python tools/pal4_bsp.py [docs/BSP-INVENTORY.json]
"""

from __future__ import annotations

import json
import re
import struct
import sys
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
SCENE_ROOT = ROOT / "input" / "scene-original"


class BspError(ValueError):
    pass


def _chunk(data: bytes, offset: int, limit: int) -> tuple[int, int, int]:
    if offset + 12 > limit:
        raise BspError("truncated RenderWare chunk")
    chunk_id, size = struct.unpack_from("<II", data, offset)
    begin = offset + 12
    end = begin + size
    if end > limit:
        raise BspError("RenderWare chunk outside parent")
    return chunk_id, begin, end


def _children(data: bytes, begin: int, end: int) -> list[tuple[int, int, int]]:
    result = []
    cursor = begin
    while cursor < end:
        chunk = _chunk(data, cursor, end)
        result.append(chunk)
        cursor = chunk[2]
    if cursor != end:
        raise BspError("children do not end at parent boundary")
    return result


def _first(chunks: list[tuple[int, int, int]], wanted: int) -> tuple[int, int, int]:
    for chunk in chunks:
        if chunk[0] == wanted:
            return chunk
    raise BspError(f"required chunk {wanted:#x} missing")


def _sector_layout(flags: int, vertices: int, triangles: int, size: int) -> tuple[bool, bool, int]:
    uv = (flags >> 16) & 255
    if not uv:
        uv = 2 if flags & 0x80 else 1 if flags & 4 else 0
    choices = [(bool(flags & 0x10), bool(flags & 0x8), uv)]
    choices += [(n, c, u) for n in (True, False) for c in (True, False) for u in (2, 1, 0)]
    for normals, colors, layers in choices:
        if 44 + vertices * (12 + (4 if normals else 0) + (4 if colors else 0) + 8 * layers) + triangles * 8 == size:
            return normals, colors, layers
    raise BspError("unsupported BSP sector layout")


def _text(data: bytes, begin: int, end: int) -> str:
    # Material names are mostly ASCII but one shipped name contains GBK bytes
    # (a fullwidth hyphen between "qizi" and "buguatan"); decoding as ASCII
    # turned it into two replacement characters and falsely reported a miss.
    return data[begin:end].split(b"\0", 1)[0].decode("gb18030", errors="replace")


def _material_texture_names(data: bytes, children: list[tuple[int, int, int]]) -> list[str]:
    """Read only the diffuse texture name from each RpMaterial (not UV animation)."""
    table = _first(children, 8)
    parts = _children(data, table[1], table[2])
    header = _first(parts, 1)
    count = struct.unpack_from("<I", data, header[1])[0]
    if header[2] - header[1] < 4 + count * 4:
        raise BspError("truncated BSP material table")
    material_chunks = [chunk for chunk in parts if chunk[0] == 7]
    if not material_chunks:
        raise BspError("BSP material chunks missing")
    refs = struct.unpack_from(f"<{count}i", data, header[1] + 4)
    names = []
    next_material = 0
    for ref in refs:
        if ref >= 0:
            if ref >= len(names):
                raise BspError("invalid BSP material alias reference")
            names.append(names[ref])
            continue
        if ref != -1 or next_material >= len(material_chunks):
            raise BspError("invalid BSP material reference")
        material = material_chunks[next_material]
        next_material += 1
        pieces = _children(data, material[1], material[2])
        shader = _first(pieces, 1)
        if shader[2] - shader[1] < 28:
            raise BspError("truncated BSP material shader")
        texture = ""
        for piece in pieces:
            if piece[0] != 6:
                continue
            if struct.unpack_from("<I", data, shader[1] + 12)[0] == 0:
                continue
            texture_parts = _children(data, piece[1], piece[2])
            strings = [part for part in texture_parts if part[0] == 2]
            if strings:
                texture = _text(data, strings[0][1], strings[0][2])
            break
        names.append(texture)
    return names


def _material_lightmap_names(data: bytes, children: list[tuple[int, int, int]]) -> list[str]:
    table = _first(children, 8); parts = _children(data, table[1], table[2]); header = _first(parts, 1)
    count = struct.unpack_from("<I", data, header[1])[0]
    material_chunks = [chunk for chunk in parts if chunk[0] == 7]
    refs = struct.unpack_from(f"<{count}i", data, header[1] + 4); names = []; next_material = 0
    for ref in refs:
        if ref >= 0: names.append(names[ref]); continue
        material = material_chunks[next_material]; next_material += 1; found = ""
        for piece in _children(data, material[1], material[2]):
            if piece[0] != 3: continue
            for ext in _children(data, piece[1], piece[2]):
                if ext[0] == 0x120:
                    hits = re.findall(rb"[A-Za-z0-9_.\\/-]*LightingMap[A-Za-z0-9_.\\/-]*", data[ext[1]:ext[2]])
                    if hits: found = hits[0].decode("ascii", "replace")
        names.append(found)
    return names


def summarize(data: bytes) -> dict:
    """Return header and tree counts, checking them against header totals."""
    root_id, root_begin, root_end = _chunk(data, 0, len(data))
    if root_id != 0x0B or root_end != len(data):
        raise BspError("not a single complete BSP world root chunk")
    children = _children(data, root_begin, root_end)
    header_id, header_begin, header_end = _first(children, 1)
    if header_id != 1 or header_end - header_begin != 64:
        raise BspError("invalid BSP header chunk")
    h = header_begin
    c = struct.unpack_from("<16I", data, h)
    triangles, vertices, planes, sectors = c[4], c[5], c[6], c[7]
    flags = c[9]
    if not (0 < triangles <= 1_000_000 and 0 < sectors <= 100_000 and planes <= 100_000):
        raise BspError("invalid BSP header counts")
    minimum = struct.unpack_from("<3f", data, h + 52)
    maximum = struct.unpack_from("<3f", data, h + 40)
    if any(lo > hi for lo, hi in zip(minimum, maximum)):
        raise BspError("invalid BSP world bounds")
    materials_chunk = _first(children, 8)
    material_children = _children(data, materials_chunk[1], materials_chunk[2])
    material_header = _first(material_children, 1)
    material_count = struct.unpack_from("<I", data, material_header[1])[0]
    if not (1 <= material_count <= 65536):
        raise BspError("invalid BSP material count")
    material_names = _material_texture_names(data, children)
    lightmap_names = _material_lightmap_names(data, children)

    roots = [chunk for chunk in children if chunk[0] in (9, 10)]
    if len(roots) != 1 or (roots[0][0] == 9) != bool(c[0]):
        raise BspError("invalid BSP root type")
    declared_layers = ((flags >> 16) & 255) or (2 if flags & 0x80 else 1 if flags & 4 else 0)
    stack = [(roots[0], 0)]
    actual_planes = actual_sectors = actual_triangles = actual_vertices = 0
    validated_bytes = 0
    fallback_layouts = 0
    max_depth = 0
    while stack:
        (chunk_id, begin, end), depth = stack.pop()
        max_depth = max(max_depth, depth)
        if depth > 256:
            raise BspError("BSP sector tree exceeds depth limit")
        parts = _children(data, begin, end)
        body = _first(parts, 1)
        if chunk_id == 10:
            if body[2] - body[1] != 24:
                raise BspError("invalid BSP plane structure")
            actual_planes += 1
            branches = [part for part in parts if part[0] in (9, 10)]
            if len(branches) != 2:
                raise BspError("invalid BSP plane children")
            stack.append(((branches[1]), depth + 1))
            stack.append(((branches[0]), depth + 1))
        elif chunk_id == 9:
            if body[2] - body[1] < 44:
                raise BspError("invalid BSP sector structure")
            base, sector_triangles, sector_vertices = struct.unpack_from("<III", data, body[1])
            if sector_vertices > 65535 or sector_triangles > 65535:
                raise BspError("invalid BSP sector count")
            size = body[2] - body[1]
            normals, colors, layers = _sector_layout(flags, sector_vertices, sector_triangles, size)
            if (normals, colors, layers) != (bool(flags & 0x10), bool(flags & 0x8), declared_layers):
                fallback_layouts += 1
            cursor = body[1] + 44
            for _ in range(sector_vertices):
                x, y, z = struct.unpack_from("<3f", data, cursor)
                if not all(v == v and abs(v) != float("inf") for v in (x, y, z)):
                    raise BspError("non-finite BSP vertex")
                cursor += 12
            cursor += sector_vertices * ((4 if normals else 0) + (4 if colors else 0) + 8 * layers)
            if cursor + sector_triangles * 8 != body[2]:
                raise BspError("BSP sector payload size mismatch")
            for _ in range(sector_triangles):
                a, b, c_index, local_material = struct.unpack_from("<4H", data, cursor)
                cursor += 8
                if max(a, b, c_index) >= sector_vertices:
                    raise BspError("BSP triangle references a missing vertex")
                if base + local_material >= material_count:
                    raise BspError("BSP triangle references a missing material")
            if cursor != body[2]:
                raise BspError("BSP sector payload was not consumed exactly")
            validated_bytes += size
            actual_sectors += 1
            actual_triangles += sector_triangles
            actual_vertices += sector_vertices
        else:
            raise BspError("unexpected BSP tree chunk")
    if (actual_planes, actual_sectors, actual_triangles, actual_vertices) != (
        planes, sectors, triangles, vertices
    ):
        raise BspError(
            "BSP counts differ from header: "
            f"planes {actual_planes}/{planes}, sectors {actual_sectors}/{sectors}, "
            f"triangles {actual_triangles}/{triangles}, vertices {actual_vertices}/{vertices}"
        )
    return {
        "bytes": len(data),
        "triangles": triangles,
        "vertices": vertices,
        "planes": planes,
        "sectors": sectors,
        "materials": material_count,
        "material_texture_names": sorted({name for name in material_names if name}),
        "material_lightmap_names": sorted({name for name in lightmap_names if name}),
        "flags": flags,
        "uv_layers": declared_layers,
        "fallback_layouts": fallback_layouts,
        "validated_sector_bytes": validated_bytes,
        "max_depth": max_depth,
        "minimum": [round(x, 6) for x in minimum],
        "maximum": [round(x, 6) for x in maximum],
    }


def scan(scene_root: Path = SCENE_ROOT) -> dict:
    files = sorted(
        (path for group in ("world", "combatworld") for path in (scene_root / group).rglob("*.bsp")),
        key=lambda path: path.relative_to(scene_root).as_posix().casefold(),
    )
    records = []
    for path in files:
        relative = path.relative_to(scene_root).as_posix()
        record = {"path": relative, **summarize(path.read_bytes())}
        records.append(record)
    return {
        "schema": "pal4dos-bsp-inventory-v1",
        "scope": "header + plane/sector count validation for all extracted BSPs; geometry not decoded",
        "bsp_count": len(records),
        "by_group": {
            group: sum(1 for record in records if record["path"].startswith(group + "/"))
            for group in ("world", "combatworld")
        },
        "totals": {
            key: sum(record[key] for record in records)
            for key in ("triangles", "vertices", "planes", "sectors", "materials")
        },
        "unique_material_texture_names": len({
            name for record in records for name in record["material_texture_names"]
        }),
        "flag_counts": dict(Counter(record["flags"] for record in records)),
        "texture_layers": dict(
            Counter(
                ((record["flags"] >> 16) & 255) or (2 if record["flags"] & 0x80 else 1 if record["flags"] & 4 else 0)
                for record in records
            )
        ),
        "min_triangles": min(records, key=lambda record: record["triangles"]),
        "max_triangles": max(records, key=lambda record: record["triangles"]),
        "records": records,
    }


def read_mesh(data: bytes, source: str = "") -> dict:
    """Return per-material triangle groups with positions, UV0, and indices."""
    root = _chunk(data, 0, len(data))
    children = _children(data, root[1], root[2])
    header = _first(children, 1)
    flags = struct.unpack_from("<I", data, header[1] + 36)[0]
    names = _material_texture_names(data, children)
    lightmap_names = _material_lightmap_names(data, children)
    table = _first(children, 8)
    pieces = _children(data, table[1], table[2])
    material_chunks = iter(p for p in pieces if p[0] == 7)
    tints = []
    for ref in struct.unpack_from(f"<{len(names)}i", data, _first(pieces,1)[1]+4):
        if ref >= 0:
            tints.append(tints[ref])
        else:
            m = next(material_chunks)
            tints.append(struct.unpack_from("<4B", data, _first(_children(data,m[1],m[2]),1)[1]+4))
    roots = [chunk for chunk in children if chunk[0] in (9, 10)]
    groups: dict[int, dict] = {}
    stack = [roots[0]]
    while stack:
        cid, begin, end = stack.pop()
        parts = _children(data, begin, end)
        body = _first(parts, 1)
        if cid == 10:
            branches = [part for part in parts if part[0] in (9, 10)]
            stack.extend(reversed(branches))
            continue
        base, n_tri, n_vert = struct.unpack_from("<III", data, body[1])
        normals, colors, layers = _sector_layout(flags, n_vert, n_tri, body[2] - body[1])
        cursor = body[1] + 44
        vertices = list(struct.iter_unpack("<3f", data[cursor:cursor + n_vert * 12]))
        cursor += n_vert * (12 + (4 if normals else 0))
        rgba = list(struct.iter_unpack("<4B",data[cursor:cursor+n_vert*4])) if colors else None
        cursor += n_vert * (4 if colors else 0)
        uv0 = list(struct.iter_unpack("<2f", data[cursor:cursor + n_vert * 8])) if layers else None
        uv1 = list(struct.iter_unpack("<2f", data[cursor + n_vert * 8:cursor + n_vert * 16])) if layers >= 2 else None
        cursor += n_vert * 8 * layers
        for a, b, c, material in struct.iter_unpack("<4H", data[cursor:body[2]]):
            global_material = base + material
            if global_material >= len(names):
                raise BspError("BSP triangle material out of range")
            group = groups.setdefault(global_material, {"positions": [], "uvs": [], "uv1s": [], "colors": [], "indices": [], "remap": {}})
            remap = group["remap"]
            for index in (a, b, c):
                if index >= n_vert:
                    raise BspError("triangle references a vertex outside its sector")
                # Sector-local indices start at zero even for shared materials.
                key = (begin, index)
                mapped = remap.get(key)
                if mapped is None:
                    mapped = len(group["positions"])
                    remap[key] = mapped
                    group["positions"].append(vertices[index])
                    group["colors"].append(rgba[index] if rgba else (255,255,255,255))
                    group["uvs"].append(uv0[index] if uv0 else (0.0, 0.0))
                    group["uv1s"].append(uv1[index] if uv1 else (0.0, 0.0))
                group["indices"].append(mapped)
    materials = []
    for material, group in sorted(groups.items()):
        materials.append({
            "texture": names[material],
            "tint": tints[material],
            "colors": group["colors"],
            "lightmap": lightmap_names[material],
            "positions": group["positions"],
            "uvs": group["uvs"],
            "uv1s": group["uv1s"],
            "indices": group["indices"],
        })
    return {
        "source": source,
        "flags": flags,
        "materials": materials,
        "triangles": sum(len(group["indices"]) // 3 for group in materials),
    }


def main() -> int:
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs" / "BSP-INVENTORY.json"
    result = scan()
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"{result['bsp_count']} BSPs · {result['totals']['triangles']:,} triangles · "
        f"{result['totals']['vertices']:,} vertices · {result['totals']['sectors']} sectors"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
