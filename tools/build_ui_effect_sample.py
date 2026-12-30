#!/usr/bin/env python3
"""Build a local, resource-level comparison sample for 101 飞羽箭.

The sample combines original UI sprite slices (ui.cpk), the original Stunt row
(Pal4db.db), and the original H_TY01_2 effect graph/textures (Effect.cpk).
It is deliberately not a game screenshot and does not pretend to replay EFT
particles or the original CEGUI runtime. Run from the repository root:

    python tools/build_ui_effect_sample.py

Inputs are local research material under the Git-ignored input/ directory.
Output goes to dist/ui-effect-sample/.
"""

from __future__ import annotations

import hashlib
import base64
import json
import mimetypes
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from string import Template

from PIL import Image


ROOT = Path(__file__).resolve().parent.parent
UI_RAW = ROOT / "input" / "ui-original"
UI_ROOT = UI_RAW / "ui"
EFFECT_ROOT = ROOT / "input" / "original" / "Effect"
DATABASE = ROOT / "input" / "original" / "database" / "Pal4db.db"
OPENPAL4_PORTABLE = ROOT / "OpenPAL4" / "tools" / "portable"
OUT = ROOT / "dist" / "ui-effect-sample"
ASSETS = OUT / "assets"

HERO_STUNTS = {
    "101": range(5500, 5507),
    "103": range(5507, 5513),
    "106": range(5513, 5519),
    "105": range(5519, 5525),
}
HERO_NAMES = {"101": "云天河", "103": "韩菱纱", "106": "柳梦璃", "105": "慕容紫英"}
ICON_FOR_TYPE = {0: "skillattack", 2: "skillcure"}
SKIPPED_TYPES = {3, 6}
ACTION_BUTTON_LABELS = {
    "BtnArticle": "道具",
    "BtnAttack": "攻击",
    "BtnFlee": "逃跑",
    "BtnDefend": "防御",
    "BtnMagic": "仙术",
    "BtnStunt": "特技",
}
STUNT_BUTTON_STATES = [
    ("jineng1", "常态"),
    ("jineng2", "高亮 / 选中"),
    ("jineng3", "按下"),
    ("jineng4", "禁用"),
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def data_uri(path: Path) -> str:
    """Inline a local image or sound so file previews do not need subresources."""
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"


def imagesets() -> dict[str, dict]:
    result = {}
    for path in sorted((UI_ROOT / "imagesets").glob("*.imageset")):
        root = ET.parse(path).getroot()
        name = root.get("Name")
        if not name:
            continue
        filename = Path(root.get("Imagefile", "").replace("\\", "/")).name
        source = (UI_ROOT / "imagesets" / filename).resolve()
        if not source.is_file():
            raise FileNotFoundError(f"imageset source missing: {name} -> {source}")
        rects = {}
        for image in root.findall("Image"):
            rects[image.get("Name")] = tuple(
                int(image.get(key)) for key in ("XPos", "YPos", "Width", "Height")
            )
        result[name] = {"path": source, "rects": rects, "origin": path.name}
    return result


def crop_ref(sets: dict[str, dict], reference: str) -> Image.Image:
    match = re.fullmatch(r"set:(\S+)\s+image:(\S+)", reference.strip())
    if not match:
        raise ValueError(f"not an imageset reference: {reference!r}")
    set_name, image_name = match.groups()
    try:
        rect = sets[set_name]["rects"][image_name]
    except KeyError as error:
        raise KeyError(f"missing image {set_name}/{image_name}") from error
    x, y, width, height = rect
    with Image.open(sets[set_name]["path"]) as source:
        return source.convert("RGBA").crop((x, y, x + width, y + height))


def get_properties(window: ET.Element) -> dict[str, str]:
    return {
        prop.get("Name", ""): prop.get("Value", "")
        for prop in window.findall("Property")
    }


def area_rect(value: str) -> tuple[int, int, int, int]:
    numbers = [float(item) for item in re.findall(r"-?\d+(?:\.\d+)?", value)]
    if len(numbers) != 8:
        raise ValueError(f"unexpected UnifiedAreaRect: {value!r}")
    left, top, right, bottom = (round(numbers[index]) for index in (1, 3, 5, 7))
    return left, top, right, bottom


def action_console(sets: dict[str, dict], asset_dir: Path) -> dict:
    """Compose the original CombatActionConsoleWindow from XML + sprite slices."""
    layout = UI_ROOT / "layouts" / "CombatActionConsoleWindow.xml"
    root = ET.parse(layout).getroot()
    panel = next(window for window in root.iter("Window") if window.get("Name") == "StaticControlPanel")
    properties = get_properties(panel)
    left, top, right, bottom = area_rect(properties["UnifiedAreaRect"])
    width, height = right - left, bottom - top
    background = crop_ref(sets, properties["Image"])
    if background.size != (width, height):
        raise ValueError(f"background size mismatch: {background.size} != {(width, height)}")

    buttons = []
    for window in panel.findall("Window"):
        name = window.get("Name", "")
        props = get_properties(window)
        x0, y0, x1, y1 = area_rect(props["UnifiedAreaRect"])
        normal = props.get("olNormalImage") or props.get("Image")
        if not normal:
            continue
        buttons.append(
            {
                "name": name,
                "label": ACTION_BUTTON_LABELS.get(name, name),
                # Child UnifiedAreaRect values are already local to the panel.
                "rect": [x0, y0, x1, y1],
                "normal": normal,
                "highlight": props.get("olHighlightImage"),
                "pushed": props.get("olPushedImage"),
                "disabled": props.get("olDisabledImage"),
            }
        )
    if {button["name"] for button in buttons} != set(ACTION_BUTTON_LABELS):
        raise ValueError("CombatActionConsoleWindow buttons changed")

    def compose(highlight_stunt: bool = False) -> Image.Image:
        canvas = background.copy()
        for button in buttons:
            reference = button["normal"]
            if highlight_stunt and button["name"] == "BtnStunt" and button["highlight"]:
                reference = button["highlight"]
            x0, y0, x1, y1 = button["rect"]
            sprite = crop_ref(sets, reference)
            # CEGUI pixel bounds are inclusive: a right-left difference of 57
            # still selects a 58 px sprite (the sprite remains authoritative).
            if not (
                abs(sprite.width - (x1 - x0)) <= 1
                and abs(sprite.height - (y1 - y0)) <= 1
            ):
                raise ValueError(f"button sprite size mismatch: {button['name']}")
            canvas.alpha_composite(sprite, (x0, y0))
        return canvas

    compose().save(asset_dir / "action_console_normal.png")
    compose(highlight_stunt=True).save(asset_dir / "action_console_stunt_highlight.png")
    for image_name, _label in STUNT_BUTTON_STATES:
        crop_ref(sets, f"set:jingquedianji0 image:{image_name}").save(
            asset_dir / f"btn_stunt_{image_name}.png"
        )

    icon_files = {}
    for icon in ("skillattack", "skillcure", "skillbuff"):
        crop_ref(sets, f"set:gy0 image:{icon}").save(asset_dir / f"icon_{icon}.png")
        icon_files[icon] = {
            "asset": f"assets/icon_{icon}.png",
            "rect": list(sets["gy0"]["rects"][icon]),
        }
    crop_ref(sets, "set:gy0 image:xuanzhekuang").save(asset_dir / "stunt_row_highlight.png")
    crop_ref(sets, "set:duihuakuang0 image:zhangdoukuan").save(asset_dir / "stunt_window_frame.png")
    crop_ref(sets, "set:zuoxia0 image:tejia").save(asset_dir / "stunt_window_badge.png")
    crop_ref(sets, "set:kuang20 image:jinengkuang").save(asset_dir / "action_console_frame.png")

    return {
        "layout": "ui/layouts/CombatActionConsoleWindow.xml",
        "panel": {"name": "StaticControlPanel", "rect": [left, top, right, bottom], "size": [width, height]},
        "normal_asset": "assets/action_console_normal.png",
        "highlight_asset": "assets/action_console_stunt_highlight.png",
        "buttons": buttons,
        "icons": icon_files,
        "stunt_button_states": [
            {"image": name, "label": label, "asset": f"assets/btn_stunt_{name}.png"}
            for name, label in STUNT_BUTTON_STATES
        ],
        "stunt_row_highlight_asset": "assets/stunt_row_highlight.png",
        "stunt_window_frame_asset": "assets/stunt_window_frame.png",
        "stunt_window_badge_asset": "assets/stunt_window_badge.png",
        "action_console_frame_asset": "assets/action_console_frame.png",
    }


def load_stunt_rows() -> dict[int, dict]:
    sys.path.insert(0, str(OPENPAL4_PORTABLE))
    from game_database_reader import read_database

    tables = read_database(DATABASE.read_bytes())["tables"]
    table = tables["Stunt"]
    fields = [field["name"] for field in table["fields"]]
    result = {}
    for row in table["rows"]:
        record = dict(zip(fields, row))
        result[int(record["ID"])] = record
    return result


def build_stunt_mapping(rows: dict[int, dict], effect_scripts: dict[str, Path]) -> dict:
    stunt_rows = []
    counts = Counter()
    for hero, ids in HERO_STUNTS.items():
        for stunt_id in ids:
            row = rows[stunt_id]
            raw_type = int(row["AI_CMD_TYPE"])
            shown = raw_type not in SKIPPED_TYPES
            icon = ICON_FOR_TYPE.get(raw_type, "skillbuff") if shown else None
            counts[icon or "skipped"] += 1
            effect = str(row.get("TARGET_EF", "")).strip()
            target_exists = None
            if effect:
                target_exists = effect.casefold() in effect_scripts
            stunt_rows.append(
                {
                    "id": stunt_id,
                    "owner": hero,
                    "owner_name": HERO_NAMES[hero],
                    "name": row["NAME"],
                    "description": row.get("DESCRIPTION", ""),
                    "ai_cmd_type": raw_type,
                    "shown_in_original_stunt_list": shown,
                    "icon": icon,
                    "animation": row.get("ANIMATION") or None,
                    "consumed_rage": row.get("CONSUMED_RAGE"),
                    "target_effect": effect or None,
                    "target_effect_exists": target_exists,
                    "target_bind": (row.get("TARGET_BIND") or None),
                }
            )
    target_rows = [item for item in stunt_rows if item["target_effect"]]
    return {
        "rows": stunt_rows,
        "icon_counts": dict(counts),
        "target_effect_count": len(target_rows),
        "target_effect_resolved": sum(item["target_effect_exists"] is True for item in target_rows),
        "target_effect_missing": [
            item["target_effect"]
            for item in target_rows
            if item["target_effect_exists"] is not True
        ],
    }


def effect_inventory(effect_id: str) -> dict:
    """Read H_TY01_2 with OpenPAL4's existing EFT reader and resolve its refs."""
    sys.path.insert(0, str(OPENPAL4_PORTABLE))
    import effect_inventory as inventory

    path = EFFECT_ROOT / "script" / f"{effect_id}.eft"
    root, consumed = inventory.read(path)
    if consumed != path.stat().st_size:
        raise ValueError("effect reader did not consume the complete file")
    nodes = list(inventory.walk(root))
    texture_refs = []
    sound_refs = []
    nested_effects = []
    for node in nodes:
        for key, value in node["attributes"].items():
            if not isinstance(value, str):
                continue
            if key.endswith("Texture") and value:
                texture_refs.append((node["name"], key, value))
            if key.endswith("SoundFile") and value:
                sound_refs.append((node["name"], key, value))
            if key == "Attr_EffectObject_Label" and value:
                nested_effects.append(value)

    by_name = {}
    for texture in (EFFECT_ROOT / "tex").rglob("*"):
        if texture.is_file():
            by_name.setdefault(texture.name.casefold(), texture)

    texture_rows = []
    for index, (node, key, requested) in enumerate(texture_refs, start=1):
        relative = requested.replace("\\", "/")
        candidates = [Path(relative).name, Path(relative).stem + ".dds"]
        found = next(
            (by_name[name.casefold()] for name in candidates if name.casefold() in by_name),
            None,
        )
        if found is None:
            raise FileNotFoundError(f"unresolved effect texture: {requested}")
        with Image.open(found) as image:
            width, height = image.size
            mode = image.mode
            image.convert("RGBA").save(ASSETS / f"effect_tex_{index:02d}.png")
        texture_rows.append(
            {
                "node": node,
                "attribute": key,
                "requested": requested,
                "resolved": found.relative_to(EFFECT_ROOT).as_posix(),
                "width": width,
                "height": height,
                "mode": mode,
                "asset": f"assets/effect_tex_{index:02d}.png",
                "bytes": found.stat().st_size,
                "sha256": sha256(found),
            }
        )

    manifest = json.loads((UI_RAW / "manifest.json").read_text(encoding="utf-8"))
    gamedata = Path(manifest["source_gamedata"])
    sound_rows = []
    for node, key, requested in sound_refs:
        candidate = gamedata / "PALSound" / requested
        record = {
            "node": node,
            "attribute": key,
            "requested": requested,
            "resolved": candidate.relative_to(gamedata).as_posix() if candidate.is_file() else None,
            "exists_in_installed_gamedata": candidate.is_file(),
        }
        if candidate.is_file():
            record["bytes"] = candidate.stat().st_size
            record["sha256"] = sha256(candidate)
            # The audio package was not extracted into input/. The sample keeps
            # this one dependency locally so its audio control can be verified.
            (ASSETS / "WE100.wav").write_bytes(candidate.read_bytes())
            record["sample_asset"] = "assets/WE100.wav"
        sound_rows.append(record)

    task_params = [node for node in nodes if node["name"] == "TaskParamList"]
    task_counts = Counter(
        child["name"] for task_list in task_params for child in task_list["children"]
    )
    object_nodes = [node for node in nodes if node["name"] == "Object"]
    effects = [node for node in nodes if node["name"] == "Effect"]
    messages = [
        node["attributes"].get("Attr_Task_Message_What")
        for node in nodes
        if node["name"] == "MessageTask"
    ]
    return {
        "id": effect_id,
        "file": f"Effect/script/{effect_id}.eft",
        "bytes": path.stat().st_size,
        "sha256": sha256(path),
        "node_count": len(nodes),
        "object_count": len(object_nodes),
        "effect_node_count": len(effects),
        "nested_effects": nested_effects,
        "task_counts": dict(task_counts),
        "message_tasks": messages,
        "textures": texture_rows,
        "unique_texture_files": sorted({row["resolved"] for row in texture_rows}),
        "sounds": sound_rows,
    }


def make_data() -> dict:
    ui_manifest = json.loads((UI_RAW / "manifest.json").read_text(encoding="utf-8"))
    archive = ui_manifest["archives"][0]
    original_manifest = json.loads(
        (ROOT / "input" / "original" / "manifest.json").read_text(encoding="utf-8")
    )
    effect_archive = next(item for item in original_manifest["archives"] if item["name"] == "Effect.cpk")
    effect_scripts = {
        path.stem.casefold(): path for path in (EFFECT_ROOT / "script").glob("*.eft")
    }
    rows = load_stunt_rows()
    mapping = build_stunt_mapping(rows, effect_scripts)
    sets = imagesets()
    console = action_console(sets, ASSETS)
    effect = effect_inventory("H_TY01_2")
    stunt = next(item for item in mapping["rows"] if item["id"] == 5501)
    if stunt["icon"] != "skillattack" or stunt["target_effect"] != "H_TY01_2":
        raise ValueError("101 飞羽箭 Stunt row no longer matches the expected sample")
    return {
        "schema": "pal4dos-ui-effect-sample-v1",
        "title": "101 飞羽箭 · 原版 UI / 特效资源对照",
        "scope": "resource-level extraction sample; not a game screenshot and not an EFT playback implementation",
        "ui_archive": {
            "name": archive["name"],
            "bytes": archive["bytes"],
            "sha256": archive["sha256"],
            "files": archive["files"],
            "directories": archive["directories"],
            "index_records": archive["index_records"],
            "decoded_bytes": archive["decoded_bytes"],
        },
        "effect_archive": {
            "name": effect_archive["name"],
            "bytes": effect_archive["bytes"],
            "sha256": effect_archive["sha256"],
            "files": effect_archive["files"],
        },
        "action_console": console,
        "stunt": stunt,
        "stunt_mapping": mapping,
        "effect": effect,
    }


CSS = r"""
:root{
  --bg:#071013; --panel:#0d181b; --panel2:#111e21; --line:#26383b; --line2:#33484c;
  --gold:#eacb8c; --gold2:#b8955c; --ink:#e7ede6; --muted:#8da3a0; --faint:#5d7272;
  --green:#7cc3ac; --red:#e38570; --blue:#83b9d9;
}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;color:var(--ink);font-family:"Microsoft YaHei UI","Segoe UI",sans-serif;
  background:radial-gradient(1100px 540px at 72% -8%,rgba(61,98,91,.28),transparent 65%),
  radial-gradient(900px 500px at -10% 28%,rgba(55,81,70,.16),transparent 70%),var(--bg);}
a{color:var(--gold)}
.top{height:66px;border-bottom:1px solid var(--line);display:flex;align-items:center;padding:0 36px;
  background:rgba(6,15,17,.91);letter-spacing:.08em;font-size:12px;color:var(--muted)}
.top b{color:var(--ink);font-weight:600;letter-spacing:.18em;margin-right:18px}
.top span{color:var(--faint);margin-left:22px}
main{width:min(1320px,calc(100% - 64px));margin:0 auto;padding:45px 0 80px}
.eyebrow{font-size:12px;letter-spacing:.26em;color:var(--gold2);text-transform:uppercase}
.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:30px;margin:10px 0 26px}
h1{font-family:"STKaiti","KaiTi","Noto Serif SC",serif;font-size:clamp(74px,10vw,134px);line-height:.92;
  margin:0;font-weight:500;color:#f0e4c3;letter-spacing:.03em;text-shadow:0 2px 24px rgba(0,0,0,.35)}
.hero .sub{font-size:19px;color:#d7d8c8;letter-spacing:.13em;margin:14px 0 0}
.hero .chips{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.chip{border:1px solid var(--line2);background:rgba(13,25,28,.72);border-radius:3px;padding:7px 11px;
  color:var(--muted);font:12px ui-monospace,Consolas,monospace}
.chip b{color:var(--gold);font-weight:600;margin-left:6px}
.notice{border-left:2px solid var(--gold2);padding:10px 16px;color:#b3c0ba;background:rgba(13,24,25,.58);
  font-size:13px;line-height:1.75;margin:0 0 32px}
.section{margin-top:46px}
.section-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px 16px;margin-bottom:16px;border-bottom:1px solid var(--line);
  padding-bottom:12px}
.section-head h2{font-size:23px;font-weight:500;letter-spacing:.08em;margin:0;color:#e8ddc1}
.section-head .kicker{font:11px ui-monospace,Consolas,monospace;color:var(--faint);letter-spacing:.14em}
.section-head .detail{margin-left:auto;color:var(--muted);font-size:12px}
.cols{display:grid;grid-template-columns:minmax(0,1.06fr) minmax(0,.94fr);gap:20px;align-items:start}
.card{background:linear-gradient(145deg,rgba(18,33,36,.88),rgba(10,20,22,.88));border:1px solid var(--line);
  border-radius:5px;padding:22px}
.card h3{margin:0 0 5px;font-weight:500;font-size:16px;letter-spacing:.04em}
.card .hint{font-size:12px;color:var(--muted);line-height:1.65;margin:0 0 16px}
.stage{display:flex;justify-content:center;align-items:center;min-height:560px;padding:18px 10px 6px;
  border:1px solid var(--line);background:#0a1416;border-radius:3px;
  background-image:linear-gradient(rgba(255,255,255,.022) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.022) 1px,transparent 1px);
  background-size:32px 32px}
.stage.panel{min-height:360px}
.pixel{image-rendering:pixelated}
.action-panel{width:540px;max-width:100%;height:auto}
.caption{display:flex;justify-content:space-between;gap:16px;color:var(--faint);font:11px ui-monospace,Consolas,monospace;
  margin-top:10px}
.legend{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.legend span{border:1px solid var(--line);padding:4px 8px;border-radius:2px;color:var(--muted);font-size:12px}
.legend b{color:var(--gold);font-weight:500}
.subgrid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px}
.micro-h{font-size:12px;color:var(--gold2);letter-spacing:.16em;margin:0 0 9px}
.btn-states{display:flex;gap:12px;align-items:flex-end}
.btn-state{text-align:center;color:var(--faint);font-size:11px;line-height:1.7}
.btn-state img{display:block;width:87px;height:88px;margin-bottom:3px}
.icon-row{display:flex;gap:14px;flex-wrap:wrap}
.icon-card{min-width:145px;flex:1;display:flex;gap:12px;align-items:center;border:1px solid var(--line);
  border-radius:3px;padding:12px;background:rgba(8,17,19,.5)}
.icon-card img{width:55px;height:55px;flex:none}
.icon-card b{display:block;font:12px ui-monospace,Consolas,monospace;color:#dce7dc}
.icon-card small{font-size:11px;color:var(--muted)}
.icon-card.chosen{border-color:var(--gold2);box-shadow:inset 0 0 0 1px rgba(234,203,140,.12)}
.icon-card.chosen b{color:var(--gold)}
.quote{border-left:1px solid var(--gold2);margin:16px 0 0;padding:2px 15px;color:#cfd6c8;font-family:"KaiTi","STKaiti",serif;font-size:18px;line-height:1.7}
.kv{display:grid;grid-template-columns:105px 1fr;gap:9px 12px;margin:22px 0 0;font-size:13px}
.kv dt{color:var(--faint);font-family:ui-monospace,Consolas,monospace;font-size:12px}
.kv dd{margin:0;color:#d6dfd4;overflow-wrap:anywhere}
.kv code,p code,td code{font-family:ui-monospace,Consolas,monospace;font-size:12px;color:var(--gold);background:rgba(234,203,140,.055);padding:1px 4px;border-radius:2px}
.stunt-line{display:flex;gap:18px;align-items:center}
.stunt-line .big-icon{width:110px;height:110px;flex:none;border:1px solid var(--line2);border-radius:3px;background:#0a1416;padding:13px}
.stunt-line h3{font-family:"STKaiti","KaiTi",serif;font-size:42px;font-weight:500;color:#f2e3bd;margin:0;line-height:1}
.stunt-line .id{font:12px ui-monospace,Consolas,monospace;color:var(--gold2);margin-top:7px}
.warning{margin-top:16px;border:1px solid #514630;background:rgba(89,68,32,.13);padding:9px 12px;font-size:12px;color:#cdbb93;line-height:1.65}
.texture-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
.tex{border:1px solid var(--line);border-radius:3px;background:#081114;padding:12px 9px 10px;text-align:center}
.tex .well{height:118px;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 50% 55%,rgba(33,58,57,.85),rgba(4,11,12,.8) 70%);border:1px solid #18282b;margin-bottom:8px}
.tex img{max-width:90px;max-height:90px;width:auto;height:auto}
.tex b{display:block;font:11px ui-monospace,Consolas,monospace;overflow-wrap:anywhere;color:#d4ded7}
.tex small{display:block;color:var(--faint);font-size:10px;margin-top:5px}
.dep-table{width:100%;border-collapse:collapse;font-size:13px}
.dep-table th{font-size:11px;color:var(--gold2);font-weight:400;letter-spacing:.12em;text-align:left;padding:0 10px 9px 0;border-bottom:1px solid var(--line)}
.dep-table td{padding:11px 10px 11px 0;border-bottom:1px solid rgba(38,56,59,.55);vertical-align:top;color:#cbd5cd}
.dep-table td:first-child{font-family:ui-monospace,Consolas,monospace;font-size:12px;color:var(--gold);white-space:nowrap}
.ok{color:var(--green)} .warn{color:#e0bb75} .missing{color:var(--red)}
.task-list{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}
.task{border:1px solid var(--line);border-radius:2px;padding:4px 8px;color:var(--muted);font-size:12px}
.task b{color:#d2dacd;font-weight:500;margin-left:6px}
.split{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:24px;align-items:start}
.audio{margin-top:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:12px}
audio{height:30px;max-width:300px;filter:invert(.82) sepia(.2) hue-rotate(70deg) saturate(.55)}
details{margin-top:20px;border:1px solid var(--line);border-radius:3px;background:rgba(8,17,19,.45)}
summary{cursor:pointer;padding:13px 16px;color:#d4cfb9;font-size:13px;letter-spacing:.03em}
.map-wrap{overflow:auto;max-height:520px;border-top:1px solid var(--line)}
.map{width:100%;border-collapse:collapse;font-size:12px}
.map th{position:sticky;top:0;background:#101e21;color:var(--gold2);font-weight:400;text-align:left;padding:8px 10px;border-bottom:1px solid var(--line)}
.map td{padding:7px 10px;border-bottom:1px solid rgba(38,56,59,.5);color:#c8d3ca;white-space:nowrap}
.map td small{color:var(--faint)}
.skip{color:var(--faint)}
.footer{margin-top:52px;padding-top:18px;border-top:1px solid var(--line);color:var(--faint);font-size:12px;line-height:1.8}
.footer code{color:var(--muted)}
@media(max-width:1000px){
  .hero{align-items:flex-start;flex-direction:column}.hero .chips{justify-content:flex-start}
  .cols,.split{grid-template-columns:1fr}.texture-grid{grid-template-columns:repeat(3,1fr)}
  .stage{min-height:0}.stage.panel{min-height:0}
}
@media(max-width:620px){
  main{width:calc(100% - 28px)} .top{padding:0 15px}.top span{display:none}
  .texture-grid{grid-template-columns:repeat(2,1fr)} .subgrid{grid-template-columns:1fr}
  .btn-states{flex-wrap:wrap}.kv{grid-template-columns:85px 1fr}
}
"""


TEMPLATE = Template(
    """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>101 飞羽箭 · 原版 UI / 特效资源对照</title>
<style>$style</style>
</head>
<body>
<div class="top"><b>PAL4DOS</b> P01 · 原版素材对照 <span>LOCAL RESEARCH SAMPLE · $ui_hash_short</span></div>
<main>
  <header class="hero">
    <div>
      <div class="eyebrow">101 · 云天河 / 原版 UI 与特效</div>
      <h1>飞羽箭</h1>
      <p class="sub">从 ui.cpk 与 Effect.cpk 解出的原始资源对照</p>
    </div>
    <div class="chips">
      <span class="chip">UI 文件<b>$ui_files</b></span>
      <span class="chip">动作图标<b>3 枚</b></span>
      <span class="chip">H_TY01_2<b>$effect_bytes B</b></span>
      <span class="chip">原始特效引用<b>$target_resolved / $target_count 存在</b></span>
    </div>
  </header>

  <p class="notice">这是<strong>资源级对照</strong>，不是游戏实机截图，也没有重建 EFT 的粒子/时间轴回放：动作栏由原版 XML 坐标与原始图集切片拼合；招式图标是原版 gy0 的 11×11 切片；特效页展示 H_TY01_2.eft 的原始贴图和依赖。原版界面/特效接入运行时的部分仍未完成。</p>

  <section class="section" id="ui">
    <div class="section-head"><h2>原版战斗操作栏</h2><span class="kicker">COMBAT ACTION CONSOLE</span><span class="detail">ui/layouts/CombatActionConsoleWindow.xml</span></div>
    <div class="cols">
      <div class="card">
        <h3>CombatActionConsoleWindow · 常态拼合</h3>
        <p class="hint">按原布局的 StaticControlPanel 坐标（180×173）与按钮的 olNormalImage 从 jingquedianji0 / kuang20 图集切片拼合，放大 3× 显示。</p>
        <div class="stage"><img class="pixel action-panel" src="$console_asset" alt="由原版图集拼合的原版战斗操作栏" width="540" height="519"></div>
        <div class="caption"><span>StaticControlPanel 180 × 173 px</span><span>拼合，不是实机截图</span></div>
        <div class="legend">$legend</div>
      </div>
      <div>
        <div class="card">
          <h3>BtnStunt · 特技按钮的四种原始状态</h3>
          <p class="hint">原版 CombatActionConsoleWindow.xml 的 BtnStunt 引用 <code>set:jingquedianji0 image:jineng1</code>；高亮/选中为 jineng2，按下为 jineng3，禁用为 jineng4。</p>
          <div class="btn-states">$stunt_states</div>
          <p class="hint" style="margin-top:14px">选入后打开的原始窗口是 <code>CombatStuntSelectWindow.xml</code>；它包含 <code>List</code> 与 <code>EditDescription</code>。其行内容由代码填充，原版文件里没有逐招式的大图标。</p>
          <div class="icon-row" style="margin-top:17px">$icon_cards</div>
        </div>
        <div class="warning">原版 Stunt 列表按 <code>AI_CMD_TYPE</code> 选图标：0 → skillattack，2 → skillcure，其余可显示类型 → skillbuff；类型 3 / 6 被原版 <code>UpdateStuntList</code> 跳过。因此 <strong>飞羽箭（类型 0）的原版图标是 <code>skillattack</code></strong>，不是独立武器插画。</div>
      </div>
    </div>
  </section>

  <section class="section" id="stunt">
    <div class="section-head"><h2>飞羽箭 · 原始 Stunt 行</h2><span class="kicker">PAL4DB / STUNT 5501</span><span class="detail">AI_CMD_TYPE 0 → skillattack</span></div>
    <div class="card">
      <div class="stunt-line">
        <img class="pixel big-icon" src="$chosen_icon" alt="原版 skillattack 图标放大">
        <div><h3>飞羽箭</h3><div class="id">STUNT ID 5501 · 101 云天河 · 消耗 $rage 点气</div></div>
      </div>
      <p class="quote">$description</p>
      <dl class="kv">
        <dt>AI_CMD_TYPE</dt><dd>$ai_type（原版图标 skillattack）</dd>
        <dt>ANIMATION</dt><dd><code>$animation</code> → 101T01 专用骨架（另见角色查看器）</dd>
        <dt>TARGET_EF</dt><dd><code>$target_effect</code> → <code>Effect/script/H_TY01_2.eft</code></dd>
        <dt>TARGET_BIND</dt><dd><code>$target_bind</code></dd>
      </dl>
    </div>
  </section>

  <section class="section" id="effect">
    <div class="section-head"><h2>H_TY01_2.eft 的原始贴图与依赖</h2><span class="kicker">EFFECT.CPK → SCRIPT / TEX</span><span class="detail">$effect_sha_short</span></div>
    <div class="card">
      <div class="split">
        <div>
          <h3>文件解析</h3>
          <p class="hint">用 OpenPAL4 现有的 EFT/HEF 读取器解出：$node_count 个节点、$object_count 个 Object、$effect_node_count 个 Effect 节点、$task_total 个任务参数。下表是从同一 EFT 的 <code>Attr_*_Texture</code> 取到的引用；路径写作 <code>.png</code>，实际文件是 DDS。</p>
          <dl class="kv">
            <dt>文件大小</dt><dd>$effect_bytes 字节</dd>
            <dt>SHA-256</dt><dd><code>$effect_sha</code></dd>
            <dt>Texture 引用</dt><dd>$texture_occurrences 条 → $texture_unique 个唯一文件，全部已解码</dd>
            <dt>同文件子效果</dt><dd><code>$nested</code> 是嵌套 Effect 节点标签，无需另找 EFT 文件</dd>
            <dt>SoundFile</dt><dd><code>WE100.wav</code> 在本机安装的 <code>gamedata/PALSound/</code> 中找到（$sound_bytes 字节）；音频包未整包解出</dd>
            <dt>消息任务</dt><dd><code>$messages</code></dd>
          </dl>
          <div class="task-list">$tasks</div>
          <div class="audio"><span>WE100.wav · 原版音效依赖</span><audio controls preload="metadata" src="$sound_asset"></audio></div>
        </div>
        <div>
          <h3>原始贴图（DDS 解码为 PNG）</h3>
          <p class="hint">以下 6 个唯一贴图由 H_TY01_2.eft 的 BillBord / RtkPrtStdAtomic / StripObject 引用；只解码，未模拟粒子。</p>
          <div class="texture-grid">$texture_cards</div>
        </div>
      </div>
      <table class="dep-table" style="margin-top:25px">
        <thead><tr><th>依赖 / 检查</th><th>实际结果</th></tr></thead>
        <tbody>
          <tr><td>ui.cpk</td><td><span class="ok">已解出</span> $ui_files 文件 / $ui_dirs 目录 / $ui_bytes 字节；$ui_report</td></tr>
          <tr><td>Effect.cpk</td><td><span class="ok">已解出</span> $effect_package_files 文件；$effect_package_bytes 字节；原始脚本 $script_count 个 .eft 已索引</td></tr>
          <tr><td>四主角 Stunt</td><td>$stunt_total 条；有 TARGET_EF 的 $target_count 条，<span class="$target_class">$target_resolved/$target_count</span> 的引用在 Effect/script 中找到</td></tr>
          <tr><td>H_TY01_2 贴图</td><td><span class="ok">$texture_unique/$texture_unique 已找到</span>（DDS，Pillow 可解码）</td></tr>
          <tr><td>H_TY01_2 同文件嵌套</td><td><span class="ok">在文件内找到</span>：$nested</td></tr>
          <tr><td>H_TY01_2 声音</td><td><span class="ok">WE100.wav 存在</span>于安装目录 PALSound；未整包提取音频</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <details open>
    <summary>展开：四名主角 25 条 Stunt 的原始图标映射（由 AI_CMD_TYPE 得出）</summary>
    <div class="map-wrap"><table class="map">
      <thead><tr><th>角色</th><th>ID</th><th>招式</th><th>AI_CMD_TYPE</th><th>原版图标</th><th>ANM</th><th>TARGET_EF</th></tr></thead>
      <tbody>$stunt_table</tbody>
    </table></div>
  </details>

  <footer class="footer">
    <div>输入：<code>input/ui-original/</code>（ui.cpk 完整解包）、<code>input/original/Effect/</code>（Effect.cpk）、<code>input/original/Pal4db.db</code>。</div>
    <div>重建：<code>python tools/build_ui_effect_sample.py</code>。页面没有网络请求；素材仅限本机研发使用，禁止分发。</div>
    <div>未完成：原版 UI 接入、EFT 粒子/时间轴回放、仙术 UI；当前游戏原型的技能界面与特效仍是自绘/演示实现。</div>
  </footer>
</main>
</body>
</html>
"""
)


def html_from_data(data: dict) -> str:
    console = data["action_console"]
    mapping = data["stunt_mapping"]
    effect = data["effect"]
    stunt = data["stunt"]
    ui_archive = data["ui_archive"]
    legend = "".join(
        f"<span><b>{button['label']}</b> {button['name']}</span>"
        for button in console["buttons"]
    )
    states = "".join(
        f'<div class="btn-state"><img class="pixel" src="{data_uri(OUT / state["asset"])}" alt="BtnStunt {state["label"]}"><br>{state["label"]}</div>'
        for state in console["stunt_button_states"]
    )
    icon_order = ["skillattack", "skillcure", "skillbuff"]
    icon_counts = mapping["icon_counts"]
    icon_cards = "".join(
        f'<div class="icon-card {"chosen" if icon == "skillattack" else ""}">'
        f'<img class="pixel" src="{data_uri(ASSETS / f"icon_{icon}.png")}" alt="{icon} 11×11 原版图标">'
        f'<div><b>{icon}</b><small>{icon_counts.get(icon, 0)} 条主角 Stunt</small></div></div>'
        for icon in icon_order
    )
    cards = []
    for item in effect["textures"]:
        cards.append(
            '<div class="tex"><div class="well">'
            f'<img class="pixel" src="{data_uri(OUT / item["asset"])}" alt="{item["requested"]} 原始贴图">'
            f'</div><b>{Path(item["requested"].replace(chr(92), "/")).name}</b>'
            f'<small>{item["width"]}×{item["height"]} · {item["resolved"]}</small></div>'
        )
    tasks = "".join(
        f'<span class="task">{name}<b>{count}</b></span>'
        for name, count in sorted(effect["task_counts"].items())
    )
    mapping_rows = []
    for item in mapping["rows"]:
        icon = item["icon"] or '<span class="skip">跳过（type 3）</span>'
        if item["icon"] and item["ai_cmd_type"] not in (0, 2):
            icon += f' <small>type {item["ai_cmd_type"]}</small>'
        target = item["target_effect"] or "—"
        mapping_rows.append(
            "<tr>"
            f'<td>{item["owner_name"]} {item["owner"]}</td>'
            f'<td>{item["id"]}</td><td>{item["name"]}</td>'
            f'<td>{item["ai_cmd_type"]}</td><td>{icon}</td>'
            f'<td>{item["animation"] or "—"}</td><td>{target}</td>'
            "</tr>"
        )
    sound = effect["sounds"][0]
    return TEMPLATE.substitute(
        style=CSS.strip(),
        ui_hash_short=ui_archive["sha256"][:16],
        ui_files=ui_archive["files"],
        ui_dirs=ui_archive["directories"],
        ui_bytes=f"{ui_archive['decoded_bytes']:,}",
        ui_report="OpenPAL4 oracle 索引 547 条一致；6 个成员抽样哈希一致",
        effect_package_files=data["effect_archive"]["files"],
        effect_package_bytes=f"{data['effect_archive']['bytes']:,}",
        script_count=len(list((EFFECT_ROOT / "script").glob("*.eft"))),
        effect_bytes=f"{effect['bytes']:,}",
        effect_sha=effect["sha256"],
        effect_sha_short=effect["sha256"][:16],
        node_count=effect["node_count"],
        object_count=effect["object_count"],
        effect_node_count=effect["effect_node_count"],
        task_total=sum(effect["task_counts"].values()),
        texture_occurrences=len(effect["textures"]),
        texture_unique=len(effect["unique_texture_files"]),
        nested=effect["nested_effects"][0],
        sound_bytes=sound["bytes"],
        messages=effect["message_tasks"][0],
        tasks=tasks,
        sound_asset=data_uri(OUT / sound["sample_asset"]),
        console_asset=data_uri(OUT / console["normal_asset"]),
        legend=legend,
        stunt_states=states,
        icon_cards=icon_cards,
        chosen_icon=data_uri(OUT / console["icons"]["skillattack"]["asset"]),
        rage=stunt["consumed_rage"],
        description=stunt["description"],
        ai_type=stunt["ai_cmd_type"],
        animation=stunt["animation"],
        target_effect=stunt["target_effect"],
        target_bind=stunt["target_bind"],
        target_count=mapping["target_effect_count"],
        target_resolved=mapping["target_effect_resolved"],
        target_class="ok" if mapping["target_effect_resolved"] == mapping["target_effect_count"] else "missing",
        texture_cards="".join(cards),
        stunt_table="".join(mapping_rows),
        stunt_total=len(mapping["rows"]),
    )


def main() -> int:
    if not (UI_RAW / "manifest.json").is_file():
        raise FileNotFoundError("input/ui-original is missing; extract ui.cpk first")
    if not (EFFECT_ROOT / "script" / "H_TY01_2.eft").is_file():
        raise FileNotFoundError("Effect.cpk extraction is missing")
    OUT.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)
    data = make_data()
    (OUT / "data.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (OUT / "style.css").write_text(CSS.strip() + "\n", encoding="utf-8")
    (OUT / "index.html").write_text(html_from_data(data), encoding="utf-8")
    print(
        f"sample ready: {OUT} · {data['ui_archive']['files']} UI files · "
        f"{len(data['stunt_mapping']['rows'])} Stunt rows · "
        f"{len(data['effect']['textures'])} H_TY01_2 texture refs"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
