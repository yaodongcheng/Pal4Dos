"""Read original PAL4 RenderWare actor DFF/ANM data for preview export.

This is a focused Python port of the readers used by OpenPAL4:

* ``game/core/characters/original_actor.cpp`` (frames, geometry, skin, atomics)
* ``game/effects/rw_binary.h`` (RenderWare chunks and materials)
* ``game/core/characters/original_animation.cpp`` (ANM keyframes)

It is intentionally limited to what the HTML preview needs: visible geometry,
skinning inputs, material/texture names, the HAnim hierarchy and animation
tracks.  It does not validate every OpenPAL4 corruption limit or implement
gameplay animation events, variants, morph interpolation or UV animation.
"""

from __future__ import annotations

import math
import struct
from dataclasses import dataclass, field
from pathlib import Path


class RwFormatError(ValueError):
    """Raised when an original RenderWare file does not match this reader."""


_UV_LAYER_MASK = 0xFF


@dataclass(frozen=True)
class Chunk:
    id: int
    begin: int
    end: int


@dataclass
class Material:
    color: tuple[int, int, int, int]
    texture: str
    texture_mask: str
    sampler: int


@dataclass
class Skin:
    bone_count: int
    indices: list[tuple[int, int, int, int]]
    weights: list[tuple[float, float, float, float]]
    # Each matrix is 16 floats in column-major order, with affine last row fixed.
    inverse_bind: list[tuple[float, ...]]


@dataclass
class Geometry:
    index: int
    flags: int
    points: list[tuple[float, float, float]]
    normals: list[tuple[float, float, float]]
    uvs: list[tuple[float, float]] | None
    triangles: list[tuple[int, int, int, int]]
    materials: list[Material]
    skin: Skin | None
    hidden_hook: bool
    name: str = ""


@dataclass
class Atomic:
    index: int
    frame: int
    geometry: int
    flags: int


@dataclass
class DrawGroup:
    atomic_index: int
    geometry_index: int
    material_index: int
    indices: list[int]


@dataclass
class ActorDff:
    frame_parents: list[int]
    frame_locals: list[tuple[float, ...]]
    frame_names: list[str]
    hierarchy: list[int]
    geometries: list[Geometry]
    atomics: list[Atomic]
    draws: list[DrawGroup] = field(default_factory=list)

    def visible_triangle_count(self) -> int:
        return sum(len(draw.indices) // 3 for draw in self.draws)


def _u16(data: bytes, offset: int) -> int:
    return struct.unpack_from("<H", data, offset)[0]


def _i32(data: bytes, offset: int) -> int:
    return struct.unpack_from("<i", data, offset)[0]


def _u32(data: bytes, offset: int) -> int:
    return struct.unpack_from("<I", data, offset)[0]


def _f32(data: bytes, offset: int) -> float:
    value = struct.unpack_from("<f", data, offset)[0]
    if not math.isfinite(value):
        raise RwFormatError(f"non-finite float at {offset:#x}")
    return value


def _u8_at(data: bytes, offset: int) -> int:
    return data[offset]


def _chunks(data: bytes, start: int, end: int) -> list[Chunk]:
    result: list[Chunk] = []
    cursor = start
    while cursor < end:
        if end - cursor < 12:
            raise RwFormatError(f"truncated RenderWare chunk at {cursor:#x}")
        chunk_id, size = struct.unpack_from("<II", data, cursor)
        begin = cursor + 12
        finish = begin + size
        if finish > end or finish > len(data):
            raise RwFormatError(f"RenderWare chunk {chunk_id:#x} overruns parent")
        result.append(Chunk(chunk_id, begin, finish))
        cursor = finish
    return result


def _first(chunks: list[Chunk], wanted: int) -> Chunk:
    for chunk in chunks:
        if chunk.id == wanted:
            return chunk
    raise RwFormatError(f"required RenderWare chunk {wanted:#x} missing")


def _text(data: bytes, begin: int, end: int) -> str:
    raw = data[begin:end].split(b"\0", 1)[0]
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("gb18030", errors="replace")


def _read_user_data(data: bytes, chunk: Chunk) -> list[tuple[str, int, list]]:
    """Read RpUserDataPlugin arrays, including string arrays used by hooks."""
    cursor = chunk.begin
    count = _u32(data, cursor)
    cursor += 4
    if count > 4096:
        raise RwFormatError("invalid DFF user data count")
    arrays: list[tuple[str, int, list]] = []
    for _ in range(count):
        length = _u32(data, cursor)
        cursor += 4
        name = _text(data, cursor, cursor + length)
        cursor += length
        fmt = _u32(data, cursor)
        values = _u32(data, cursor + 4)
        cursor += 8
        if fmt == 3:
            strings: list[str] = []
            for _ in range(values):
                string_length = _u32(data, cursor)
                cursor += 4
                strings.append(_text(data, cursor, cursor + string_length))
                cursor += string_length
            arrays.append((name, fmt, strings))
        elif fmt in (1, 2):
            words = list(struct.unpack_from(f"<{values}I", data, cursor))
            cursor += values * 4
            arrays.append((name, fmt, words))
        else:
            raise RwFormatError(f"unsupported DFF user data format {fmt}")
    if cursor != chunk.end:
        raise RwFormatError("extra DFF user data bytes")
    return arrays


def _frame_name(arrays: list[tuple[str, int, list]], fallback: str) -> str:
    for name, fmt, values in arrays:
        if name == "name" and fmt == 3 and values:
            return str(values[0])
    for _name, fmt, values in arrays:
        if fmt == 3:
            for value in values:
                if (
                    isinstance(value, str)
                    and value
                    and not value.startswith(
                        (
                            "Mass =",
                            "Ellasticity =",
                            "Friction =",
                            "Optimization_Level =",
                            "Unyielding =",
                            "Simulation_Geometry =",
                            "Proxy_Geometry =",
                            "Use_Display_Proxy =",
                            "Display_Children =",
                            "Disable_Collisions =",
                            "Inactive =",
                            "Display_Proxy =",
                        )
                    )
                ):
                    return value
    return fallback


def _read_material(data: bytes, chunk: Chunk) -> Material:
    parts = _chunks(data, chunk.begin, chunk.end)
    header = _first(parts, 1)
    if header.end - header.begin < 28:
        raise RwFormatError("truncated RenderWare material header")
    color_word = _u32(data, header.begin + 4)
    color = tuple((color_word >> (8 * index)) & 0xFF for index in range(4))
    texture = ""
    texture_mask = ""
    sampler = 0
    has_texture = bool(_u32(data, header.begin + 12))
    for part in parts:
        if part.id == 6 and has_texture:
            texture_parts = _chunks(data, part.begin, part.end)
            sampler = _u32(data, _first(texture_parts, 1).begin)
            strings = [
                _text(data, child.begin, child.end)
                for child in texture_parts
                if child.id == 2
            ]
            if strings:
                texture = strings[0]
            if len(strings) > 1:
                texture_mask = strings[1]
    return Material(tuple(color), texture, texture_mask, sampler)  # type: ignore[arg-type]


def _read_materials(data: bytes, chunk: Chunk) -> list[Material]:
    parts = _chunks(data, chunk.begin, chunk.end)
    header = _first(parts, 1)
    count = _u32(data, header.begin)
    if count > 65536 or header.end - header.begin != 4 + count * 4:
        raise RwFormatError("invalid RenderWare material table")
    refs = [_i32(data, header.begin + 4 + index * 4) for index in range(count)]
    result: list[Material] = []
    next_definition = 0
    for ref in refs:
        if ref >= 0:
            if ref >= len(result):
                raise RwFormatError("invalid RenderWare material reference")
            result.append(result[ref])
            continue
        if ref != -1:
            raise RwFormatError("invalid RenderWare material reference")
        while next_definition < len(parts) and parts[next_definition].id != 7:
            next_definition += 1
        if next_definition >= len(parts):
            raise RwFormatError("missing RenderWare material")
        result.append(_read_material(data, parts[next_definition]))
        next_definition += 1
    return result


def _read_skin(
    data: bytes, plugin: Chunk, vertex_count: int
) -> Skin:
    begin = plugin.begin
    bone_count = _u8_at(data, begin)
    used = _u8_at(data, begin + 1)
    if not bone_count or not used:
        raise RwFormatError("unsupported empty actor skin")
    cursor = begin + 4 + used
    needed = vertex_count * 4 + vertex_count * 16 + bone_count * 64
    if cursor + needed > plugin.end:
        raise RwFormatError("truncated actor skin")
    indices: list[tuple[int, int, int, int]] = []
    for index in range(vertex_count):
        indices.append(tuple(data[cursor + index * 4 : cursor + index * 4 + 4])[:4])  # type: ignore[arg-type]
    cursor += vertex_count * 4
    weights: list[tuple[float, float, float, float]] = []
    for index in range(vertex_count):
        values = struct.unpack_from("<4f", data, cursor + index * 16)
        if any(not math.isfinite(value) or value < 0 for value in values):
            raise RwFormatError("invalid actor skin weight")
        if abs(sum(values) - 1.0) > 0.002:
            raise RwFormatError("actor skin weight sum is not approximately one")
        weights.append(tuple(values))  # type: ignore[arg-type]
    cursor += vertex_count * 16
    inverse_bind: list[tuple[float, ...]] = []
    for _ in range(bone_count):
        values = list(struct.unpack_from("<16f", data, cursor))
        cursor += 64
        if any(not math.isfinite(value) for value in values):
            raise RwFormatError("non-finite inverse bind matrix")
        values[3] = values[7] = values[11] = 0.0
        values[15] = 1.0
        inverse_bind.append(tuple(values))
    if cursor > plugin.end:
        raise RwFormatError("truncated actor skin inverse bind matrices")
    return Skin(bone_count, indices, weights, inverse_bind)


def _read_geometry(data: bytes, chunk: Chunk, index: int) -> Geometry:
    parts = _chunks(data, chunk.begin, chunk.end)
    struct_chunk = _first(parts, 1)
    if struct_chunk.end - struct_chunk.begin < 16:
        raise RwFormatError("truncated DFF geometry struct")
    flags, triangle_count, vertex_count, morph_count = struct.unpack_from(
        "<4I", data, struct_chunk.begin
    )
    if not (flags & 2) or vertex_count == 0 or vertex_count > 1_000_000:
        raise RwFormatError("invalid DFF geometry header")
    cursor = struct_chunk.begin + 16

    colors_present = bool(flags & 8)
    if colors_present:
        cursor += vertex_count * 4

    uv_layers = (flags >> 16) & _UV_LAYER_MASK
    if uv_layers == 0:
        uv_layers = 2 if (flags & 0x80) else (1 if (flags & 4) else 0)
    uvs: list[tuple[float, float]] | None = None
    if uv_layers:
        uvs = [
            (
                _f32(data, cursor + vertex * 8),
                _f32(data, cursor + vertex * 8 + 4),
            )
            for vertex in range(vertex_count)
        ]
    cursor += vertex_count * uv_layers * 8

    triangles: list[tuple[int, int, int, int]] = []
    for triangle in range(triangle_count):
        pointer = cursor + triangle * 8
        # Original stream words are (v1, v0, material, v2); decoded order is v0, v1, v2.
        a = _u16(data, pointer + 2)
        b = _u16(data, pointer)
        c = _u16(data, pointer + 6)
        material = _u16(data, pointer + 4)
        triangles.append((a, b, c, material))
    cursor += triangle_count * 8

    points: list[tuple[float, float, float]] = []
    normals: list[tuple[float, float, float]] = []
    if morph_count == 0:
        raise RwFormatError("DFF geometry has no morph target")
    for morph in range(morph_count):
        if cursor + 24 > struct_chunk.end:
            raise RwFormatError("truncated DFF morph header")
        positions_flag = _u32(data, cursor + 16)
        normals_flag = _u32(data, cursor + 20)
        cursor += 24
        if positions_flag:
            if cursor + vertex_count * 12 > struct_chunk.end:
                raise RwFormatError("truncated DFF morph positions")
            if morph == 0:
                points = [
                    (
                        _f32(data, cursor + vertex * 12),
                        _f32(data, cursor + vertex * 12 + 4),
                        _f32(data, cursor + vertex * 12 + 8),
                    )
                    for vertex in range(vertex_count)
                ]
            cursor += vertex_count * 12
        if normals_flag:
            if cursor + vertex_count * 12 > struct_chunk.end:
                raise RwFormatError("truncated DFF morph normals")
            if morph == 0:
                normals = [
                    (
                        _f32(data, cursor + vertex * 12),
                        _f32(data, cursor + vertex * 12 + 4),
                        _f32(data, cursor + vertex * 12 + 8),
                    )
                    for vertex in range(vertex_count)
                ]
            cursor += vertex_count * 12
    if cursor != struct_chunk.end:
        raise RwFormatError("DFF geometry struct has trailing bytes")
    if len(points) != vertex_count:
        raise RwFormatError("DFF geometry is missing its first morph positions")
    if (flags & 0x10) and len(normals) != vertex_count:
        raise RwFormatError("DFF geometry normals flag without normals")
    if (flags & 0x30) == 0x30 and len(normals) != vertex_count:
        raise RwFormatError("DFF geometry has no normals")
    if any(a >= vertex_count or b >= vertex_count or c >= vertex_count for a, b, c, _ in triangles):
        raise RwFormatError("DFF triangle index out of range")

    materials: list[Material] = []
    try:
        material_chunk = _first(parts, 8)
    except RwFormatError:
        material_chunk = None
    if material_chunk is not None:
        materials = _read_materials(data, material_chunk)
    if any(material >= len(materials) for _a, _b, _c, material in triangles):
        raise RwFormatError("DFF triangle material index out of range")

    skin: Skin | None = None
    hidden_hook = False
    for part in parts:
        if part.id != 3:
            continue
        for plugin in _chunks(data, part.begin, part.end):
            if plugin.id == 0x116:
                if skin is not None:
                    raise RwFormatError("duplicate DFF skin plugin")
                skin = _read_skin(data, plugin, vertex_count)
            elif plugin.id == 0x11F:
                arrays = _read_user_data(data, plugin)
                for _name, fmt, values in arrays:
                    if fmt != 3:
                        continue
                    for value in values:
                        if isinstance(value, str) and len(value) > 5 and value.startswith("hook_"):
                            hidden_hook = True
    return Geometry(
        index=index,
        flags=flags,
        points=points,
        normals=normals,
        uvs=uvs,
        triangles=triangles,
        materials=materials,
        skin=skin,
        hidden_hook=hidden_hook,
        name="",
    )


def parse_actor_dff(data: bytes, *, skipped_nonfinite: list[int] | None = None) -> ActorDff:
    """Parse the visible actor data and HAnim hierarchy from one original DFF."""
    root_chunks = _chunks(data, 12, len(data))
    root_id, root_size = struct.unpack_from("<II", data, 0)
    if root_id != 0x10 or 12 + root_size != len(data):
        raise RwFormatError("not a RenderWare clump DFF")
    frame_list = _first(root_chunks, 0x0E)
    frame_contents = _chunks(data, frame_list.begin, frame_list.end)
    header = _first(frame_contents, 1)
    frame_count = _u32(data, header.begin)
    if not frame_count or frame_count > 1024:
        raise RwFormatError("invalid DFF frame count")
    if header.end - header.begin != 4 + frame_count * 56:
        raise RwFormatError("unexpected DFF frame-list header size")
    frame_data_chunks = [chunk for chunk in frame_contents if chunk.id == 3]
    if len(frame_data_chunks) != frame_count:
        raise RwFormatError("DFF frame chunk count mismatch")

    parents: list[int] = []
    frame_locals: list[tuple[float, ...]] = []
    frame_names: list[str] = []
    for index in range(frame_count):
        pointer = header.begin + 4 + index * 56
        parent = _i32(data, pointer + 48)
        if parent < -1 or parent >= index:
            raise RwFormatError("invalid DFF frame parent")
        parents.append(parent)
        raw_local = struct.unpack_from("<12f", data, pointer)
        if any(not math.isfinite(value) for value in raw_local):
            raise RwFormatError("non-finite DFF frame matrix")
        local = [0.0] * 16
        for column in range(4):
            for row in range(3):
                local[column * 4 + row] = raw_local[column * 3 + row]
        local[15] = 1.0
        frame_locals.append(tuple(local))
        arrays: list[tuple[str, int, list]] = []
        for plugin in _chunks(
            data, frame_data_chunks[index].begin, frame_data_chunks[index].end
        ):
            if plugin.id == 0x11F:
                arrays.extend(_read_user_data(data, plugin))
        frame_names.append(_frame_name(arrays, f"frame_{index}"))

    # HAnim: frame id -> frame index, and the first non-empty hierarchy list.
    frame_by_id: dict[int, int] = {}
    hierarchy_ids: list[int] | None = None
    for index, frame_chunk in enumerate(frame_data_chunks):
        for plugin in _chunks(data, frame_chunk.begin, frame_chunk.end):
            if plugin.id != 0x11E or plugin.end - plugin.begin < 8:
                continue
            frame_by_id[_u32(data, plugin.begin + 4)] = index
            if (
                hierarchy_ids is None
                and plugin.end - plugin.begin >= 20
                and _u32(data, plugin.begin + 8)
            ):
                nodes = _u32(data, plugin.begin + 8)
                if nodes > frame_count or plugin.end - plugin.begin < 20 + nodes * 12:
                    raise RwFormatError("invalid HAnim hierarchy node count")
                hierarchy_ids = [
                    _u32(data, plugin.begin + 20 + node * 12)
                    for node in range(nodes)
                ]
    hierarchy: list[int] = []
    if hierarchy_ids is not None:
        for frame_id in hierarchy_ids:
            if frame_id not in frame_by_id:
                raise RwFormatError("HAnim references an unknown frame id")
            hierarchy.append(frame_by_id[frame_id])

    geometry_list = _first(root_chunks, 0x1A)
    geometry_contents = _chunks(data, geometry_list.begin, geometry_list.end)
    geometry_header = _first(geometry_contents, 1)
    geometry_count = _u32(data, geometry_header.begin)
    geometry_chunks = [chunk for chunk in geometry_contents if chunk.id == 0x0F]
    if geometry_count != len(geometry_chunks):
        raise RwFormatError("DFF geometry count mismatch")
    geometries = []
    for index, chunk in enumerate(geometry_chunks):
        try:
            geometries.append(_read_geometry(data, chunk, index))
        except RwFormatError as exc:
            if skipped_nonfinite is None or not str(exc).startswith("non-finite float at "):
                raise
            # An optional effect preview can omit a broken submesh. Keep the
            # atomic -> geometry indexing intact without making up vertices.
            skipped_nonfinite.append(index)
            geometries.append(Geometry(index, 0, [], [], None, [], [], None, True))

    atomics: list[Atomic] = []
    for chunk in root_chunks:
        if chunk.id != 0x14:
            continue
        header_chunk = _first(_chunks(data, chunk.begin, chunk.end), 1)
        if header_chunk.end - header_chunk.begin < 12:
            raise RwFormatError("truncated DFF atomic")
        frame, geometry, flags = struct.unpack_from("<3I", data, header_chunk.begin)
        if frame >= frame_count or geometry >= len(geometries):
            raise RwFormatError("DFF atomic references unknown frame/geometry")
        atomics.append(Atomic(len(atomics), frame, geometry, flags))
    if not atomics:
        raise RwFormatError("DFF has no atomics")

    draws: list[DrawGroup] = []
    for atomic in atomics:
        geometry = geometries[atomic.geometry]
        if not (atomic.flags & 4) or geometry.hidden_hook:
            continue
        groups: dict[int, list[int]] = {}
        for a, b, c, material in geometry.triangles:
            indices = groups.setdefault(material, [])
            indices.extend((a, b, c))
        for material_index, indices in groups.items():
            draws.append(
                DrawGroup(
                    atomic_index=atomic.index,
                    geometry_index=atomic.geometry,
                    material_index=material_index,
                    indices=indices,
                )
            )
    return ActorDff(
        frame_parents=parents,
        frame_locals=frame_locals,
        frame_names=frame_names,
        hierarchy=hierarchy,
        geometries=geometries,
        atomics=atomics,
        draws=draws,
    )


@dataclass
class AnimationKey:
    time: float
    rotation: tuple[float, float, float, float]
    translation: tuple[float, float, float]


@dataclass
class AnimationClip:
    name: str
    duration: float
    tracks: list[list[AnimationKey]]

    @property
    def key_count(self) -> int:
        return sum(len(track) for track in self.tracks)


def parse_original_anm(data: bytes, name: str) -> AnimationClip:
    """Parse an original ANM and associate its track order with HAnim indices."""
    root_id, root_size = struct.unpack_from("<II", data, 0)
    if root_id != 0x1B or 12 + root_size != len(data):
        raise RwFormatError(f"{name}: not an original ANM")
    begin = 12
    anim_type = _u32(data, begin)
    key_count = _u32(data, begin + 8)
    duration = _f32(data, begin + 16)
    if anim_type != 256 or not key_count or not duration > 0:
        raise RwFormatError(f"{name}: unsupported ANM header")
    if begin + 20 + key_count * 36 > len(data):
        raise RwFormatError(f"{name}: truncated ANM key data")

    track_for_record: list[int] = []
    tracks: list[list[AnimationKey]] = []
    for record in range(key_count):
        pointer = begin + 20 + record * 36
        time = _f32(data, pointer)
        rotation = tuple(_f32(data, pointer + 4 + index * 4) for index in range(4))
        translation = tuple(_f32(data, pointer + 20 + index * 4) for index in range(3))
        previous = _i32(data, pointer + 32)
        track = len(tracks)
        if previous >= 0 and previous % 36 == 0:
            previous_record = previous // 36
            if previous_record < len(track_for_record):
                track = track_for_record[previous_record]
        if track == len(tracks):
            tracks.append([])
        track_for_record.append(track)
        tracks[track].append(AnimationKey(time, rotation, translation))

    for track_index, track in enumerate(tracks):
        track.sort(key=lambda key: key.time)
        if not track:
            raise RwFormatError(f"{name}: empty animation track")
        if track[0].time != 0 or abs(track[-1].time - duration) > 0.001:
            raise RwFormatError(f"{name}: incomplete animation track {track_index}")
        previous = -1.0
        for key in track:
            if key.time <= previous or key.time < 0 or key.time > duration + 0.001:
                raise RwFormatError(f"{name}: invalid animation key time")
            norm = sum(value * value for value in key.rotation)
            if abs(norm - 1.0) > 0.01:
                raise RwFormatError(f"{name}: non-unit animation quaternion")
            previous = key.time
    return AnimationClip(name, duration, tracks)


def load_actor_directory(directory: str | Path, model: str) -> tuple[ActorDff, dict[str, AnimationClip]]:
    """Convenience loader for a model directory extracted from PALActor.cpk."""
    directory = Path(directory)
    actor = parse_actor_dff((directory / f"{model}.dff").read_bytes())
    clips: dict[str, AnimationClip] = {}
    for path in sorted(directory.glob("*.anm"), key=lambda item: item.name):
        clip = parse_original_anm(path.read_bytes(), path.stem)
        if len(clip.tracks) != len(actor.hierarchy):
            raise RwFormatError(
                f"{path.name}: {len(clip.tracks)} tracks vs {len(actor.hierarchy)} HAnim joints"
            )
        clips[path.stem] = clip
    return actor, clips


__all__ = [
    "ActorDff",
    "AnimationClip",
    "AnimationKey",
    "Atomic",
    "Chunk",
    "DrawGroup",
    "Geometry",
    "Material",
    "RwFormatError",
    "Skin",
    "load_actor_directory",
    "parse_actor_dff",
    "parse_original_anm",
]
