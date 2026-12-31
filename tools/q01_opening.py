#!/usr/bin/env python3
"""Build the first playable Qingluan Peak opening from original Q01 CSB data.

This does not execute the game's VM at runtime. It statically traces the
NewGame -> Q01_N01_init -> func2001 path from the original CSB and packages
the resolved service calls. Every dialogue/action/camera command keeps its
source function and compact bytecode offset for provenance and tests.
"""
from __future__ import annotations

from copy import deepcopy
from pathlib import Path
import json
import math
import re
import shutil
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import chapter
import pal4_csb as csb
import pal4_csb_trace as trace
from extract_pal4_assets import DEFAULT_GAMEDATA
from inventory_scene_objects import Reader
from pal4_cpk import CpkArchive
from build_battle import events, weapon, portrait_regions

OUT = ROOT / "dist" / "opening"
SCRIPT = ROOT / "input" / "story" / "script"
SCENES = ROOT / "input" / "scene-original" / "core" / "scenedata" / "Q01"
WORLD = ROOT / "input" / "scene-original" / "world" / "q01"
ACTOR_ROOT = ROOT / "input" / "original" / "PALActor"
U = 0.025
MODEL_CLIPS = {
    "101": ["C01", "C02", "C03", "J08", "J13", "J14", "J16", "J17", "C08", "Z01", "Z04"],
    "201J": ["J01"],
    "408": ["C02", "J01", "Z01", "Z04", "Z03", "X01"],
}
LINE_NAMES = {"云天河", "小山猪", "？？"}
MISSING_VOICE_EXPECTED = {"40001", "40003", "40007", "40016", "40017", "40019"}
SCENE_MAP = {
    "N01": ("Q01N01", WORLD / "N01" / "N01.bsp"),
    "Q01": ("Q01Q01", WORLD / "Q01" / "Q01.bsp"),
}


def clean_line(raw: str) -> tuple[str, str]:
    raw = re.sub(r"<colour[^>]*>|</colour>|<dc\d>|</dc\d>", "", raw)
    if "：" not in raw:
        raise ValueError("dialogue line without speaker separator: " + raw[:40])
    speaker, text = raw.split("：", 1)
    speaker = speaker.strip()
    if speaker not in LINE_NAMES:
        raise ValueError("unexpected Q01 opening speaker " + repr(speaker))
    return speaker, text.strip()


def step_dict(name: str, source: str, call) -> dict:
    return {
        "name": name, "service": call.service, "args": call.args,
        "offset": call.offset, "pc": call.pc, "source": source,
        "storyAfter": call.story,
    }


def read_scene_meta(scene: str) -> dict:
    r = Reader((SCENES / scene / "npcInfo.npc").read_bytes())
    npcs = []
    for _ in range(r.u32()):
        name, resource, default_action = r.text(), r.text(), r.text()
        pos, rotation = r.point(), r.point()
        flags = [r.u32() for _ in range(3)]
        r.xml_root(); r.xml_root()
        npcs.append({"name": name, "model": resource, "action": default_action,
                     "position": pos, "yaw": rotation[1], "flags": flags,
                     "visible": bool(flags[0])})
    g = Reader((SCENES / scene / "GameObjs.gob").read_bytes())
    types = [g.u32() for _ in range(g.u32())]
    objects = []
    for typ in types:
        rec = {"type": typ, "name": g.text(), "directory": g.text(),
               "model": g.text(), "variant": g.text(), "position": g.point(),
               "rotation": g.point(), "script": g.text()}
        rec["flags"] = [g.u32() for _ in range(4)]
        g.xml_root()
        objects.append(rec)
    return {"npcs": npcs, "objects": objects}


def load_cameras() -> dict:
    result = {}
    for scene in ("N01", "Q01"):
        result[scene] = {}
        for file in sorted((SCENES / scene).glob("*.cam")):
            shots = chapter.cameras(scene, file.stem, "Q01")
            result[scene][file.stem] = shots
    return result


def initial_state() -> dict:
    return {"scene": None, "story": 10100, "x": 0.0, "y": 0.0, "z": 0.0,
            "yaw": 0.0, "visiblePlayers": {101: True}, "npc": {}, "objects": {},
            "portrait": None, "motion": None, "camera": None, "camPlay": None, "reel": None,
            "explore": False, "unlocked": False, "locked": True,
            "equip": [], "music": None}


def apply_state(state: dict, step: dict, cameras: dict, npcs_by_scene: dict) -> None:
    """Update the enough-to-describe-a-cue state machine in script order.

    Blocking waits are implicit: this is only used to label dialogue
    snapshots. The browser actually plays every wait and transition.
    """
    name, args = step["name"], step["args"]
    if "storyAfter" in step:
        state["story"] = step["storyAfter"]
    if name == "giArenaLoad":
        scene = args[1]
        state["scene"] = scene
        state["npc"] = {n["model"]: n["visible"] for n in npcs_by_scene[scene]}
        state["explore"] = False
        state["camera"] = None
    elif name == "giPlayerCurrentSetPos":
        state["x"], state["y"], state["z"] = args
        state["visiblePlayers"][101] = True
    elif name == "giPlayerCurrentSetAng":
        state["yaw"] = args[0]
    elif name == "giPlayerSetDir":
        state["yaw"] = args[-2] if len(args) > 2 else args[0]
    elif name == "giPlayerRunTo":
        state["x"], state["y"], state["z"] = args[1:4]
    elif name == "giNpcRunTo":
        key = args[0]
        model = next((n["model"] for n in npcs_by_scene[state["scene"]] if n["name"] == key), None)
        if model is None:
            raise ValueError("unknown NPC " + key)
        state["npc"][model] = True
        state.setdefault("npcPose", {})[model] = list(args[1:4])
    elif name == "giSetNpcVisible":
        key, visible = args
        model = next((n["model"] for n in npcs_by_scene[state["scene"]] if n["name"] == key), None)
        if model is not None:
            state["npc"][model] = bool(visible)
    elif name == "giSetObjectVisible":
        state["objects"][args[0]] = bool(args[1])
    elif name == "giSetPortrait":
        state["portrait"] = {"name": args[0], "left": bool(args[1])}
    elif name == "giPlayerDoAction":
        state["motion"] = {"clip": args[1], "mode": args[2], "hold": args[2] == -1}
    elif name in ("giPlayerUnHoldAct", "giPlayerEndAction"):
        if name == "giPlayerEndAction":
            state["motion"] = None
        elif state["motion"]:
            state["motion"] = dict(state["motion"], hold=False)
    elif name == "giCameraPrepare":
        state["camPlay"] = None
        state["reel"] = args[0]
    elif name == "giCameraRunSingle":
        reel = state["reel"]
        rec = cameras[state["scene"]][reel][args[0]]
        wait = bool(args[1])
        if wait or state["camera"] is None or state["explore"] or rec["cut"] == 1 or rec["duration"] <= 0:
            state["camera"] = rec
            state["camPlay"] = None
        else:
            state["camPlay"] = {"from": deepcopy(state["camera"]), "to": rec,
                                "time": 0.0, "duration": rec["duration"]}
            state["camera"] = rec
        state["explore"] = False
    elif name == "giCameraWait":
        if state.get("camPlay"):
            state["camera"] = state["camPlay"]["to"]
            state["camPlay"] = None
    elif name == "giWait" and state.get("camPlay"):
        play = state["camPlay"]
        play["time"] += args[0]
        if play["time"] >= play["duration"] - 1e-9:
            state["camera"] = play["to"]
            state["camPlay"] = None
    elif name == "giCameraSetMode":
        state["explore"] = True
    elif name == "giCameraSeekToPlayer":
        state["explore"] = True
    elif name == "giPlayerLock":
        state["locked"] = True
    elif name == "giPlayerUnLock":
        state["locked"] = False
        state["unlocked"] = True
    elif name == "giScriptMusicPlay":
        state["music"] = args[0].lower()
    elif name in ("giAddPlayerEquip",):
        state["equip"].append(args[1])
    if name == "giPlayerCurrentSetPos" or name == "giPlayerRunTo":
        state["visiblePlayers"][101] = True


def places_for(state: dict, npcs_by_scene: dict) -> dict:
    places = {"101": [state["x"], state["z"], state["yaw"],
                      bool(state["visiblePlayers"].get(101, True)), state["y"]]}
    for npc in npcs_by_scene.get(state["scene"]) or []:
        model = npc["model"]
        if model == "101" or model not in MODEL_CLIPS:
            continue
        if model not in state["npc"]:
            continue
        x, y, z = npc["position"]
        if model in state.get("npcPose", {}):
            x, y, z = state["npcPose"][model]
        places[model] = [x, z, npc["yaw"], bool(state["npc"].get(model, False)), y]
    return places


def snapshot(state: dict, npcs_by_scene: dict) -> dict:
    return {"scene": state["scene"], "story": state["story"],
            "places": places_for(state, npcs_by_scene),
            "camera": deepcopy(state["camera"]), "cameraPlay": deepcopy(state.get("camPlay")), "overhead": False,
            "reel": state.get("reel"),
            "portrait": deepcopy(state["portrait"]), "motion": deepcopy(state["motion"]),
            "explore": state["explore"], "music": state["music"],
            "equip": list(state["equip"]), "objects": deepcopy(state["objects"])}


def make_steps():
    script = csb.load_csb(SCRIPT / "script.csb")
    q01 = csb.load_csb(SCRIPT / "Q01.csb")
    ng = trace.linear_calls(script, "NewGame", {})
    opening = trace.linear_calls(q01, "func2001", {0: 10100})
    assert ng.globals[0] == 10100 and opening.globals[0] == 10201
    assert len(ng.calls) == 8 and len(opening.calls) == 164
    steps = [step_dict(c.name, "script.csb/NewGame", c) for c in ng.calls]
    for call in opening.calls:
        step = step_dict(call.name, "Q01.csb/func2001", call)
        if call.name == "giArenaLoad":
            # giArenaLoad synchronously pushes the new scene initializer.
            # On the opening path that is Q01_Q01_init with story=10201.
            entered = trace.linear_calls(q01, "Q01_Q01_init", {0: 10201})
            assert [c.name for c in entered.calls] == [
                "giSetObjectVisible", "giSetObjectVisible", "giSetObjectVisible",
                "giArenaReadyRestore"]
            step["entered"] = [step_dict(c.name, "Q01.csb/Q01_Q01_init", c) for c in entered.calls]
        steps.append(step)
    # Q01_N01_init resumes after func2001 and acknowledges the restored arena.
    steps.append({"name": "giArenaReadyRestore", "service": 67, "args": [], "offset": 584,
                  "pc": 0, "source": "Q01.csb/Q01_N01_init", "afterOpening": True,
                  "storyAfter": 10201})
    return steps


def prepare(out: Path) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    steps = make_steps()
    cameras = load_cameras()
    scenes = {scene: read_scene_meta(scene) for scene in SCENE_MAP}
    npcs_by_scene = {scene: scenes[scene]["npcs"] for scene in SCENE_MAP}
    state = initial_state()
    rows = []
    cues = {}
    for index, step in enumerate(steps):
        name, args = step["name"], step["args"]
        if name == "giTalk":
            raw, voice = args
            who, text = clean_line(raw)
            source = step["source"]
            row = [voice, who, text]
            rows.append(row)
            cues[voice] = dict(
                sequence=len(rows), voice=voice, text=text, raw=raw, who=who,
                offset=step["offset"], source=source, step=index,
                **snapshot(state, npcs_by_scene),
            )
            cues[voice]["voiceFile"] = (
                f"{voice}.mp3" if (DEFAULT_GAMEDATA / "PALSound" / f"{voice}.mp3").is_file()
                else None
            )
            if cues[voice]["voiceFile"] is None and voice not in MISSING_VOICE_EXPECTED:
                raise ValueError("unexpected missing voice " + voice)
        apply_state(state, step, cameras, npcs_by_scene)
        # Nested synchronous scene initializer calls follow arena load.
        for child in step.get("entered", []):
            apply_state(state, child, cameras, npcs_by_scene)
    final = snapshot(state, npcs_by_scene)
    final["tutorial"] = 10
    final["finished"] = True
    final["unlocked"] = True
    final["music"] = "p23"
    assert len(rows) == 25 and len(cues) == 25
    assert [r[0] for r in rows] == [str(40001 + i) for i in range(25)]
    assert final["story"] == 10201 and final["scene"] == "Q01"
    assert final["explore"] and final["unlocked"]
    assert abs(final["places"]["101"][0] + 579) < .01 and abs(final["places"]["101"][1] + 421) < .01
    assert abs(final["places"]["101"][2] - 174) < .01

    files = []
    # BSPs use the shared native packer, now with explicit source paths.
    worlds = {}
    for scene, (code, source) in SCENE_MAP.items():
        built = chapter.build_map(code, out, source=str(source))
        files.extend(built)
        worlds[scene] = code + ".json"

    # Actor GLBs and their AMF marks are the same exporter as the M19 sample.
    actor_events = {}
    for model, clips in MODEL_CLIPS.items():
        folder = ACTOR_ROOT / model
        actor_events[model] = {c: events(folder, c) for c in clips}
        from pal4_glb import export_actor_glb
        export_actor_glb(model, folder, out / f"{model}.glb", animation_names=clips)
        files.append(f"{model}.glb")
    weapon_draws = weapon("WTA", out, "WTA1")
    files.extend(["WTA.png"])
    manifest = {"events": actor_events, "portraits": {}, "weapons": {"WTA": weapon_draws}}
    (out / "opening-data.json").write_text(
        json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    files.append("opening-data.json")

    # Dialogue expressions 101A..H come from the original numbered portrait sheet.
    title = chapter.title(out)
    for name in ("biaoti0.png", "biaoti20.png", "biaoti30.png", "title-yj01.png", "title-yun.png"):
        files.append(name)
    faces = portrait_set(list(("101" + c) for c in "ABCDEFGH"), out)
    files.extend(sorted({face["sheet"] for face in faces.values()}))

    # Only the opening tracks/sounds and real voice files enter this chapter pack.
    music_sources = {"p23": "p23.smp"}
    for name, source_name in music_sources.items():
        source = DEFAULT_GAMEDATA / "Music" / source_name
        target = out / (name + ".mp3")
        if not target.exists() or target.stat().st_mtime < source.stat().st_mtime:
            with CpkArchive(source) as archive:
                member, = archive.files
                target.write_bytes(archive.read(member))
        files.append(target.name)
    for sound in ("WJ001", "WJ002", "WJ003", "WJ025"):
        source = DEFAULT_GAMEDATA / "PALSound" / (sound + ".wav")
        shutil.copyfile(source, out / (sound.lower() + ".wav"))
        files.append(sound.lower() + ".wav")
    for voice in sorted({c["voiceFile"] for c in cues.values() if c["voiceFile"]}):
        source = DEFAULT_GAMEDATA / "PALSound" / voice
        shutil.copyfile(source, out / voice)
        files.append(voice)

    data = {
        "schema": "pal4dos-q01-opening-v1", "title": "青鸾峰 · 序章",
        "id": "Q01.opening", "startStory": 10100, "endStory": 10201,
        "unit": U, "steps": steps, "rows": rows, "cues": cues,
        "cameras": cameras, "worlds": worlds, "scenes": scenes,
        "final": final, "faces": faces, "title": title,
        "sources": {
            "entry": "script.csb NewGame (97 instructions)",
            "scene": "Q01.csb Q01_N01_init -> func2001 (2348 instructions) -> Q01_Q01_init",
            "path": "NewGame story=10100 -> Q01_N01_init -> func2001 -> Q01_Q01_init(10201) -> func2001 -> Q01_N01_init giArenaReadyRestore",
            "missingMovies": ["1A.bik", "Pal4A.bik"],
            "unimplemented": [
                "Jeffect001 两次显隐所需的原版类型8特效链",
                "原版教程10的窗口和文字",
                "原始场景环境 DFF 与完整 GOB 资源",
            ],
        },
    }
    files = sorted(set(files) | {"opening.json"})
    data["files"] = files
    (out / "opening.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"),
                                                allow_nan=False), encoding="utf-8")
    return data


def portrait_set(names, out: Path) -> dict:
    import xml.etree.ElementTree as ET
    base = ROOT / "input/ui-original/ui"
    regions = {}
    for definition in (base / "portrait").glob("*.imageset"):
        sheet = ET.parse(definition).getroot()
        filename = sheet.attrib["Imagefile"].split("\\")[-1]
        for image in sheet.findall("Image"):
            if image.attrib["Name"] in names:
                regions[image.attrib["Name"]] = (filename, [int(image.attrib[k]) for k in
                    ("XPos", "YPos", "Width", "Height")])
    sheets = {}
    faces = {}
    for name in names:
        if name not in regions:
            raise ValueError("missing portrait " + name)
        filename, (sx, sy, sw, sh) = regions[name]
        sheets[name] = filename
        # Same head crop as build_battle.FACES for 101A; all 101 expressions share its layout.
        x, y, w = 35, 3, 141
        h = round(w * 1.25)
        if x < 0 or y < 0 or x + w > sw or y + h > sh:
            raise ValueError("portrait crop outside " + name)
        faces[name] = {"sheet": filename, "head": [sx + x, sy + y, w, h],
                       "full": [sx, sy, sw, sh]}
    for filename in set(sheets.values()):
        target = out / filename
        shutil.copyfile(base / "imagesets" / filename, target)
    return faces


def main() -> int:
    data = prepare(OUT)
    print("Q01 opening:", len(data["steps"]), "steps,", len(data["rows"]), "lines,",
          sum(1 for c in data["cues"].values() if c["voiceFile"]), "voice files,", len(data["files"]), "files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
