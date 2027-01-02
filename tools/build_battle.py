"""Build local P03 from the provided loose models, never from a stale preview."""
from pathlib import Path
import xml.etree.ElementTree as ET
import json, shutil, struct, sys, subprocess, os
import numpy as np
from dialogue_ui import dialogue_sheet
from pal4_glb import export_actor_glb
from pal4_rw import parse_actor_dff

ROOT = Path(__file__).resolve().parents[1]
# Model -> PAL4 dialogue portrait, left/top offset and native head width.
# All offsets are relative to the original imageset rectangle.
FACES = {
    '101': ('101A', 35, 3, 141), '103': ('103A', 39, 1, 124),
    '106': ('106A', 38, 2, 128), '105': ('105A', 34, 13, 139),
    'B15': ('B15A', 34, 46, 149), 'B18': ('B18A', 44, 42, 137),
    'B19': ('213A', 32, 48, 142), 'B20': ('216A', 44, 1, 136),
    'B21': ('B21A', 39, 16, 137), '237': ('237A', 29, 16, 150)
}

def portrait_regions():
    base=ROOT/'input/ui-original/ui'
    regions={}
    for definition in (base/'portrait').glob('*.imageset'):
        sheet=ET.parse(definition).getroot()
        filename=sheet.attrib['Imagefile'].split('\\')[-1]
        for image in sheet.findall('Image'):
            rect=[int(image.attrib[key]) for key in ('XPos','YPos','Width','Height')]
            regions[image.attrib['Name']]=(filename,rect)
    portraits={}
    for model,(key,x,y,w) in FACES.items():
        if key not in regions:
            raise ValueError(f'Missing {key}. Extract ui.cpk into input/ui-original first.')
        filename,(sx,sy,sw,sh)=regions[key]
        h=round(w*1.25)
        if x<0 or y<0 or x+w>sw or y+h>sh:
            raise ValueError('Portrait rectangle outside '+key)
        portraits[model]=dict(sheet=filename,key=key,head=[sx+x,sy+y,w,h],full=[sx,sy,sw,sh])
    for name in {p['sheet'] for p in portraits.values()}:
        shutil.copyfile(base/'imagesets'/name,OUT/name)
    return portraits
RAW = ROOT/'input/original'
OUT = ROOT/'dist/battle'
ACTORS = ['101','103','106','105','101T01','B18','B19','B20','B21','B15']
VARIANTS = ['237','485Z','486Z','487Z','101T02','101T03','101T04','101T06']
CLIPS = {'C01','C02','C03','Z01','Z02','Z03','Z04','Z05','Z07','Z12','Z14','T01','T02','T03','T04','T05','T06','X01','X02','X03','X04','X05'}

def interface_frames():
    """Read local UI footage for journal surfaces and review comparisons."""
    import cv2
    path=ROOT/'input/神界原罪2系统复刻/神界原罪2UI展示.mp4'
    video=cv2.VideoCapture(str(path))
    try:
        for key,ms in [('journal',42230),('codex',47500),('chartFrame',44900),('bench',38000)]:
            video.set(cv2.CAP_PROP_POS_MSEC,ms)
            ok,frame=video.read()
            if not ok or frame.shape[:2]!=(1080,1920):
                raise ValueError(f'Invalid local UI frame at {ms} ms')
            if not cv2.imwrite(str(OUT/(key+'.png')),frame):
                raise OSError(key)
    finally:
        video.release()

def events(directory, clip):
    params = {}
    amd = directory/(clip+'.amd')
    if amd.exists():
        data = amd.read_bytes()
        at = 0
        def number():
            nonlocal at
            value = struct.unpack_from('<I', data, at)[0]
            at += 4
            return value
        def string():
            nonlocal at
            n = number()
            if at+n > len(data):
                raise ValueError(amd)
            value = data[at:at+n].decode('gb18030')
            at += n
            return value
        if number() != 0x1323fb3:
            raise ValueError(amd)
        for _ in range(number()):
            group = string()
            params[group] = {string():string() for _ in range(number())}
        if at != len(data):
            raise ValueError(amd)
    amf = directory/(clip+'.amf')
    marks = []
    if amf.exists():
        data = amf.read_bytes()
        if (len(data)-68)%332 or b'Actor__Action_Message' not in data[:68]:
            raise ValueError(amf)
        for start in range(68,len(data),332):
            tag = data[start+128:start+192].split(b'\0')[0].decode('gb18030')
            t = struct.unpack_from('<f',data,start+192)[0]
            if not np.isfinite(t) or t<0:
                raise ValueError(amf)
            marks.append(dict(tag=tag,t=t,**params.get(tag,{})))
    return dict(marks=sorted(marks,key=lambda event:event['t']),params=params)

def weapon(model, outdir=None, texture=None):
    outdir = outdir or OUT
    folder = RAW/'palweapon'/model
    a = parse_actor_dff((folder/(model+'.dff')).read_bytes())
    frames=[]
    for parent,values in zip(a.frame_parents,a.frame_locals):
        local=np.array(values).reshape(4,4).T
        frames.append(local if parent<0 else frames[parent]@local)
    grip=np.linalg.inv(frames[a.frame_names.index('hook_hand')])
    draws=[]
    for draw in a.draws:
        g=a.geometries[draw.geometry_index]
        m=grip@frames[a.atomics[draw.atomic_index].frame]
        pts=np.array(g.points)@m[:3,:3].T + m[:3,3]
        draws.append(dict(xyz=pts.round(6).flatten().tolist(),uv=np.array(g.uvs).flatten().tolist(),indices=draw.indices))
    shutil.copyfile(folder/((texture or model)+'.png'),outdir/(model+'.png'))
    return draws

def build_frontend():
    from build_preview import publish_texture
    from standalone import LOADING_IDS
    gallery=ROOT/'input/仙剑四壁纸'
    for page in (*LOADING_IDS,977):
        if not (gallery/f'{page}.jpg').is_file():
            raise FileNotFoundError(f'Missing {gallery}/{page}.jpg (https://youxi.zol.com.cn/desk/{page}.html)')
    publish_texture(ROOT/'input/scene-original/world/q06/Q06Q/rukougao.dds',OUT/'q06-gate.png')
    # This sprite sheet is local to the supplied reference set.
    ps=shutil.which('pwsh') or 'powershell.exe'
    source=ROOT/'tools/menu-atlas.ps1'
    # Windows PowerShell 5 expects a BOM on Chinese script files.
    target=OUT/'menu-atlas.png'
    subprocess.run([ps,'-NoProfile','-NonInteractive','-Command',
        '& ([scriptblock]::Create([IO.File]::ReadAllText($env:PAL_MENU_CODE))) -Source $env:PAL_MENU_INPUT -Output $env:PAL_MENU_OUTPUT'],
        env={**os.environ,'PAL_MENU_INPUT':str(ROOT/'input/神界原罪2系统复刻/通用界面'),
             'PAL_MENU_CODE':str(source),'PAL_MENU_OUTPUT':str(target)},check=True)
    for page in LOADING_IDS:
        shutil.copyfile(gallery/f'{page}.jpg',OUT/f'loading-{page}.jpg')
    (OUT/'loading.mjs').write_text('export default '+json.dumps(LOADING_IDS)+'\n',encoding='utf8')
    for name in ('qionghua.png','frozen.png'):
        shutil.copyfile(ROOT/'assets/battle'/name,OUT/name)
    engine=ROOT/'node_modules/@astra/engine'
    package=json.loads((engine/'package.json').read_text())
    if package['version']!='0.33.0': raise ValueError('Astra lock mismatch')
    shutil.copyfile(engine/package['exports']['./fx'],OUT/'fx.js')
    for name in ('index.html','main.mjs','targeting.mjs','battle.mjs','aura.mjs','impact.mjs','affinities.mjs','enemy-arts.mjs','enemy-data.mjs','art.mjs','casting.mjs','field.mjs','valley.mjs','chapter.mjs','battle-save.mjs','frontend.mjs','actors.mjs','windows.mjs','hud.mjs','party.mjs','growth.mjs','expedition.mjs','imbue.mjs','progression.mjs'):
        shutil.copyfile(ROOT/'src/battle'/name,OUT/name)
    from p5_catalog import rules as generate_stats
    (OUT/'rules.json').write_text(json.dumps(generate_stats(),ensure_ascii=False,separators=(',',':')),encoding='utf8')
    shutil.copyfile(ROOT/'src/battle/tactics.mjs',OUT/'tactics.mjs')
    shutil.copyfile(ROOT/'src/battle/enemy-balance.mjs',OUT/'enemy-balance.mjs')
    party=OUT/'party.mjs'
    party.write_text(party.read_text(encoding='utf8').replace('../../docs/HERO-SKILLS.json','./HERO-SKILLS.json'),encoding='utf8')
    if not all((OUT/name).is_file() for name in ('codex.png','journal.png')): interface_frames()
    (OUT/'battle.css').write_text(dialogue_sheet()+'\n'.join((ROOT/'src/battle'/name).read_text(encoding='utf8')
        for name in ('battle.css','windows.css','frontend.css')),encoding='utf8')

def build():
    OUT.mkdir(parents=True,exist_ok=True)
    deps=ROOT/'node_modules'
    if not (deps/'@astra/engine').is_dir():
        sys.exit('Run npm ci --offline --ignore-scripts first')
    package=json.loads((deps/'@astra/engine/package.json').read_text())
    if package['version']!='0.33.0':
        raise ValueError('Astra lock mismatch')
    for part in ['core','audio','animation','navigation','terrain','mesh-query','elements','abilities','surface-fx']:
        shutil.copyfile(deps/'@astra/engine'/package['exports']['./'+part],OUT/(part+'.js'))
    for f in ('build/three.module.js','build/three.core.js','examples/jsm/utils/BufferGeometryUtils.js',
              'examples/jsm/utils/SkeletonUtils.js','examples/jsm/loaders/GLTFLoader.js','LICENSE'):
        dest=OUT/'three'/f
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(deps/'three'/f,dest)
    for f in (ROOT/'src/battle').iterdir():
        if f.is_file(): shutil.copyfile(f,OUT/f.name)
    build_frontend()
    shutil.copyfile(ROOT/'docs/HERO-SKILLS.json',OUT/'HERO-SKILLS.json')
    for sheet in ('techniques.png','spells.png','emblems.png','silk.png','commands.png','river.png','items.png',
                  'walnut.png','paper.png','clasp.png','compass.png','silver.png','vitals.svg','target.svg',
                  'satchel.png','enamel.png'):
        shutil.copyfile(ROOT/'assets/battle'/sheet,OUT/sheet)
    import chapter
    cues=chapter.build(OUT)
    from subprocess import run
    if not (OUT.parent/'atlas/catalog.js').exists():
        raise FileNotFoundError('Build the local skill catalogue first: npm run build:atlas')
    run(['node',str(ROOT/'tools/battle_spells.mjs')],check=True)
    for name in ['fx','fx-kind','shots','pal4-frame','stunts','sound','direction','assets']:
        source=(ROOT/'src/atlas'/(name+'.mjs')).read_text(encoding='utf8')
        for dep in ['direction','assets','sound']:
            source=source.replace("from '"+dep+"'","from './"+dep+".mjs'")
        source=source.replace("from 'gltf'","from './three/examples/jsm/loaders/GLTFLoader.js'")
        (OUT/(name+'.mjs')).write_text(source,encoding='utf8')
    keyframes={}
    for model in ACTORS+VARIANTS:
        folder=RAW/'PALActor'/model
        story={clip for cue in cues.values() for rig,clip,_ in cue['actions'] if rig==model}
        clips=sorted(f.stem for f in folder.glob('*.anm') if f.stem in CLIPS or f.stem in story)
        keyframes[model]={c:events(folder,c) for c in clips}
        output=OUT/(model+'.glb')
        if story or not output.exists() or output.stat().st_mtime_ns < max(f.stat().st_mtime_ns for f in
                [*folder.iterdir(),Path(__file__),ROOT/'tools/pal4_glb.py',ROOT/'tools/pal4_rw.py']):
            export_actor_glb(model,folder,output,animation_names=clips)
    data=dict(events=keyframes,portraits=portrait_regions(),weapons={m:weapon(m) for m in ('WT05','WT11','WM01','WL01')})
    (OUT/'battle-data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('P03',len(keyframes),'rigs',sum(len(a) for a in keyframes.values()),'clips',len(data['weapons']),'weapons')
    from standalone import pack
    pack(OUT)

if __name__=='__main__':
    if sys.argv[1:]==['--review-frames']:
        interface_frames()
    elif sys.argv[1:]==['--frontend']:
        build_frontend()
        from standalone import pack
        pack(OUT)
    else:
        build()
