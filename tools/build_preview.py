"""Build the local HTML preview from the extracted original PAL4 actor data.

The preview covers the four playable-role models (101, 103, 106, 105), six
major boss models, and the five extra 101 stunt rigs referenced by the Stunt
table. It is a development aid, not a release asset and not an Astra
integration test.

Usage (from the repository root):

    python tools/build_preview.py

Then serve ``dist/preview`` over HTTP; ES modules and the GLB fetches do not
work from a file:// page.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import struct
import sys
import tarfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

from PIL import Image

from pal4_glb import export_actor_glb


ROOT = Path(__file__).resolve().parent.parent
RAW_ROOT = ROOT / "input" / "original"
SOURCE = ROOT / "src" / "preview"
OUTPUT = ROOT / "dist" / "preview"
THREE_ARCHIVE = ROOT / "vendor" / "three-local-0.188.0.tgz"

# Names, IDs and levels come from Pal4db.db: four Role rows and six bosses
# selected from Monster where IS_BOSS=1 (B20/B21 玄霄, B19 夙瑶, B18 归邪,
# B15 句芒, B14 衔烛之龙).  Accent colors are preview-only UI choices.
CHARACTERS = (
    {"id": "101", "name": "云天河", "role_id": 1001, "tag": "ROLE", "group": "heroes", "accent": "#d8bd86"},
    {"id": "103", "name": "韩菱纱", "role_id": 1002, "tag": "ROLE", "group": "heroes", "accent": "#e2837f"},
    {"id": "106", "name": "柳梦璃", "role_id": 1003, "tag": "ROLE", "group": "heroes", "accent": "#c5a6e8"},
    {"id": "105", "name": "慕容紫英", "role_id": 1004, "tag": "ROLE", "group": "heroes", "accent": "#8bb7ec"},
    {"id": "B20", "name": "玄霄", "role_id": 2598, "tag": "BOSS", "group": "bosses", "accent": "#93c5e8", "level": 60},
    {"id": "B21", "name": "玄霄·变身", "role_id": 2599, "tag": "BOSS", "group": "bosses", "accent": "#ef917e", "level": 60},
    {"id": "B19", "name": "夙瑶", "role_id": 2597, "tag": "BOSS", "group": "bosses", "accent": "#9bb9d8", "level": 59},
    {"id": "B18", "name": "归邪", "role_id": 2596, "tag": "BOSS", "group": "bosses", "accent": "#d3a16e", "level": 56},
    {"id": "B15", "name": "句芒", "role_id": 2593, "tag": "BOSS", "group": "bosses", "accent": "#9dcc91", "level": 55},
    {"id": "B14", "name": "衔烛之龙", "role_id": 2592, "tag": "BOSS", "group": "bosses", "accent": "#ddb669", "level": 50},
)

CHARACTER_GROUPS = (
    {"id": "heroes", "label": "主角", "members": ["101", "103", "106", "105"]},
    {"id": "bosses", "label": "敌方", "members": ["B20", "B21", "B19", "B18", "B15", "B14"]},
)
CHARACTER_ORDER = [member for group in CHARACTER_GROUPS for member in group["members"]]
CHARACTERS_BY_ID = {character["id"]: character for character in CHARACTERS}

# Stunt rows 5500..5524 are the four per-hero blocks in the original table:
# 7 rows for 101, then 6 each for 103 / 106 / 105.  Several learn-by-event
# stunts have a 0 level-limit cell, so the level columns alone do not identify
# ownership reliably.  Every row here is rendered in the preview's move list.
HERO_STUNT_RANGES = {
    "101": (5500, 5506),
    "103": (5507, 5512),
    "106": (5513, 5518),
    "105": (5519, 5524),
}

THREE_MEMBERS = (
    "three/build/three.core.js",
    "three/build/three.module.js",
    "three/examples/jsm/loaders/GLTFLoader.js",
    "three/examples/jsm/utils/BufferGeometryUtils.js",
    "three/examples/jsm/utils/SkeletonUtils.js",
    "three/LICENSE",
)


def natural_key(text: str) -> list[tuple[int, object]]:
    """Stable ordering for mixed numeric and alphabetic resource names."""
    return [
        (0, int(part)) if part.isdigit() else (1, part.lower())
        for part in re.findall(r"\d+|[^\d]+", text)
    ]


def read_animations(actor_dir: Path, asset_id: str) -> list[dict]:
    animations: list[dict] = []
    for path in sorted(actor_dir.glob("*.anm"), key=lambda item: natural_key(item.stem)):
        data = path.read_bytes()
        key_count = struct.unpack_from("<I", data, 20)[0]
        duration = struct.unpack_from("<f", data, 28)[0]
        animations.append(
            {
                "asset": asset_id,
                "name": path.stem,
                "duration": round(duration, 6),
                "keyframes": key_count,
            }
        )
    return animations


def publish_texture(src: Path, dest: Path) -> tuple[int, int]:
    """Copy a PNG or decode a DDS to PNG for the preview gallery."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    temporary = dest.with_name(dest.name + ".tmp")
    with Image.open(src) as image:
        size = image.size
        if src.suffix.lower() == ".png":
            shutil.copyfile(src, temporary)
        else:
            image.convert("RGBA").save(temporary, format="PNG")
    temporary.replace(dest)
    return size


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def copy_source() -> None:
    for name in ("index.html", "viewer.css", "viewer.js", "favicon.svg"):
        destination = OUTPUT / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SOURCE / name, destination)

    with tarfile.open(THREE_ARCHIVE, "r:gz") as archive:
        for member_name in THREE_MEMBERS:
            member = archive.getmember(member_name)
            relative = member_name.removeprefix("three/")
            destination = OUTPUT / "vendor" / "three" / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(archive.extractfile(member).read())

    orbit_destination = (
        OUTPUT / "vendor" / "three" / "examples" / "jsm" / "controls" / "OrbitControls.js"
    )
    orbit_destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(SOURCE / "vendor" / "OrbitControls.js", orbit_destination)


def _stats_payload(stats, animations: list[dict]) -> dict:
    return {
        "meshes": stats.geometry_count,
        "draws": stats.draw_group_count,
        "triangles": stats.triangle_count,
        "frames": stats.frame_count,
        "joints": stats.joint_count,
        "animations": len(animations),
        "keyframes": sum(animation["keyframes"] for animation in animations),
    }


def _bounds_payload(stats) -> dict:
    return {"min": list(stats.bounds_min), "max": list(stats.bounds_max)}


def _load_hero_stunts() -> dict[str, list[dict]]:
    """Read the four per-hero Stunt blocks and resolve their ANM/rig targets."""
    portable_tools = ROOT / "OpenPAL4" / "tools" / "portable"
    if str(portable_tools) not in sys.path:
        sys.path.insert(0, str(portable_tools))
    from game_database_reader import read_database

    tables = read_database((RAW_ROOT / "database" / "Pal4db.db").read_bytes())["tables"]
    stunt_table = tables["Stunt"]
    field_names = [field["name"] for field in stunt_table["fields"]]
    rows = [dict(zip(field_names, row)) for row in stunt_table["rows"]]
    by_id = {row["ID"]: row for row in rows}
    actor_root = RAW_ROOT / "PALActor"

    def resolve_asset(model: str, animation: str | None) -> str | None:
        if not animation:
            return None
        primary = actor_root / model / f"{animation}.anm"
        if primary.is_file():
            return model
        variant = f"{model}{animation}"
        if (actor_root / variant / f"{variant}.dff").is_file() and (
            actor_root / variant / f"{animation}.anm"
        ).is_file():
            return variant
        raise RuntimeError(f"{model}: cannot locate Stunt {animation} animation/rig")

    result: dict[str, list[dict]] = {}
    for model, (first_id, last_id) in HERO_STUNT_RANGES.items():
        stunts: list[dict] = []
        for stunt_id in range(first_id, last_id + 1):
            row = by_id.get(stunt_id)
            if row is None:
                raise RuntimeError(f"Stunt row {stunt_id} missing for {model}")
            animation = row["ANIMATION"] or None
            stunts.append(
                {
                    "id": stunt_id,
                    "name": row["NAME"],
                    "animation": animation,
                    "asset": resolve_asset(model, animation),
                    "effect": row["EFFECT"] or None,
                    "target_effect": row["TARGET_EF"] or None,
                    "target_bind": row["TARGET_BIND"] or None,
                    "attached_skill": row["ATTACHED_SKILL"],
                    "model": row["MODEL"] or None,
                    "description": row.get("DESCRIPTION", ""),
                }
            )
        result[model] = stunts
    return result


def _texture_sources(directories: list[Path]) -> dict[str, Path]:
    """Map texture stem -> source file, preferring a PNG over decoded DDS."""
    result: dict[str, Path] = {}
    for directory in directories:
        for path in sorted(directory.iterdir(), key=lambda item: natural_key(item.name)):
            if not path.is_file() or path.suffix.lower() not in (".png", ".dds"):
                continue
            existing = result.get(path.stem)
            if existing is None or (
                existing.suffix.lower() != ".png" and path.suffix.lower() == ".png"
            ):
                result[path.stem] = path
    return result


def build() -> int:
    started = time.monotonic()
    manifest = json.loads((RAW_ROOT / "manifest.json").read_text(encoding="utf-8"))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    copy_source()

    hero_stunts = _load_hero_stunts()
    actor_root = RAW_ROOT / "PALActor"
    characters: dict[str, dict] = {}
    total_glb_bytes = 0
    total_texture_files = 0

    for model in CHARACTER_ORDER:
        description = CHARACTERS_BY_ID[model]
        actor_dir = actor_root / model
        stunts = hero_stunts.get(model, [])
        variant_ids = sorted(
            {
                stunt["asset"]
                for stunt in stunts
                if stunt["asset"] and stunt["asset"] != model
            },
            key=natural_key,
        )
        print(f"building preview for {model} ...", flush=True)
        primary_stats = export_actor_glb(model, actor_dir, OUTPUT / "models" / f"{model}.glb")
        animations_by_name: dict[str, dict] = {
            animation["name"]: animation
            for animation in read_animations(actor_dir, model)
        }
        if len(animations_by_name) != primary_stats.animation_count:
            raise RuntimeError(f"{model}: primary animation metadata count mismatch")

        variants: dict[str, dict] = {}
        exported_glb_bytes = primary_stats.glb_bytes
        all_stats = [primary_stats]
        for variant_id in variant_ids:
            variant_dir = actor_root / variant_id
            variant_stats = export_actor_glb(
                variant_id, variant_dir, OUTPUT / "models" / f"{variant_id}.glb"
            )
            variant_animations = read_animations(variant_dir, variant_id)
            for animation in variant_animations:
                if animation["name"] in animations_by_name:
                    raise RuntimeError(
                        f"{model}: duplicate animation {animation['name']!r} across primary and {variant_id}"
                    )
                animations_by_name[animation["name"]] = animation
            variants[variant_id] = {
                "glb": f"models/{variant_id}.glb",
                "glbBytes": variant_stats.glb_bytes,
                "bounds": _bounds_payload(variant_stats),
                "stats": _stats_payload(variant_stats, variant_animations),
                "sourceDirectory": f"PALActor/{variant_id}",
            }
            exported_glb_bytes += variant_stats.glb_bytes
            all_stats.append(variant_stats)

        animations = sorted(animations_by_name.values(), key=lambda item: natural_key(item["name"]))
        if not animations:
            raise RuntimeError(f"{model}: no animations")
        default_animation = next(
            (name for name in ("C01", "Z01") if name in animations_by_name),
            animations[0]["name"],
        )

        main_names = sorted(
            {
                name
                for stats in all_stats
                for name in stats.texture_names
                if name
            },
            key=natural_key,
        )
        texture_directories = [actor_dir] + [actor_root / variant_id for variant_id in variant_ids]
        sources = _texture_sources(texture_directories)
        missing = [name for name in main_names if name not in sources]
        if missing:
            raise RuntimeError(f"{model}: referenced textures missing: {missing}")
        ordered_names = main_names + [
            name for name in sorted(sources, key=natural_key) if name not in set(main_names)
        ]
        textures: list[dict] = []
        for name in ordered_names:
            source = sources[name]
            destination = OUTPUT / "textures" / model / f"{name}.png"
            width, height = publish_texture(source, destination)
            textures.append(
                {
                    "name": name,
                    "file": source.name,
                    "url": f"textures/{model}/{quote(destination.name)}",
                    "bytes": source.stat().st_size,
                    "width": width,
                    "height": height,
                }
            )
        total_texture_files += len(textures)
        total_glb_bytes += exported_glb_bytes

        accent = description["accent"]
        accent_rgb = ", ".join(
            str(int(accent[index : index + 2], 16))
            for index in (1, 3, 5)
        )
        stats_payload = _stats_payload(primary_stats, animations)
        character_record = {
            **description,
            "accentRgb": accent_rgb,
            "glb": f"models/{model}.glb",
            "glbBytes": primary_stats.glb_bytes,
            "bounds": _bounds_payload(primary_stats),
            "stats": stats_payload,
            "animations": animations,
            "defaultAnimation": default_animation,
            "mainTextures": main_names,
            "textures": textures,
            "variants": variants,
            "stunts": stunts,
            "sourceDirectory": f"PALActor/{model}",
        }
        characters[model] = character_record
        print(
            f"  {exported_glb_bytes / (1024 * 1024):.1f} MiB GLB · "
            f"{primary_stats.geometry_count} meshes · {primary_stats.triangle_count} triangles · "
            f"{len(animations)} animations · {len(textures)} texture files"
            + (f" · {len(variants)} stunt rigs" if variants else ""),
            flush=True,
        )

    actor_archive = next(
        archive for archive in manifest["archives"] if archive["name"] == "PALActor.cpk"
    )
    preview_data = {
        "schema": "pal4dos-preview-v2",
        "builtAtUtc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "openpal4ReferenceCommit": manifest.get("openpal4_reference_commit"),
        "library": {
            "archives": manifest["totals"]["archives"],
            "files": manifest["totals"]["files"],
            "decoded_bytes": manifest["totals"]["decoded_bytes"],
            "actorDirectories": actor_archive["directories"],
        },
        "characterOrder": CHARACTER_ORDER,
        "characterGroups": list(CHARACTER_GROUPS),
        "characters": characters,
    }
    write_text(
        OUTPUT / "preview-data.js",
        "window.PAL4_PREVIEW_DATA = "
        + json.dumps(preview_data, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
    )
    write_text(
        OUTPUT / "preview-data.json",
        json.dumps(preview_data, ensure_ascii=False, indent=1) + "\n",
    )

    print(
        f"preview ready: {OUTPUT}\n"
        f"  {len(characters)} characters · {total_glb_bytes / (1024 * 1024):.1f} MiB GLB · "
        f"{total_texture_files} textures · {time.monotonic() - started:.1f}s",
        flush=True,
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check-files",
        action="store_true",
        help="only verify that the built preview files exist",
    )
    args = parser.parse_args()
    if args.check_files:
        required = [
            OUTPUT / "index.html",
            OUTPUT / "viewer.js",
            OUTPUT / "viewer.css",
            OUTPUT / "preview-data.js",
            OUTPUT / "vendor/three/build/three.module.js",
        ]
        data_path = OUTPUT / "preview-data.json"
        if data_path.is_file():
            data = json.loads(data_path.read_text(encoding="utf-8"))
            for character in data["characters"].values():
                required.append(OUTPUT / character["glb"])
                for variant in character.get("variants", {}).values():
                    required.append(OUTPUT / variant["glb"])
        missing = [str(path) for path in required if not path.is_file()]
        if missing:
            print("missing preview files:")
            print("\n".join(missing))
            return 1
        print(f"OK: preview files exist at {OUTPUT}")
        return 0
    return build()


if __name__ == "__main__":
    raise SystemExit(main())
