"""Offline enemy inspection room. Keep model packs separate and load one rig at a time."""
import base64
import json
from pathlib import Path
import shutil
import subprocess
import sys

from build_battle import ROOT, RAW, OUT as BATTLE, events, export_actor_glb
import standalone

OUT = ROOT / 'dist/enemy-arena'
PREVIEW = ROOT / 'dist/enemy-preview'
SRC = ROOT / 'src/arena'
MODELS = ROOT / 'dist/EnemyArena.models'


def actors():
    MODELS.mkdir(exist_ok=True, parents=True)
    data = json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {monsters} from './src/battle/enemy-data.mjs';console.log(JSON.stringify(monsters))"],cwd=ROOT))
    report = json.loads((PREVIEW/'enemy-report.json').read_bytes())
    if set(map(int,data)) != set(report['monsters']) or report['missing']:
        raise ValueError('Run npm run check:enemies before building the arena')
    models = sorted({m['model'] for m in data.values()} | {'101','103','105'})
    cache = OUT/'rigs'
    cache.mkdir(exist_ok=True)
    failures = []
    warnings = {}
    for model in models:
        try:
            src = RAW/'PALActor'/model
            names = {p.stem.upper() for p in src.glob('*.anm')}
            clips = sorted({'Z01','Z03',*report['clips'].get(model,[])} | (names & {'Z02','Z04','Z12'}))
            glb = cache/(model+'.glb')
            dest = MODELS/(model+'.js')
            stamp = max(p.stat().st_mtime_ns for p in [*src.iterdir(),
                ROOT/'tools/pal4_glb.py', ROOT/'tools/pal4_rw.py', ROOT/'tools/build_battle.py'])
            marks = {c:events(src,c) for c in clips}
            prefix = 'window.enemyRig('+json.dumps(model)+','+json.dumps(marks,separators=(',',':'))+','
            if model!='495' and dest.exists() and dest.stat().st_mtime_ns>=stamp:
                with dest.open(encoding='utf8') as file:
                    if file.read(len(prefix))==prefix:
                        continue
            notes = []
            export_actor_glb(model,src,glb,animation_names=clips,preview_notes=notes if model=='495' else None)
            if notes:
                warnings[model]=notes
                print('Material notes',model,notes)
            script = prefix+'"'+base64.b64encode(glb.read_bytes()).decode('ascii')+'");'
            tmp = dest.with_suffix('.tmp')
            tmp.write_text(script,encoding='utf8')
            tmp.replace(dest)
        except Exception as exc:
            failures.append((model,str(exc)))
            print('ERROR', model, exc, flush=True)
    if failures:
        raise ValueError(failures)
    (OUT/'rig-notes.json').write_text(json.dumps(warnings),encoding='utf8')
    print('Arena rigs',len(models),flush=True)


def pack():
    report = json.loads((PREVIEW/'enemy-report.json').read_bytes())
    expected = json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {entries} from './src/arena/scenario.mjs';console.log(JSON.stringify(entries.map(m=>[m.id,m.model])))"],cwd=ROOT))
    if report['missing'] or {row[0] for row in expected} != set(report['monsters']):
        raise ValueError('Incomplete enemy preview. Run npm run build:arena without --frontend')
    for model in {row[1] for row in expected} | {'101','103','105'}:
        if not (MODELS/(model+'.js')).is_file():
            raise FileNotFoundError(f'Missing rig {model}. Run npm run build:arena')
    pkg = ROOT/'node_modules/@astra/engine'
    spec = json.loads((pkg/'package.json').read_bytes())
    if spec['version']!='0.33.0':
        raise ValueError('Astra lock mismatch')
    names = {'three':'./three/build/three.module.js'}
    files = {'rig-notes.json'}
    def add(path, key=None):
        key = key or path.name
        files.add(key)
        dest = OUT/key
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(path,dest)
        return dest
    for k in ('animation','navigation','mesh-query','terrain','elements','fx','surface-fx','audio','core'):
        names['@astra/engine/'+k]='./'+k+'.js'
        add(pkg/spec['exports']['./'+k],k+'.js')
    for k in ('build/three.core.js','build/three.module.js','examples/jsm/utils/BufferGeometryUtils.js',
              'examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/SkeletonUtils.js'):
        add(ROOT/'node_modules/three'/k,'three/'+k)
    for k in ('fx','fx-kind','shots','pal4-frame','stunts','sound','direction','assets'):
        f = add(ROOT/'src/atlas'/(k+'.mjs'))
        code = f.read_text(encoding='utf8')
        for dep in ('direction','assets','sound'):
            code = code.replace("from '"+dep+"'","from './"+dep+".mjs'")
        f.write_text(code.replace("from 'gltf'","from './three/examples/jsm/loaders/GLTFLoader.js'"),encoding='utf8')
    for k in ('art','actors','battle','affinities','aura','impact','enemy-data','enemy-arts','casting','field','summit','valley','m19','growth','learning','party'):
        f = add(ROOT/'src/battle'/(k+'.mjs'))
        if k=='party':
            f.write_text(f.read_text(encoding='utf8').replace('../../docs/HERO-SKILLS.json','./HERO-SKILLS.json'),encoding='utf8')
    add(ROOT/'docs/HERO-SKILLS.json')
    add(SRC/'main.mjs')
    scenario = add(SRC/'scenario.mjs')
    scenario.write_text(scenario.read_text(encoding='utf8').replace("from '../battle/","from './"),encoding='utf8')
    add(SRC/'arena.css','battle.css')
    for k in ('skill-plans.json','skill-pack.json','enemy-report.json'):
        add(PREVIEW/k)
    for k in ('M19B.json','title-yun.png','commands.png','techniques.png','spells.png','emblems.png','walnut.png','silk.png','clasp.png'):
        add(BATTLE/k)
    for part in json.loads((BATTLE/'M19B.json').read_bytes()).values():
        for k in ('tex','lm'):
            if part.get(k):
                add(BATTLE/part[k])
    gear = json.loads((BATTLE/'battle-data.json').read_bytes())['weapons']
    for k in gear:
        add(BATTLE/(k+'.png'))
    (OUT/'gear.json').write_text(json.dumps(gear),encoding='utf8')
    files.add('gear.json')
    html = (SRC/'index.html').read_text(encoding='utf8')
    standalone.write_archive(OUT,html,names,files,ROOT/'dist/EnemyArena.html')


if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    if '--frontend' not in sys.argv:
        subprocess.run(['node','tools/battle_spells.mjs','--all-enemies'],cwd=ROOT,check=True)
        actors()
    if '--rigs' not in sys.argv:
        pack()
