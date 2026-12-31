"""Package only WAV effects referenced by the locally built EFT scripts."""
import argparse
import base64
import json
import re
import wave
from pathlib import Path

from atlas_actors import OUT, payload, dump
from extract_pal4_assets import DEFAULT_GAMEDATA


def references(items):
    for node in items:
        if node["kind"] == "Sound3DObject":
            name = node["a"]["Sound3D_SoundFile"]
            if not re.fullmatch(r"W[A-Z]\d{3}\.wav", name):
                raise ValueError(f"Unexpected sound reference {name!r}")
            for task in node["tasks"]:
                if task["type"] == "PlaySound3DTask":
                    yield name
        yield from references(node["children"])


def build(folder):
    files = []
    scripts = 0
    for entry in json.loads((OUT / "effects.json").read_bytes()):
        if "Sound3DObject" not in entry["kinds"]:
            continue
        scripts += 1
        data = (OUT / entry["asset"]).read_bytes()
        objects = json.loads(data.split(b"currentScript,", 1)[1][:-2])
        files.extend(references(objects))
    total = 0
    lengths = {}
    for name in sorted(set(files)):
        path = folder / name
        with wave.open(str(path)) as wav:
            if not wav.getnframes():
                raise ValueError(f"Empty WAV {path}")
            lengths[name] = wav.getnframes() / wav.getframerate()
        data = path.read_bytes()
        total += len(data)
        payload(OUT / "sounds" / (name + ".js"), b'"' + base64.b64encode(data) + b'"')
    dump(OUT / "sounds/lengths.json", lengths)
    print(f"{scripts} scripts, {len(files)} events, {len(set(files))} WAV, {total} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gamedata", type=Path, default=DEFAULT_GAMEDATA)
    build(parser.parse_args().gamedata / "PALSound")
