"""Build a self-contained file:// entry point using the locked project dependencies."""
import json,base64,shutil,sys
from collections import defaultdict
from atlas_actors import ROOT,OUT,payload
from build_preview import HERO_STUNT_RANGES
from inventory_spells import DATABASE,rows_of
sys.path.insert(0,str(ROOT/'OpenPAL4/tools/portable'))
from game_database_reader import read_database

def read(name):
    return json.loads((OUT/(name+'.json')).read_bytes())

def catalog():
    tables=read_database(DATABASE.read_bytes())['tables']
    def rows(table):return rows_of(tables,table)[1]
    actors=read('actors')
    effects=read('effects')
    data=read('worlds')
    owners=defaultdict(set)
    heroes={r['RA_MODEL']:r['RA_NAME'] for r in rows('Role')}
    monsters=defaultdict(list)
    for r in rows('Monster'):
        m=r['MA_MODEL']
        if r['MA_NAME'] not in monsters[m]:monsters[m].append(r['MA_NAME'])
        for i in range(1,7):
            num=r['MONSTER_MAGIC_'+str(i)]
            if num:owners[num].add(m)
    for m,(low,high) in HERO_STUNT_RANGES.items():
        for num in range(low,high+1):owners[num].add(m)
    scene_names={(r['SCENE'].upper(),r['SECTION'].upper()):r['NAME'] for r in rows('Scene')}
    bygroup={group:name for (group,section),name in reversed(scene_names.items()) if name}
    combat={r['COMBAT_SCENE'].upper():r['WORLD'].upper() for r in rows('CombatScene')}
    for l in data['layouts']:
        group,section=l['group'].upper(),l['scene'].upper()
        l['name']=scene_names.get((group,section)) or bygroup.get(group,'')
    for w in data['worlds']:
        _,g,s,f=w['path'].upper().split('/')
        w['name']=scene_names.get((g,s)) or bygroup.get(combat.get(g,g),'')
        # Use data URLs for offline WebGL, including browsers with opaque file origins.
        dest=OUT/'worlds'/(w['id']+'-tex.js')
        if not dest.exists() or dest.stat().st_mtime<(OUT/'worlds'/(w['id']+'.json')).stat().st_mtime:
            payload(dest,b'['+b','.join(b'"data:image/png;base64,'+base64.b64encode((OUT/'worlds'/v).read_bytes())+b'"' for v in w['images'])+b']')
        del w['images']
    for a in actors:
        m=a['id']
        a['type']='主角' if m[:3] in heroes else '敌人' if m in monsters else '其他'
        a['name']=heroes.get(m[:3]) or ' / '.join(monsters.get(m,[])) or '模型 '+m
    skills=[]
    for t in ('Magic','Stunt','Skill'):
        for r in rows(t):
            skills.append(dict(id=str(r['ID']),kind=t,owners=sorted(owners[r['ID']]),r=r))
    lengths=read('sounds/lengths') if (OUT/'sounds/lengths.json').exists() else {}
    return dict(actors=actors,effects=effects,skills=skills,soundLengths=lengths,**data)

def app():
    src=ROOT/'src/atlas'
    three=ROOT/'node_modules/three'
    jsm=three/'examples/jsm'
    files={'core':three/'build/three.core.js','three':three/'build/three.module.js',
           'orbit':ROOT/'src/preview/vendor/OrbitControls.js','gltf':jsm/'loaders/GLTFLoader.js',
           'buffers':jsm/'utils/BufferGeometryUtils.js','skeleton':jsm/'utils/SkeletonUtils.js',
           **{f.stem:f for f in src.glob('*.mjs')}}
    modules={k:p.read_text(encoding='utf8').replace("'./three.core.js'","'core'").replace("'../utils/BufferGeometryUtils.js'","'buffers'").replace("'../utils/SkeletonUtils.js'","'skeleton'") for k,p in files.items()}
    for name in modules:
        for local in ('stunts','pal4-frame','magic','shots','fx-kind'):
            modules[name]=modules[name].replace(f"'./{local}.mjs'",f"'{local}'")
    (OUT/'lib.js').write_text('''{
const imports={};
window.atlasReference='''+json.dumps((OUT/'reference/91.js').exists() and (OUT/'reference/0.js').exists())+''';
window.magicReference='''+json.dumps(all((OUT/f'reference/magic/{i}.js').exists() for i in range(85)))+''';
for(const [name,source] of Object.entries('''+json.dumps(modules,ensure_ascii=False)+''')){
  imports[name]=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
}
const map=document.createElement('script');
map.type='importmap';map.textContent=JSON.stringify({imports});document.head.append(map);
}''',encoding='utf8')
    for name in ('index.html','style.css'):
        shutil.copyfile(src/name,OUT/name)

if __name__=='__main__':
    if '--ui' not in sys.argv:
        data=catalog()
        (OUT/'catalog.js').write_text('window.ATLAS='+json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)+';',encoding='utf8')
        print({k:len(v) for k,v in data.items()})
    if '--data' not in sys.argv:app()
