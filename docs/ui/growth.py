"""Render an offline numeric workbench with the existing character sheet and game modules."""
import base64
import json
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[1]
local = root / "docs/.local"
src = root / "src/battle"
sys.path.insert(0, str(root / "tools"))
from build_progression import build


def read(path):
    return path.read_text(encoding="utf-8-sig")


def encode(mime, data):
    return "data:" + mime + ";base64," + base64.b64encode(data).decode()


def dump(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def main():
    data = build()
    local.mkdir(exist_ok=True)
    (local / "progression.json").write_text(dump(data), encoding="utf8")
    assets = {p.stem: encode("image/" + ("svg+xml" if p.suffix == ".svg" else "png"), p.read_bytes())
              for p in (root / "assets/battle").iterdir() if p.suffix in (".svg", ".png") and p.stem != "river"}
    assets["field"] = encode("image/jpeg", (local / "ui/safe.jpg").read_bytes())
    modules = {}
    for name in ["learning", "party", "growth", "progression"]:
        script = read(src / (name + ".mjs"))
        for dep in modules:
            script = script.replace("'./" + dep + ".mjs'", "'" + dep + "'")
        script = script.replace("'../../docs/HERO-SKILLS.json'", "'catalog'")
        modules[name] = encode("text/javascript", script.encode())
    modules["catalog"] = encode("application/json", (root / "docs/HERO-SKILLS.json").read_bytes())
    html = read(here / "growth.html").replace("/*STYLE*/", read(src / "battle.css") + "\n" + read(src / "windows.css"))
    html = html.replace("/*IMPORTS*/", dump({"imports": modules}))
    html = html.replace("/*DATA*/", "const db=" + dump(data) + ",assets=" + dump(assets) + ";\n" +
                        read(local / "ui/base.js") + ";\n" + read(local / "ui/templates.js"))
    dest = local / "GROWTH.html"
    dest.write_text(html, encoding="utf8")
    print(dest, dest.stat().st_size)


if __name__ == "__main__":
    main()
