"""Extract the original character-related PAL4 CPK members to local input data.

The extractor keeps *original* decoded member bytes: DFF meshes, DDS/PNG
textures, ANM motion data, AMF/AMD event data, TAB metadata, and database
files.  It does not convert them to GLB or modify the game installation.

Usage (from the repository root):

    python tools/extract_pal4_assets.py
    python tools/extract_pal4_assets.py --list-only
    python tools/extract_pal4_assets.py --check

Set ``PAL4_GAMEDATA`` or pass ``--gamedata`` when the Steam installation is
somewhere else.  Raw outputs go to ``input/original`` and are intentionally
ignored by Git; the manifest in that directory is the authoritative local
list of extracted paths and SHA-256 values.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from pal4_cpk import CpkArchive, CpkError


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = ROOT / "input" / "original"
DEFAULT_GAMEDATA = Path(
    os.environ.get(
        "PAL4_GAMEDATA",
        r"E:\SteamLibrary\steamapps\common\Chinese Paladin 4\gamedata",
    )
)
OPENPAL4_REPOSITORY = ROOT / "OpenPAL4"
CHARACTER_ARCHIVES = (
    "PALActor.cpk",
    "palweapon.cpk",
    "MatFX.cpk",
    "database.cpk",
    "Effect.cpk",
)
MANIFEST_SCHEMA = "pal4dos-original-asset-extraction-v1"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(8 * 1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def _extension_summary(files) -> dict[str, dict[str, int]]:
    result: dict[str, dict[str, int]] = {}
    for entry in files:
        suffix = Path(entry.output_path).suffix.lower().lstrip(".") or "(none)"
        bucket = result.setdefault(suffix, {"files": 0, "bytes": 0})
        bucket["files"] += 1
        bucket["bytes"] += entry.decoded_bytes
    return dict(sorted(result.items()))


def _archive_summary(archive: CpkArchive) -> dict:
    return {
        "name": archive.path.name,
        "bytes": archive.path.stat().st_size,
        "sha256": sha256_file(archive.path),
        "index_records": archive.count,
        "directories": len(archive.directories),
        "files": len(archive.files),
        "decoded_bytes": sum(entry.decoded_bytes for entry in archive.files),
        "extensions": _extension_summary(archive.files),
    }


def print_summary(summaries: list[dict]) -> None:
    print()
    print(f"{'archive':<16} {'records':>8} {'dirs':>6} {'files':>6} {'decoded MiB':>12}  sha256[:16]")
    for archive in summaries:
        print(
            f"{archive['name']:<16} {archive['index_records']:>8} "
            f"{archive['directories']:>6} {archive['files']:>6} "
            f"{archive['decoded_bytes'] / (1024 * 1024):>12.2f}  {archive['sha256'][:16]}"
        )
    print(
        f"total files={sum(archive['files'] for archive in summaries)} "
        f"decoded={sum(archive['decoded_bytes'] for archive in summaries) / (1024 * 1024):.2f} MiB"
    )


def _openpal4_commit() -> str | None:
    try:
        result = subprocess.run(
            ["git", "-C", str(OPENPAL4_REPOSITORY), "rev-parse", "HEAD"],
            check=True,
            capture_output=True,
            text=True,
        )
        return result.stdout.strip() or None
    except (OSError, subprocess.CalledProcessError):
        return None


def list_only(gamedata: Path, archive_names: tuple[str, ...]) -> int:
    summaries: list[dict] = []
    for name in archive_names:
        archive = CpkArchive(gamedata / name)
        summaries.append(_archive_summary(archive))
    print_summary(summaries)
    return 0


def extract(
    gamedata: Path,
    output: Path,
    archive_names: tuple[str, ...] = CHARACTER_ARCHIVES,
) -> int:
    gamedata = gamedata.resolve()
    output = output.resolve()
    if not gamedata.is_dir():
        raise FileNotFoundError(f"gamedata directory not found: {gamedata}")
    if output == gamedata or output.is_relative_to(gamedata):
        raise CpkError("refusing to extract into the game installation directory")
    output.mkdir(parents=True, exist_ok=True)
    safe_output_prefix = str(output) + os.sep

    started = time.monotonic()
    file_records: list[dict] = []
    summaries: list[dict] = []
    total_decoded = 0

    for name in archive_names:
        archive = CpkArchive(gamedata / name)
        summary = _archive_summary(archive)
        print(
            f"{name}: {len(archive.files)} files, {len(archive.directories)} directories, "
            f"{summary['decoded_bytes'] / (1024 * 1024):.2f} MiB decoded"
        )
        archive_started = time.monotonic()
        with archive:
            for position, entry in enumerate(archive.files, 1):
                data = archive.read(entry)
                if len(data) != entry.decoded_bytes:
                    raise CpkError(f"{entry.member}: decoded length mismatch")
                destination = output.joinpath(*entry.output_path.split("/"))
                if not str(destination.resolve()).startswith(safe_output_prefix):
                    raise CpkError(f"path escapes extraction root: {entry.output_path}")
                destination.parent.mkdir(parents=True, exist_ok=True)
                temporary = destination.with_name(destination.name + ".tmp-pal4")
                temporary.write_bytes(data)
                os.replace(temporary, destination)

                file_records.append(
                    {
                        "path": entry.output_path,
                        "archive": entry.archive,
                        "member": entry.member,
                        "bytes": entry.decoded_bytes,
                        "sha256": hashlib.sha256(data).hexdigest(),
                        "codec": "lzo1x" if entry.codec == 2 else "raw",
                        "encrypted": bool(entry.encryption),
                        "source_offset": entry.offset,
                        "packed_bytes": entry.packed_bytes,
                    }
                )
                if position % 500 == 0 or position == len(archive.files):
                    elapsed = time.monotonic() - archive_started
                    print(
                        f"  {position}/{len(archive.files)} files "
                        f"({elapsed:.1f}s)"
                    )
        total_decoded += summary["decoded_bytes"]
        summaries.append(summary)

    manifest = {
        "schema": MANIFEST_SCHEMA,
        "description": (
            "Unmodified decoded members of the original PAL4 CPK archives. "
            "Raw research input; not a runtime deliverable."
        ),
        "extracted_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source_gamedata": str(gamedata),
        "openpal4_reference_commit": _openpal4_commit(),
        "openpal4_reader_sources": [
            "OpenPAL4/game/core/resources/package.cpp",
            "OpenPAL4/game/core/resources/package_tea.cpp",
            "OpenPAL4/game/core/resources/package_archive_index.cpp",
            "OpenPAL4/game/third_party/minilzo-2.09/minilzo.c",
        ],
        "totals": {
            "archives": len(summaries),
            "directories": sum(summary["directories"] for summary in summaries),
            "files": len(file_records),
            "decoded_bytes": total_decoded,
        },
        "archives": summaries,
        "files": file_records,
    }
    manifest_path = output / "manifest.json"
    temporary_manifest = manifest_path.with_name(manifest_path.name + ".tmp")
    temporary_manifest.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    os.replace(temporary_manifest, manifest_path)
    print_summary(summaries)
    print(f"manifest: {manifest_path}")
    print(f"extraction time: {time.monotonic() - started:.1f}s")
    return 0


def check(output: Path, gamedata: Path | None) -> int:
    output = output.resolve()
    manifest_path = output / "manifest.json"
    if not manifest_path.is_file():
        print(f"manifest not found: {manifest_path}", file=sys.stderr)
        return 1
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("schema") != MANIFEST_SCHEMA:
        print("manifest schema does not match this extractor", file=sys.stderr)
        return 1
    expected = manifest["files"]
    failures: list[str] = []
    actual_total = 0
    for position, record in enumerate(expected, 1):
        path = output.joinpath(*record["path"].split("/"))
        if not path.is_file():
            failures.append(f"missing: {record['path']}")
            continue
        actual_size = path.stat().st_size
        actual_total += actual_size
        if actual_size != record["bytes"]:
            failures.append(
                f"size mismatch: {record['path']} ({actual_size} != {record['bytes']})"
            )
            continue
        if sha256_file(path) != record["sha256"]:
            failures.append(f"sha256 mismatch: {record['path']}")
        if position % 1000 == 0:
            print(f"checked {position}/{len(expected)} files")

    expected_paths = {record["path"] for record in expected}
    actual_paths = {
        path.relative_to(output).as_posix()
        for path in output.rglob("*")
        if path.is_file() and path.name != "manifest.json"
    }
    extras = sorted(actual_paths - expected_paths)
    if extras:
        failures.append(f"unexpected files: {len(extras)} (first: {extras[:3]})")

    if gamedata is not None and gamedata.is_dir():
        for archive in manifest["archives"]:
            path = gamedata / archive["name"]
            if not path.is_file():
                failures.append(f"source archive missing: {path}")
                continue
            if sha256_file(path) != archive["sha256"]:
                failures.append(f"source archive hash changed: {path}")

    totals = manifest["totals"]
    if actual_total != totals["decoded_bytes"]:
        failures.append(
            f"total bytes mismatch: {actual_total} != {totals['decoded_bytes']}"
        )
    if len(expected) != totals["files"]:
        failures.append("manifest file count does not match totals")
    if failures:
        for failure in failures[:50]:
            print(f"FAIL: {failure}", file=sys.stderr)
        print(f"{len(failures)} check failure(s)", file=sys.stderr)
        return 1
    print(
        f"OK: {len(expected)} files, {actual_total} bytes, "
        f"{len(manifest['archives'])} source archives"
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gamedata", type=Path, default=DEFAULT_GAMEDATA)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument(
        "--archive",
        action="append",
        dest="archives",
        help="archive file name to process; repeatable (default: all character-related archives)",
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--list-only", action="store_true", help="show archive counts without extracting")
    mode.add_argument("--check", action="store_true", help="verify previously extracted files")
    args = parser.parse_args()
    archive_names = tuple(args.archives) if args.archives else CHARACTER_ARCHIVES
    try:
        if args.list_only:
            return list_only(args.gamedata, archive_names)
        if args.check:
            return check(args.output, args.gamedata)
        return extract(args.gamedata, args.output, archive_names)
    except (CpkError, OSError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
