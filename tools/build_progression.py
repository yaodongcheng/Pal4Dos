"""Build PAL4 numeric projections from local inputs. No game DB dependency at runtime."""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / "docs/.local"
ROLES = {
    1001: ("101", "云天河", "TIANHE"), 1002: ("103", "韩菱纱", "LINSHA"),
    1003: ("106", "柳梦璃", "MENGLI"), 1004: ("105", "慕容紫英", "ZIYING"),
}
COLUMNS = dict(hp="CA_MAX_HP", mp="CA_MAX_MP", wu="CA_PHYSICAL", defense="CA_TOUGHNESS",
               speed="CA_SPEED", luck="CA_LUCKY", ling="CA_WILL", water="EFE_WATER",
               fire="EFE_FIRE", thunder="EFE_THUNDER", wind="EFE_AIR", earth="EFE_EARTH")
SLOTS = ("武器", "武器", "武器", "头部", "身体", "足部", "饰品")


def project(tables, skills):
    def rows(key):
        table = tables[key]
        names = [field["name"] for field in table["fields"]]
        return [dict(zip(names, row, strict=True)) for row in table["rows"]]

    def stats(row):
        return {key: row[col] for key, col in COLUMNS.items() if row[col]}

    heroes = {}
    upgrade = rows("UpgradeData")
    for role, (model, name, _) in ROLES.items():
        levels = sorted((row for row in upgrade if row["ROLE_ID"] == role), key=lambda r: r["CA_LEVEL"])
        if [r["CA_LEVEL"] for r in levels] != list(range(1, 100)):
            raise ValueError(f"{name} 等级行缺失或重复")
        thresholds = [0] + [r["CA_EXPERIENCE"] for r in levels]
        # Rows 98 and 99 share the cap. There is no next-level test at 99.
        if thresholds[99] < thresholds[98] or any(a >= b for a, b in zip(thresholds, thresholds[1:99])):
            raise ValueError(f"{name} 经验阈值异常")
        heroes[model] = dict(role=role, name=name, levels=[None] + [
            dict(xp=r["CA_EXPERIENCE"], base=stats(r)) for r in levels])
    gear = {}
    for r in rows("Equip"):
        limits = {model: r[f"ePT_{key}_LV_LMT"] for model, _, key in ROLES.values()}
        if r["ID"] in gear or not 0 <= r["TYPE"] < len(SLOTS):
            raise ValueError(f"异常装备 {r['ID']}")
        gear[r["ID"]] = dict(name=r["EA_NAME"], slot=SLOTS[r["TYPE"]], limits=limits, stats=stats(r), crit=r.get("CA_ADDITIONAL_CRITICAL", 0))
    arts = {s["id"]: dict(name=s["name"], owner=s["eligibleHeroes"][0], passive=s["passive"],
                          level=s["source"]["level"], prop=s["source"]["requiredProp"],
                          status=s["source"]["dependsOn"]) for s in skills if s["kind"] == "Stunt"}
    required = {a["prop"] for a in arts.values() if a["prop"]}
    props = {r["ID"]: r["PA_NAME"] for r in rows("Property") if r["ID"] in required}
    if props.keys() != required or len(arts) != 25:
        raise ValueError("特技或物品目录不完整")
    foes = {m["MONSTER_ID"]: dict(base=stats(m), level=m["CA_LEVEL"], xp=m["CA_EXPERIENCE"],
                  item=m["CA_LOSABLE_PROPERTY"], count=m["CA_THE_LOSABLE_NUMBER"])
            for m in rows("Monster")} if "Monster" in tables else {}
    return dict(heroes=heroes, gear=gear, arts=arts, props=props, foes=foes)


def build():
    sys.path.insert(0, str(ROOT / "OpenPAL4/tools/portable"))
    from game_database_reader import read_database
    db = ROOT / "input/original/database/Pal4db.db"
    skills = json.loads((ROOT / "docs/HERO-SKILLS.json").read_text(encoding="utf8"))["skills"]
    return project(read_database(db.read_bytes())["tables"], skills)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=LOCAL / "progression.json")
    out = parser.parse_args().out
    data = build()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(out, len(data["heroes"]), len(data["gear"]), len(data["arts"]))
