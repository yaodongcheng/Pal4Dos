#!/usr/bin/env python3
"""Export the configured PAL4 story graph, dialogue cues and original chapter assets."""
import hashlib
from story_props import export_props
import story_routes as routes
from pal4_story import Program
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
    return speaker, text.strip()


def read_scene_meta(scene: str, group="Q01") -> dict:
    folder = SCENES.parent / group / scene
    def optional(file):
        path = folder / file
        return Reader(path.read_bytes() if path.is_file() else bytes(4))
    r = optional("npcInfo.npc")
    npcs = []
    for _ in range(r.u32()):
        name, resource, default_action = r.text(), r.text(), r.text()
        pos, rotation = r.point(), r.point()
        flags = [r.u32() for _ in range(3)]
        r.xml_root(); r.xml_root()
        npcs.append({"name": name, "model": resource, "action": default_action,
                     "position": pos, "yaw": rotation[1], "flags": flags,
                     "visible": bool(flags[0])})
    if r.p != len(r.data):
        raise ValueError(f"trailing npcInfo in {folder}")
    g = optional("GameObjs.gob")
    types = [g.u32() for _ in range(g.u32())]
    objects = []
    for typ in types:
        rec = {"type": typ, "name": g.text(), "directory": g.text(),
               "model": g.text(), "variant": g.text(), "position": g.point(),
               "rotation": g.point(), "script": g.text()}
        rec["flags"] = [g.u32() for _ in range(4)]
        g.xml_root()
        objects.append(rec)
    if g.p != len(g.data):
        raise ValueError(f"trailing GameObjs in {folder}")
    monsters = {}
    path = SCENES.parent / group / scene / "mstInfo.mst"
    if path.exists():
        m = Reader(path.read_bytes())
        for _ in range(m.u32()):
            name, model = m.text(), m.text()
            pos, rot = m.point(), m.point()
            flags = [m.u32() for _ in range(5)]
            m.take(4 * flags[-1])
            m.xml_root()
            m.xml_root()
            monsters[name] = dict(name=name, model=model, position=pos, yaw=rot[1], visible=False, action='Z01')
        if m.p != len(m.data):
            raise ValueError(f"trailing mstInfo in {folder}")
    return {"npcs": npcs, "objects": objects, "monsters":monsters}


def load_cameras(paths=("Q01/N01", "Q01/Q01")) -> dict:
    result = {}
    for path in paths:
        group, scene = path.split("/")
        key = routes.key(path)
        result[key] = {}
        for file in sorted((SCENES.parent / group / scene).glob("*.cam")):
            shots = chapter.cameras(scene, file.stem, group)
            result[key][file.stem] = shots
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
    return Program().run('script', 'NewGame').steps


def annotate(event, cameras, scenes, opening=False):
    state = initial_state()
    npcs = {k: v['npcs'] for k, v in scenes.items()}
    rows, cues = [], {}
    scene = event.get("scene")
    reel = None
    for i, step in enumerate(event['steps']):
        args, name = step['args'], step['name']
        if name == 'giArenaLoad':
            scene = routes.key('/'.join(args[:2]))
            step["scene"] = scene
            reel = None
        if scene and scene not in scenes:
            raise ValueError('unregistered scene ' + scene)
        if name == 'giCameraPrepare':
            reel = args[0]
        if name == 'giCameraRunSingle':
            if args[0] not in cameras[scene].get(reel, {}):
                raise ValueError(f'missing shot {scene}/{reel}/{args[0]}')
        if name == 'giTalk':
            raw, voice = args
            who, text = clean_line(raw)
            uid = f"{step['source']}@{step['offset']}#{i}"
            cue_id = voice if voice and voice not in cues else uid
            rows.append([cue_id, who, text])
            file = voice + '.mp3' if voice and (DEFAULT_GAMEDATA / 'PALSound' / (voice + '.mp3')).is_file() else None
            cues[cue_id] = dict(uid=uid, sequence=len(rows), text=text, who=who, raw=raw,
                                source=step['source'], offset=step['offset'], step=i,
                                voiceFile=file, voiceId=voice, scene=scene)
            if opening:
                cues[cue_id].update(snapshot(state, npcs))
        if opening:
            apply_state(state, step, cameras, npcs)
    event.update(rows=rows, cues=cues)
    if opening:
        event['final'] = dict(snapshot(state, npcs), finished=True, unlocked=state['unlocked'],
                              tutorial=next((s['args'][0] for s in event['steps'] if s['name']=='giShowTutorial'), None))


def prepare(out: Path, config_path=routes.CONFIG) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    config = routes.configuration(config_path)
    root, edges = routes.graph(config)
    paths = config['scenes']
    cameras = load_cameras(paths)
    scenes = {routes.key(path): dict(read_scene_meta(zone, group), path=path, label=label, environment=config.get("environment", {}).get(path))
              for path, label in paths.items() for group, zone in [path.split('/')]}
    clips = {k: set(v) for k, v in MODEL_CLIPS.items()}
    sounds, portraits, voices, tracks, effects = set(), set(), set(), set(), set()
    services = routes.supported()
    for event in [root, *edges]:
        annotate(event, cameras, scenes, event is root)
        voices.update(c['voiceFile'] for c in event['cues'].values() if c['voiceFile'])
        zone = event.get('scene')
        for step in event['steps']:
            name, args = step['name'], step['args']
            if name not in services:
                raise ValueError(f"{step['source']} vm={step['offset']} unbound service {name}")
            if name == 'giArenaLoad':
                zone = step['scene']
            if name == 'giSetPortrait' and args[0]:
                portraits.add(args[0])
            if name == 'gi2DSoundPlay':
                sounds.add(args[0])
            if name == 'giScriptMusicPlay':
                tracks.add(args[0].lower())
            if name == 'giMonsterSetHide':
                monster = scenes[zone]['monsters'][args[0]]
                if monster not in scenes[zone]['npcs']:
                    scenes[zone]['npcs'].append(monster)
                clips.setdefault(monster['model'], set())
            if name == 'giEffectPlayWithPlayer':
                effects.add(args[0])
            if name in ('giPlayerSetVisible','giPlayerSetLeader','giPlayerSetPos','giPlayerRunTo','giPlayerWalkTo'):
                clips.setdefault(config['players'][str(args[0])], {'C01','C02'})
            if name == 'giPlayerDoAction':
                model = config['players'][str(args[0])]
                clips.setdefault(model, {'C01','C02'}).add(args[1])
            if name in ('giNpcDoAction', 'giSetNpcVisible', 'giNpcRunTo', 'giNpcWalkTo'):
                npc = next(n for n in scenes[zone]['npcs'] if n['name']==args[0])
                if name == 'giSetNpcVisible' and not args[1]:
                    continue
                bag = clips.setdefault(npc['model'], set())
                if name == 'giNpcDoAction':
                    bag.add(args[1])
                if name.endswith(('RunTo','WalkTo')):
                    bag.add('C02')
        if zone is None:
            raise ValueError('no scene for event')
    for scene in scenes.values():
        for npc in scene['npcs']:
            model = npc['model']
            if npc['visible'] or model in clips:
                for idle in (npc['action'], 'C01', 'Z01', 'J01'):
                    if idle and (ACTOR_ROOT / model / (idle + '.anm')).is_file():
                        clips.setdefault(model, set()).add(idle)
                        break
                if not clips.get(model):
                    raise ValueError(f"no actor idle {scene['path']} {model}")
    files, worlds = [], {}
    for path in paths:
        code = path.replace('/', '_')
        files.extend(chapter.build_map(code, out, source=str(routes.bsp(path)),
                                       aliases=config.get("textureAliases", {}).get(path)))
        worlds[routes.key(path)] = code + ".json"

    # Actor GLBs and their AMF marks are the same exporter as the M19 sample.
    actor_events = {}
    for model, names in clips.items():
        names = sorted(names)
        folder = ACTOR_ROOT / model
        actor_events[model] = {c: events(folder, c) for c in names}
        from pal4_glb import export_actor_glb
        export_actor_glb(model, folder, out / f"{model}.glb", animation_names=names)
        files.append(f"{model}.glb")
    weapon_draws = weapon("WTA", out, "WTA1")
    files.extend(["WTA.png"])
    props, issues = export_props(scenes, out, files)
    manifest = {"events": actor_events, "portraits": {}, "weapons": {"WTA": weapon_draws, **props}}
    (out / "opening-data.json").write_text(
        json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    files.append("opening-data.json")

    # Dialogue expressions 101A..H come from the original numbered portrait sheet.
    title = chapter.title(out)
    for name in ("biaoti0.png", "biaoti20.png", "biaoti30.png", "title-yj01.png", "title-yun.png"):
        files.append(name)
    faces = portrait_set(sorted(portraits), out)
    files.extend(sorted({face["sheet"] for face in faces.values()}))

    # Only the opening tracks/sounds and real voice files enter this chapter pack.
    music_sources = {name: name + ".smp" for name in sorted(tracks)}
    for name, source_name in music_sources.items():
        source = DEFAULT_GAMEDATA / "Music" / source_name
        target = out / (name + ".mp3")
        if not target.exists() or target.stat().st_mtime < source.stat().st_mtime:
            with CpkArchive(source) as archive:
                member, = archive.files
                target.write_bytes(archive.read(member))
        files.append(target.name)
    for sound in sorted(sounds):
        source = DEFAULT_GAMEDATA / "PALSound" / (sound + ".wav")
        shutil.copyfile(source, out / (sound.lower() + ".wav"))
        files.append(sound.lower() + ".wav")
    for voice in sorted(voices):
        source = DEFAULT_GAMEDATA / "PALSound" / voice
        shutil.copyfile(source, out / voice)
        files.append(voice)

    atlas = ROOT / "dist/atlas"
    catalog = json.loads((atlas / "catalog.js").read_text(encoding="utf8").strip().removeprefix("window.ATLAS=")[:-1])
    layers, bank = {}, {}
    def include(name):
        if name not in bank:
            raw = (atlas / name).read_text(encoding="utf8").strip()
            bank[name] = json.loads(raw.removeprefix("window.atlasData(document.currentScript,")[:-2])
    for name in sorted(effects):
        e = next(x for x in catalog['effects'] if x['name']==name and x['kind']=='EFT')
        layers[name] = e
        for asset in [e['asset'], *e['textures'], *e['models']]:
            include(asset)
        for model in e['models']:
            for draw in bank[model]:
                if draw[4]:
                    include(draw[4])
    data = dict(root, layers=layers, bank=bank, schema='pal4dos-story-v2', id='Q01.opening', routes=edges,
                issues=issues, itemNames=config.get("items", {}), unit=U, cameras=cameras, worlds=worlds, scenes=scenes, players=config['players'],
                models=sorted(clips), faces=faces, title=title, queries=config['queries'])
    data["version"] = hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()[:16]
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
        x, y, w = (39, 1, 124) if name.startswith("103") else (35, 3, 141)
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
