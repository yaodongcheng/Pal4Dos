#!/usr/bin/env python3
"""Assemble the Q01 opening page and its single-file offline build.

The chapter is intentionally a separate package from the M19 sample.  The
original sample's HTML/regression entry stays unchanged except for a title
link to this page.  Generated assets stay in dist/ and never enter git.
"""
from __future__ import annotations

from pathlib import Path
import base64
import json
import posixpath
import re
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import q01_opening

OUT = ROOT / "dist" / "opening"
BATTLE = ROOT / "dist" / "battle"
DEST = ROOT / "dist" / "QingLuanFeng.html"
SHARED_FILES = ["actors.mjs", "battle.css", "opening.css", "walnut.png", "clasp.png", "satchel.png", "silk.png"]
ENGINE = ["audio.js", "core.js", "animation.js", "mesh-query.js", "elements.js"]


def copy_runtime():
    data = q01_opening.prepare(OUT)
    # The M19 build owns these locked engine copies. Building the opening after
    # `npm run build` keeps exactly one source of the locked engine JS files.
    for name in ['fx','fx-kind','shots','pal4-frame','stunts','sound','direction','assets']:
        shutil.copyfile(BATTLE / (name+'.mjs'), OUT / (name+'.mjs'))
        data["files"].append(name+'.mjs')
    for name in ENGINE:
        shutil.copyfile(BATTLE / name, OUT / name)
    for name in SHARED_FILES:
        source = (ROOT / "src/battle" / name) if name in ("actors.mjs", "battle.css") else (
            ROOT / "src/opening" / name if name == "opening.css" else ROOT / "assets/battle" / name)
        shutil.copyfile(source, OUT / name)
    for name in ("affinities.mjs","enemy-data.mjs"):
        shutil.copyfile(ROOT / "src/battle" / name, OUT / name)
        data["files"].append(name)
    from dialogue_ui import dialogue_sheet
    (OUT/'battle.css').write_text(dialogue_sheet()+(ROOT/'src/battle/battle.css').read_text(encoding='utf8'),encoding='utf8')
    shutil.copyfile(ROOT / "src/opening/index.html", OUT / "index.html")
    shutil.copyfile(ROOT / "src/opening/main.mjs", OUT / "main.mjs")
    shutil.copyfile(ROOT / "src/opening/story.mjs", OUT / "story.mjs")
    shutil.copytree(BATTLE / "three", OUT / "three", dirs_exist_ok=True)
    runtime = sorted(set(ENGINE + SHARED_FILES + ["index.html", "main.mjs", "story.mjs"]
                        ) | {"three/" + p.relative_to(BATTLE / "three").as_posix()
                             for p in (BATTLE / "three").rglob("*") if p.is_file()})
    data["files"] = sorted(set(data["files"]) | set(runtime))
    (OUT / "opening.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return data


def pack(folder: Path, dest: Path):
    html = (folder / "index.html").read_text(encoding="utf-8")
    imports = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
    names = json.loads(imports.group(1))["imports"]
    manifest = json.loads((folder / "opening.json").read_text(encoding="utf-8"))
    required = set(manifest["files"])
    required.update(v.removeprefix("./") for v in names.values())
    # Resolve every relative JS import to the same flat archive namespace.
    sources = {}
    for key in list(required):
        f = folder / key
        if not f.is_file():
            raise FileNotFoundError(key)
        b = f.read_bytes()
        if f.suffix in (".mjs", ".js"):
            def adjust(match):
                target = posixpath.normpath(posixpath.join(posixpath.dirname(key), match.group(2)))
                if target not in required:
                    # A transitive engine dependency can be added now.
                    required.add(target)
                    sources.setdefault(target, None)
                return match.group(1) + "opening/" + target + match.group(3)
            text = re.sub(r"(\bfrom\s*['\"])(\.{1,2}/[^'\"]+)(['\"])", adjust, b.decode("utf-8"))
            b = text.encode("utf-8")
        sources[key] = b
    # Include freshly discovered transitive relative imports (if any).
    while True:
        pending = [k for k, v in sources.items() if v is None]
        if not pending:
            break
        for key in pending:
            f = folder / key
            if not f.is_file():
                raise FileNotFoundError(key)
            b = f.read_bytes()
            if f.suffix in (".mjs", ".js"):
                def adjust2(match):
                    target = posixpath.normpath(posixpath.join(posixpath.dirname(key), match.group(2)))
                    if target not in required:
                        required.add(target); sources.setdefault(target, None)
                    return match.group(1) + "opening/" + target + match.group(3)
                b = re.sub(r"(\bfrom\s*['\"])(\.{1,2}/[^'\"]+)(['\"])", adjust2, b.decode("utf-8")).encode("utf-8")
            sources[key] = b
    blobs = {k: base64.b64encode(v).decode("ascii") for k, v in sorted(sources.items())}
    html = html.replace(imports.group(0), "")
    html = html.replace('<link rel="stylesheet" href="battle.css"><link rel="stylesheet" href="opening.css">',
                        "<style>" + (folder / "battle.css").read_text(encoding="utf-8") + "\n" +
                        (folder / "opening.css").read_text(encoding="utf-8") + "</style>")
    startup = """<script>
const archive=ARCHIVE_DATA
const localBattle=window.localBattle={},imports={}
for(const name of Object.keys(archive)){
 const ext=name.split('.').pop()
 const type={mp3:'audio/mpeg',wav:'audio/wav',mjs:'text/javascript',js:'text/javascript',glb:'model/gltf-binary',png:'image/png',svg:'image/svg+xml',json:'application/json'}[ext]||'application/octet-stream'
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(archive[name]):Uint8Array.from(atob(archive[name]),c=>c.charCodeAt(0))
 const url=URL.createObjectURL(new Blob([bytes],{type}))
 localBattle[name]=url
 if(type==='text/javascript'||type==='application/json')imports['opening/'+name]=url
 delete archive[name]
}
for(const [key,file] of Object.entries(IMPORT_NAMES))imports[key]=localBattle[file.slice(2)]
const im=document.createElement('script');im.type='importmap'
im.textContent=JSON.stringify({imports});document.head.append(im)
</script>
<script type="module">import 'opening/main.mjs'</script>"""
    startup = startup.replace("IMPORT_NAMES", json.dumps(names)).replace("ARCHIVE_DATA", json.dumps(blobs, separators=(",", ":")))
    html = html.replace('<script type="module" src="main.mjs"></script>', startup)
    temp = dest.with_suffix(".html.tmp")
    temp.write_text(html, encoding="utf-8")
    temp.replace(dest)
    print("Q01 standalone", dest, dest.stat().st_size, "bytes;", len(blobs), "archived files")


def main():
    data = copy_runtime()
    if '--loose' not in sys.argv:
        pack(OUT, DEST)
    print("Q01 opening", OUT, "ready;", len(data["steps"]), "steps /", len(data["rows"]), "intro lines;", len(data["routes"]), "routes;", len(data["scenes"]), "scenes;", "issues", data["issues"])


if __name__ == "__main__":
    main()
