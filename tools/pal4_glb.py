"""Turn a parsed PAL4 actor DFF and its ANM clips into a preview GLB.

Scope: one model directory and its main DFF.  This exports what the browser
viewer needs (skinned visible geometry, materials/textures and ANM tracks) and
does not implement the rest of OpenPAL4's actor runtime, morphs, UV animation,
shader variants, materials overlays, weapon hooks, shadow DFFs or AMF events.
"""

from __future__ import annotations

import json
import math
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np
from PIL import Image

from pal4_rw import (
    ActorDff,
    AnimationClip,
    Geometry,
    Material,
    parse_actor_dff,
    parse_original_anm,
)


_FLOAT = 5126
_UNSIGNED_SHORT = 5123
_UNSIGNED_INT = 5125
_ARRAY_BUFFER = 34962
_ELEMENT_ARRAY_BUFFER = 34963
_TYPE_COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
_DTYPES = {
    _FLOAT: np.dtype("<f4"),
    _UNSIGNED_SHORT: np.dtype("<u2"),
    _UNSIGNED_INT: np.dtype("<u4"),
}


def _column_major_to_rows(values: Sequence[float]) -> np.ndarray:
    return np.asarray(values, dtype=np.float64).reshape((4, 4), order="F")


def _quaternion_from_matrix(matrix: np.ndarray) -> tuple[float, float, float, float]:
    """Return an x/y/z/w quaternion for a proper orthonormal rotation matrix."""
    m = matrix
    trace = float(m[0, 0] + m[1, 1] + m[2, 2])
    if trace > 0.0:
        scale = math.sqrt(trace + 1.0) * 2.0
        w = 0.25 * scale
        x = (m[2, 1] - m[1, 2]) / scale
        y = (m[0, 2] - m[2, 0]) / scale
        z = (m[1, 0] - m[0, 1]) / scale
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        scale = math.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2.0
        w = (m[2, 1] - m[1, 2]) / scale
        x = 0.25 * scale
        y = (m[0, 1] + m[1, 0]) / scale
        z = (m[0, 2] + m[2, 0]) / scale
    elif m[1, 1] > m[2, 2]:
        scale = math.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2.0
        w = (m[0, 2] - m[2, 0]) / scale
        x = (m[0, 1] + m[1, 0]) / scale
        y = 0.25 * scale
        z = (m[1, 2] + m[2, 1]) / scale
    else:
        scale = math.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2.0
        w = (m[1, 0] - m[0, 1]) / scale
        x = (m[0, 2] + m[2, 0]) / scale
        y = (m[1, 2] + m[2, 1]) / scale
        z = 0.25 * scale
    length = math.sqrt(x * x + y * y + z * z + w * w)
    return (x / length, y / length, z / length, w / length)


def _quaternion_to_matrix(q: Sequence[float]) -> np.ndarray:
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ],
        dtype=np.float64,
    )


def decompose_frame_matrix(values: Sequence[float]) -> tuple[list[float], list[float], list[float]]:
    """Decompose a DFF affine frame matrix into glTF TRS values.

    Some original rest-pose frames contain slight shear (maximum measured
    reconstruction deviation about 0.021 on a unit rotation matrix for 103,
    and about 0.058 for boss B18). glTF animation channels only address TRS,
    so the preview accepts this small approximation at rest; an ANM clip
    immediately supplies orthogonal quaternion rotations for animated joints.
    """
    matrix = _column_major_to_rows(values)
    translation = matrix[:3, 3]
    basis = matrix[:3, :3]
    scales = np.linalg.norm(basis, axis=0)
    if np.any(scales < 1e-8):
        raise ValueError("singular DFF frame matrix")
    rotation = basis / scales[np.newaxis, :]
    if np.linalg.det(rotation) < 0:
        scales[0] = -scales[0]
        rotation[:, 0] = -rotation[:, 0]
    quaternion = _quaternion_from_matrix(rotation)
    # Verify that TRS reproduces the source transform.
    rebuilt = _quaternion_to_matrix(quaternion) * scales[np.newaxis, :]
    if np.abs(rebuilt - basis).max() > 0.065 or np.abs(matrix[:3, 3] - translation).max() > 2e-5:
        raise ValueError("DFF frame matrix is not representable as TRS for the preview")
    return (
        [float(value) for value in translation],
        [float(value) for value in quaternion],
        [float(value) for value in scales],
    )


@dataclass
class ExportStats:
    model: str
    glb_bytes: int = 0
    geometry_count: int = 0
    draw_group_count: int = 0
    triangle_count: int = 0
    frame_count: int = 0
    joint_count: int = 0
    animation_count: int = 0
    keyframe_count: int = 0
    texture_names: tuple[str, ...] = ()
    bounds_min: tuple[float, float, float] = (0.0, 0.0, 0.0)
    bounds_max: tuple[float, float, float] = (0.0, 0.0, 0.0)


class _GlbBuilder:
    def __init__(self, generator: str = "Pal4Dos preview exporter") -> None:
        self.bin = bytearray()
        self.doc: dict = {
            "asset": {"version": "2.0", "generator": generator},
            "scene": 0,
            "scenes": [{"name": "Pal4Dos preview", "nodes": []}],
            "nodes": [],
            "meshes": [],
            "materials": [],
            "textures": [],
            "images": [],
            "samplers": [],
            "skins": [],
            "animations": [],
            "accessors": [],
            "bufferViews": [],
            "buffers": [],
        }

    def add_view(self, data: bytes, target: int | None = None) -> int:
        padding = (-len(self.bin)) % 4
        if padding:
            self.bin.extend(b"\0" * padding)
        offset = len(self.bin)
        self.bin.extend(data)
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target is not None:
            view["target"] = target
        self.doc["bufferViews"].append(view)
        return len(self.doc["bufferViews"]) - 1

    def add_accessor(
        self,
        values: Iterable | np.ndarray,
        component_type: int,
        type_name: str,
        *,
        target: int | None = None,
        with_bounds: bool = False,
        normalized: bool = False,
    ) -> int:
        components = _TYPE_COMPONENTS[type_name]
        array = np.asarray(values, dtype=_DTYPES[component_type])
        if components == 1:
            array = array.reshape(-1)
        else:
            array = array.reshape((-1, components))
        if array.ndim != 2 and components != 1:
            raise ValueError("accessor shape mismatch")
        data = np.ascontiguousarray(array).tobytes()
        view = self.add_view(data, target=target)
        accessor: dict = {
            "bufferView": view,
            "componentType": component_type,
            "count": int(array.shape[0]),
            "type": type_name,
        }
        if normalized:
            accessor["normalized"] = True
        if with_bounds:
            accessor["min"] = np.atleast_1d(array.min(axis=0)).tolist()
            accessor["max"] = np.atleast_1d(array.max(axis=0)).tolist()
        self.doc["accessors"].append(accessor)
        return len(self.doc["accessors"]) - 1

    def add_image_png(self, name: str, png_bytes: bytes) -> int:
        view = self.add_view(png_bytes)
        self.doc["images"].append(
            {"name": name, "mimeType": "image/png", "bufferView": view}
        )
        return len(self.doc["images"]) - 1

    def write(self, path: Path) -> int:
        self.doc["buffers"] = [{"byteLength": len(self.bin)}]
        json_bytes = json.dumps(
            self.doc, ensure_ascii=False, separators=(",", ":")
        ).encode("utf-8")
        json_bytes += b" " * ((-len(json_bytes)) % 4)
        bin_bytes = bytes(self.bin)
        bin_bytes += b"\0" * ((-len(bin_bytes)) % 4)
        total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_name(path.name + ".tmp")
        with temporary.open("wb") as stream:
            stream.write(struct.pack("<III", 0x46546C67, 2, total))
            stream.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            stream.write(json_bytes)
            stream.write(struct.pack("<II", len(bin_bytes), 0x004E4942))
            stream.write(bin_bytes)
        temporary.replace(path)
        return total


def _find_texture_file(directory: Path, texture_name: str) -> Path | None:
    candidates = [texture_name, texture_name + ".png", texture_name + ".dds"]
    for candidate in candidates:
        direct = directory / candidate
        if direct.is_file():
            return direct
    folded = texture_name.casefold()
    for candidate in directory.iterdir():
        if candidate.is_file() and candidate.stem.casefold() == folded:
            return candidate
    return None


def _texture_png(directory: Path, texture_name: str) -> tuple[bytes, bool]:
    """Return PNG bytes and whether the texture has a partial alpha channel."""
    path = _find_texture_file(directory, texture_name)
    if path is None:
        raise FileNotFoundError(f"texture not found: {texture_name!r} in {directory}")
    with Image.open(path) as image:
        rgba = image.convert("RGBA")
        alpha_values = np.asarray(rgba.getchannel("A"))
        has_alpha = bool(np.any(alpha_values < 255))
        if path.suffix.lower() == ".png":
            # Keep the original compressed PNG bytes when possible. This also
            # avoids needless recompression of the source resources.
            png_bytes = path.read_bytes()
        else:
            from io import BytesIO

            buffer = BytesIO()
            rgba.save(buffer, format="PNG")
            png_bytes = buffer.getvalue()
    return png_bytes, has_alpha


def _normalize_vector(values: Sequence[float]) -> tuple[float, float, float]:
    x, y, z = values
    length = math.sqrt(x * x + y * y + z * z)
    if length < 1e-10:
        return (0.0, 0.0, 1.0)
    return (x / length, y / length, z / length)


def export_actor_glb(
    model: str,
    actor_directory: str | Path,
    output_path: str | Path,
    *,
    animation_names: Sequence[str] | None = None,
    preview_notes: list[str] | None = None,
) -> ExportStats:
    """Write one preview GLB and return data for the preview UI."""
    actor_directory = Path(actor_directory)
    output_path = Path(output_path)
    actor = parse_actor_dff((actor_directory / f"{model}.dff").read_bytes())
    all_animation_paths = sorted((p for p in actor_directory.iterdir() if p.suffix.casefold()==".anm"),
                                 key=lambda item: item.name)
    # Windows PAL paths are case-insensitive (e.g. 327/c01.anm); the runtime
    # looks up the exact action key from the scene manifest.
    requested = None if animation_names is None else {name.casefold(): name for name in animation_names}
    selected_animations: dict[str, AnimationClip] = {}
    for path in all_animation_paths:
        name = path.stem if requested is None else requested.get(path.stem.casefold())
        if name is None:
            continue
        if name in selected_animations:
            raise ValueError(f"{model}: ambiguous ANM {name}")
        clip = parse_original_anm(path.read_bytes(), name)
        if len(clip.tracks) != len(actor.hierarchy):
            raise ValueError(
                f"{path.name}: {len(clip.tracks)} tracks != {len(actor.hierarchy)} HAnim joints"
            )
        selected_animations[name] = clip
    if requested is not None:
        missing = set(requested.values()) - selected_animations.keys()
        if missing:
            raise ValueError(f"{model}: missing ANM {sorted(missing)}")

    builder = _GlbBuilder()
    doc = builder.doc
    frame_count = len(actor.frame_parents)
    # Preserve DFF frame indices, HAnim joint order and inverse binds. For
    # sheared rest frames, factor the basis into two legal glTF nodes U S Vt.
    # PAL ANM keys replace the entire local frame, not a delta from the bind.
    rest_parents = {}
    for index, name in enumerate(actor.frame_names):
        try:
            translation, rotation, scale = decompose_frame_matrix(actor.frame_locals[index])
        except ValueError:
            matrix = _column_major_to_rows(actor.frame_locals[index])
            left, singular, right = np.linalg.svd(matrix[:3, :3])
            if singular.min() < 1e-8:
                raise
            if np.linalg.det(left) < 0:
                left[:, -1] *= -1
                singular[-1] *= -1
            if np.linalg.det(right) < 0:
                right[-1, :] *= -1
                singular[-1] *= -1
            rest_parents[index] = dict(name=f"PAL4Rest_{index}", children=[index],
                translation=matrix[:3, 3].tolist(), rotation=_quaternion_from_matrix(left),
                scale=singular.tolist(), extras={"pal4AnmRest": index in actor.hierarchy})
            translation, rotation, scale = [0, 0, 0], _quaternion_from_matrix(right), [1, 1, 1]
            if preview_notes is not None:
                preview_notes.append(f"{name} 静止剪切由两个节点保留")
        node: dict = {"name": name or f"frame_{index}"}
        if max(abs(value) for value in translation) > 1e-8:
            node["translation"] = translation
        if max(abs(rotation[0]), abs(rotation[1]), abs(rotation[2]), abs(rotation[3] - 1.0)) > 1e-7:
            node["rotation"] = rotation
        if max(abs(value - 1.0) for value in scale) > 1e-6:
            node["scale"] = scale
        doc["nodes"].append(node)
    animated_helpers = []
    for index, parent in enumerate(actor.frame_parents):
        child = index
        if index in rest_parents:
            child = len(doc["nodes"])
            doc["nodes"].append(rest_parents[index])
            if index in actor.hierarchy:
                animated_helpers.append(child)
        if parent >= 0:
            doc["nodes"][parent].setdefault("children", []).append(child)
        else:
            doc["scenes"][0]["nodes"].append(child)

    visible_geometries = sorted({draw.geometry_index for draw in actor.draws})
    all_points = np.asarray(
        [point for gi in visible_geometries for point in actor.geometries[gi].points],
        dtype=np.float32,
    )
    bounds_min = all_points.min(axis=0).astype(float).tolist()
    bounds_max = all_points.max(axis=0).astype(float).tolist()

    # Texture/image/material tables shared by all primitives.
    visible_materials: list[Material] = []
    visible_textures: list[str] = []
    for geometry_index in visible_geometries:
        geometry = actor.geometries[geometry_index]
        for draw in (item for item in actor.draws if item.geometry_index == geometry_index):
            material = geometry.materials[draw.material_index]
            visible_materials.append(material)
            if material.texture and material.texture not in visible_textures:
                visible_textures.append(material.texture)

    doc["samplers"].append(
        {
            "magFilter": 9729,  # LINEAR
            "minFilter": 9987,  # LINEAR_MIPMAP_LINEAR
            "wrapS": 10497,  # REPEAT
            "wrapT": 10497,
        }
    )
    texture_to_index: dict[str, int] = {}
    textures_alpha: dict[str, bool] = {}
    for texture_name in visible_textures:
        try:
            png_bytes, has_alpha = _texture_png(actor_directory, texture_name)
        except FileNotFoundError:
            if preview_notes is None:
                raise
            shared = [p for p in actor_directory.parent.glob('*/*') if p.stem.lower()==texture_name.lower() and p.suffix.lower() in ('.dds','.png')]
            if len(shared)!=1:
                preview_notes.append(f"缺少贴图 {texture_name}，使用材质底色")
                continue
            preview_notes.append(f"{texture_name} 使用同名贴图 {shared[0].parent.name}")
            png_bytes, has_alpha = _texture_png(shared[0].parent, texture_name)
        textures_alpha[texture_name] = has_alpha
        image_index = builder.add_image_png(texture_name, png_bytes)
        doc["textures"].append({"name": texture_name, "source": image_index, "sampler": 0})
        texture_to_index[texture_name] = len(doc["textures"]) - 1

    material_to_index: dict[tuple[str, tuple[int, int, int, int]], int] = {}
    for material in visible_materials:
        key = (material.texture, material.color)
        if key in material_to_index:
            continue
        r, g, b, a = material.color
        pbr: dict = {
            "baseColorFactor": [r / 255.0, g / 255.0, b / 255.0, a / 255.0],
            "metallicFactor": 0.0,
            "roughnessFactor": 0.85,
        }
        gltf_material: dict = {
            "name": f"{model}_{material.texture or 'untextured'}",
            "pbrMetallicRoughness": pbr,
            "doubleSided": True,
        }
        if material.texture in texture_to_index:
            pbr["baseColorTexture"] = {"index": texture_to_index[material.texture]}
            # For preview, keep alpha cut-out stable on the many hair/skin sheets.
            if textures_alpha.get(material.texture):
                gltf_material["alphaMode"] = "MASK"
                gltf_material["alphaCutoff"] = 0.28
        doc["materials"].append(gltf_material)
        material_to_index[key] = len(doc["materials"]) - 1

    # One glTF skin shared by all visible geometries: joints are in HAnim order.
    first_skin = next(
        (actor.geometries[gi].skin for gi in visible_geometries if actor.geometries[gi].skin),
        None,
    )
    if first_skin is None:
        raise ValueError("visible geometry has no skin")
    if first_skin.bone_count != len(actor.hierarchy):
        raise ValueError("skin bone count does not match HAnim hierarchy")
    inverse = np.asarray(first_skin.inverse_bind, dtype=np.float32)
    inverse_accessor = builder.add_accessor(inverse, _FLOAT, "MAT4")
    doc["skins"].append(
        {
            "name": f"{model}_skin",
            "joints": list(actor.hierarchy),
            "inverseBindMatrices": inverse_accessor,
            "skeleton": actor.hierarchy[0],
        }
    )

    skins = {inverse.tobytes(): 0}
    for geometry_index in visible_geometries:
        geometry = actor.geometries[geometry_index]
        draw_groups = [draw for draw in actor.draws if draw.geometry_index == geometry_index]
        skin_id = None
        if geometry.skin is not None:
            inv = np.asarray(geometry.skin.inverse_bind, dtype=np.float32)
            if inv.shape != inverse.shape:
                raise ValueError("inconsistent inverse bind count")
            if inv.tobytes() not in skins:
                skins[inv.tobytes()] = len(doc["skins"])
                doc["skins"].append(dict(doc["skins"][0],inverseBindMatrices=builder.add_accessor(inv,_FLOAT,"MAT4")))
            skin_id = skins[inv.tobytes()]
        attributes: dict = {}
        position = np.asarray(geometry.points, dtype=np.float32)
        attributes["POSITION"] = builder.add_accessor(
            position, _FLOAT, "VEC3", target=_ARRAY_BUFFER, with_bounds=True
        )
        if geometry.normals:
            normals = np.asarray(
                [_normalize_vector(node) for node in geometry.normals], dtype=np.float32
            )
            attributes["NORMAL"] = builder.add_accessor(
                normals, _FLOAT, "VEC3", target=_ARRAY_BUFFER
            )
        if geometry.uvs is not None:
            uvs = np.asarray(geometry.uvs, dtype=np.float32).reshape((-1, 2))
            # glTF texture coordinates use the top-left image origin, matching
            # the original RenderWare UVs used by these character sheets.
            attributes["TEXCOORD_0"] = builder.add_accessor(
                uvs, _FLOAT, "VEC2", target=_ARRAY_BUFFER
            )
        if geometry.skin is not None:
            joints = np.asarray(geometry.skin.indices, dtype=np.uint16).reshape((-1, 4))
            weights = np.asarray(geometry.skin.weights, dtype=np.float32).reshape((-1, 4))
            attributes["JOINTS_0"] = builder.add_accessor(joints, _UNSIGNED_SHORT, "VEC4", target=_ARRAY_BUFFER)
            attributes["WEIGHTS_0"] = builder.add_accessor(weights, _FLOAT, "VEC4", target=_ARRAY_BUFFER)

        primitives: list[dict] = []
        for draw in draw_groups:
            indices = np.asarray(draw.indices, dtype=np.uint32)
            if indices.size == 0:
                continue
            if int(indices.max()) < 65536:
                index_values = indices.astype(np.uint16)
                index_type = _UNSIGNED_SHORT
            else:
                index_values = indices
                index_type = _UNSIGNED_INT
            index_accessor = builder.add_accessor(
                index_values, index_type, "SCALAR", target=_ELEMENT_ARRAY_BUFFER
            )
            material = geometry.materials[draw.material_index]
            material_index = material_to_index[(material.texture, material.color)]
            primitives.append(
                {
                    "attributes": attributes,
                    "indices": index_accessor,
                    "material": material_index,
                    "mode": 4,
                }
            )
        if not primitives:
            continue
        doc["meshes"].append(
            {"name": f"{model}_geom_{geometry_index:03d}", "primitives": primitives}
        )
        node_index = len(doc["nodes"])
        doc["nodes"].append(
            {
                "name": f"{model}_mesh_{geometry_index:03d}",
                "mesh": len(doc["meshes"]) - 1,
            }
        )
        if skin_id is None:
            frame = actor.atomics[draw_groups[0].atomic_index].frame
            doc["nodes"][frame].setdefault("children", []).append(node_index)
        else:
            doc["nodes"][node_index]["skin"] = skin_id
            doc["scenes"][0]["nodes"].append(node_index)

    # Animations: one rotation and one translation channel for each HAnim joint.
    for clip_name, clip in selected_animations.items():
        samplers: list[dict] = []
        channels: list[dict] = []
        for track_index, track in enumerate(clip.tracks):
            node_index = actor.hierarchy[track_index]
            times = np.asarray([key.time for key in track], dtype=np.float32)
            rotations = np.asarray([key.rotation for key in track], dtype=np.float32)
            norms = np.linalg.norm(rotations, axis=1, keepdims=True)
            rotations = (rotations / np.maximum(norms, 1e-12)).astype(np.float32)
            translations = np.asarray([key.translation for key in track], dtype=np.float32)
            time_accessor = builder.add_accessor(
                times, _FLOAT, "SCALAR", with_bounds=True
            )
            rotation_accessor = builder.add_accessor(
                rotations, _FLOAT, "VEC4"
            )
            translation_accessor = builder.add_accessor(
                translations, _FLOAT, "VEC3"
            )
            rotation_sampler = len(samplers)
            samplers.append(
                {
                    "input": time_accessor,
                    "output": rotation_accessor,
                    "interpolation": "LINEAR",
                }
            )
            channels.append(
                {
                    "sampler": rotation_sampler,
                    "target": {"node": node_index, "path": "rotation"},
                }
            )
            translation_sampler = len(samplers)
            samplers.append(
                {
                    "input": time_accessor,
                    "output": translation_accessor,
                    "interpolation": "LINEAR",
                }
            )
            channels.append(
                {
                    "sampler": translation_sampler,
                    "target": {"node": node_index, "path": "translation"},
                }
            )
        # A standard glTF player sees the exact rest transform until a clip
        # is selected. Every clip neutralizes only the animated rest parents.
        if animated_helpers:
            at_zero = builder.add_accessor([0], _FLOAT, "SCALAR", with_bounds=True)
            for path, value in (("translation", [0,0,0]), ("rotation", [0,0,0,1]), ("scale", [1,1,1])):
                output = builder.add_accessor(value, _FLOAT, f"VEC{len(value)}")
                samplers.append(dict(input=at_zero, output=output, interpolation="STEP"))
                for helper in animated_helpers:
                    channels.append(dict(sampler=len(samplers)-1, target=dict(node=helper, path=path)))
        doc["animations"].append(
            {
                "name": clip_name,
                "samplers": samplers,
                "channels": channels,
                "extras": {"duration": clip.duration, "keyframes": clip.key_count},
            }
        )

    file_size = builder.write(output_path)
    return ExportStats(
        model=model,
        glb_bytes=file_size,
        geometry_count=len(visible_geometries),
        draw_group_count=len(actor.draws),
        triangle_count=actor.visible_triangle_count(),
        frame_count=frame_count,
        joint_count=len(actor.hierarchy),
        animation_count=len(selected_animations),
        keyframe_count=sum(clip.key_count for clip in selected_animations.values()),
        texture_names=tuple(visible_textures),
        bounds_min=tuple(bounds_min),  # type: ignore[arg-type]
        bounds_max=tuple(bounds_max),  # type: ignore[arg-type]
    )


__all__ = ["ExportStats", "decompose_frame_matrix", "export_actor_glb"]
