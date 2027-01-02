# Share the arena's verified rigs with offline field encounters, outside the entry HTML.
from pathlib import Path
import json
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def field_assets(folder):
    arena = ROOT / 'dist/enemy-arena'
    models = ROOT / 'dist/EnemyArena.models'
    report = arena / 'enemy-report.json'
    if not report.exists() or not models.is_dir() or len(json.loads(report.read_bytes())['monsters']) != 126:
        subprocess.run(['node', 'tools/battle_spells.mjs', '--all-enemies'], cwd=ROOT, check=True)
        import build_enemy_arena as arena_build
        arena_build.actors()
        arena.mkdir(exist_ok=True, parents=True)
        for name in ('enemy-report.json', 'skill-pack.json', 'skill-plans.json'):
            shutil.copyfile(ROOT / 'dist/enemy-preview' / name, arena / name)
    meta = json.loads(report.read_bytes())
    if meta['missing']:
        raise ValueError('Missing enemy tracks')
    path = folder / 'field'
    path.mkdir(exist_ok=True)
    for file in models.glob('*.js'):
        copy(file, path / file.name)
    payload = b'document.currentScript.fieldBank=[' + (arena / 'skill-pack.json').read_bytes() + b',' + (arena / 'skill-plans.json').read_bytes() + b'];'
    (path / 'effects.js').write_bytes(payload)


def copy(src, dest):
    if not dest.exists() or src.stat().st_mtime_ns != dest.stat().st_mtime_ns or src.stat().st_size != dest.stat().st_size:
        shutil.copy2(src, dest)


def sidecars(folder, dest):
    target = dest.parent / (dest.stem + '.maps') / 'field'
    target.mkdir(exist_ok=True, parents=True)
    for file in (folder / 'field').glob('*.js'):
        copy(file, target / file.name)
