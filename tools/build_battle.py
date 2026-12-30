"""Build local P03 from the provided loose models, never from a stale preview."""
from pathlib import Path
import json, shutil, struct, sys
import numpy as np
from pal4_glb import export_actor_glb
from pal4_rw import parse_actor_dff

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT/'input/original'
OUT = ROOT/'dist/battle'
ACTORS = ['101','103','106','105','101T01','B18','B19','B20','B21','B15']
CLIPS = {'C01','C02','C03','Z01','Z02','Z03','Z04','Z05','Z07','Z12','Z14','T01','T03','X01'}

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

def weapon(model):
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
    shutil.copyfile(folder/(model+'.png'),OUT/(model+'.png'))
    return draws

def build():
    OUT.mkdir(parents=True,exist_ok=True)
    deps=ROOT/'node_modules'
    if not (deps/'@astra/engine').is_dir():
        sys.exit('Run npm ci --offline --ignore-scripts first')
    package=json.loads((deps/'@astra/engine/package.json').read_text())
    if package['version']!='0.27.0':
        raise ValueError('Astra lock mismatch')
    for part in ['core','animation','navigation','terrain','mesh-query','elements','abilities','surface-fx']:
        shutil.copyfile(deps/'@astra/engine'/package['exports']['./'+part],OUT/(part+'.js'))
    for f in ('build/three.module.js','build/three.core.js','examples/jsm/utils/BufferGeometryUtils.js',
              'examples/jsm/utils/SkeletonUtils.js','examples/jsm/loaders/GLTFLoader.js','LICENSE'):
        dest=OUT/'three'/f
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(deps/'three'/f,dest)
    for f in (ROOT/'src/battle').iterdir():
        if f.is_file(): shutil.copyfile(f,OUT/f.name)
    keyframes={}
    for model in ACTORS:
        folder=RAW/'PALActor'/model
        clips=sorted(f.stem for f in folder.glob('*.anm') if f.stem in CLIPS)
        keyframes[model]={c:events(folder,c) for c in clips}
        output=OUT/(model+'.glb')
        if not output.exists() or output.stat().st_mtime_ns < max(f.stat().st_mtime_ns for f in
                [*folder.iterdir(),Path(__file__),ROOT/'tools/pal4_glb.py',ROOT/'tools/pal4_rw.py']):
            export_actor_glb(model,folder,output,animation_names=clips)
    data=dict(events=keyframes,weapons={m:weapon(m) for m in ('WT05','WT11','WM01','WL01')})
    (OUT/'battle-data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('P03',len(keyframes),'rigs',sum(len(a) for a in keyframes.values()),'clips',len(data['weapons']),'weapons')
    from standalone import pack
    pack(OUT)

if __name__=='__main__':
    build()
