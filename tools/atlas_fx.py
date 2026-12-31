"""Extract visual objects, local timelines, references and original texture data."""
import io,json,sys,base64,math
from pathlib import Path
from PIL import Image
import numpy as np
from pal4_rw import parse_actor_dff,RwFormatError
from atlas_worlds import pack
from atlas_actors import ROOT,OUT,dump,payload
sys.path.insert(0,str(ROOT/'OpenPAL4/tools/portable'))
import effect_inventory as ei

SOURCE=ROOT/'input/original/Effect'
TEX=SOURCE/'tex'
pics={}
files={}
missing=set()
models={}
partial={}

def clumps():
    folder=SOURCE/'clump'
    for i,p in enumerate(sorted(folder.rglob('*.dff'))):
        try:
            skipped=[]
            data=parse_actor_dff(p.read_bytes(),skipped_nonfinite=skipped)
        except RwFormatError as exc:
            print('Skipped clump',p.name,exc)
            continue
        frames=[];draws=[]
        for parent,local in zip(data.frame_parents,data.frame_locals):
            m=np.array(local).reshape((4,4),order='F')
            frames.append(m if parent<0 else frames[parent]@m)
        for d in data.draws:
            g=data.geometries[d.geometry_index]
            mat=g.materials[d.material_index]
            tex=next((f for f in p.parent.iterdir() if f.stem.lower()==mat.texture.lower() and f.suffix.lower() in ('.png','.dds')),None)
            xyz=frames[data.atomics[d.atomic_index].frame]
            points=np.asarray(g.points)@xyz[:3,:3].T+xyz[:3,3]
            draws.append([pack(points,'<f4'),pack(g.uvs or [(0,0)]*len(g.points),'<f4'),pack(d.indices,'<u4'),mat.color,save_texture(tex) if tex else None])
        if draws:
            key=f'fx/m{i}.js'
            if skipped:
                partial[key]=p.name+' 跳过坐标非有限的子网格 '+', '.join(map(str,skipped))
            payload(OUT/key,json.dumps(draws,separators=(',',':')).encode())
            models[str(p.relative_to(folder).with_suffix('')).replace('/','\\').lower()]=key
def attrs(n):
    return {k.removeprefix('Attr_'):v for k,v in n['attributes'].items() if not isinstance(v,float) or math.isfinite(v)}

def image(name):
    if not name or name in ('未设置','无'):return None
    path=Path(name.replace('\\','/')).with_suffix('').as_posix().lower()
    src=files.get(path) or files.get(path.split('/')[-1])
    if not src:
        missing.add(name)
        return None
    return save_texture(src)

def save_texture(src):
    if src not in pics:
        with Image.open(src) as img:
            buf=io.BytesIO()
            img.convert('RGBA').save(buf,'PNG',compress_level=2)
        key=f'fx/t{len(pics)}.js'
        payload(OUT/key,b'"data:image/png;base64,'+base64.b64encode(buf.getvalue())+b'"')
        pics[src]=key
    return pics[src]

def obj(n):
    a=attrs(n)
    tex=next((v for k,v in a.items() if k.endswith('_Texture') and v and v!='未设置'),None)
    model=models.get(a.get('Clump_FileName','').lower())
    return dict(kind=n['name'] or 'HEF',a=a,tex=image(tex),model=model,tasks=[],children=[])

def parse(n):
    parts={c['name']:c['children'] for c in n['children']}
    defs={attrs(c).get('Label'):c for c in parts['OxnList']}
    out=[]
    for item in parts['ObjectList']:
        label=attrs(item)['ObjectId']
        c=defs.get(label)
        if not c:
            out.append(dict(kind='?',a=dict(Label=label),tex=None,tasks=[],children=[]))
            continue
        o=obj(c)
        for child in c['children']:
            if child['name']=='Effect':o['children'].extend(parse(child))
        out.append(o)
    last=0
    for t,par in zip(parts['TaskList'],parts['TaskParamList'],strict=True):
        idx=attrs(t)['TaskId']
        a=attrs(par)
        mode=a.get('Task_Wait_Mode')
        start=max(0,(last if mode==1 else 0)+(0 if mode==3 else a.get('Task_Wait_Time',0)))
        d=a.get('Task_Expect_Time',0)
        end=start+(d if d>=0 else 3)
        last=end
        task=dict(type=par['name'],start=start,end=end,a=a)
        if 0<=idx<len(out):out[idx]['tasks'].append(task)
        else:out.append(dict(kind='global',a={},tex=None,tasks=[task],children=[]))
    return out

def walk(items,offset=0):
    for o in items:
        yield o,offset
        delay=next((x['start'] for x in o['tasks'] if x['type']=='PlayEffectTask'),0)
        yield from walk(o['children'],delay+offset)

def build(i,p):
    root,_=ei.read(p)
    hef=p.suffix.lower()=='.hef'
    if hef:items=[obj(root)]
    else:
        def top(n):
            if n['name']=='Effect':yield n
            else:
                for child in n['children']:yield from top(child)
        items=[o for n in top(root) for o in parse(n)]
    file=f'fx/e{i}.js'
    payload(OUT/file,json.dumps(items,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode())
    payload(OUT/f'fx/raw{i}.js',json.dumps(root,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode())
    objects=list(walk(items))
    tasks=[(t,offset) for o,offset in objects for t in o['tasks']]
    attack=[off+t['start'] for t,off in tasks if t['a'].get('Task_Message_What')=='ATK']
    length=max([off+t['end'] for t,off in tasks if off+t['end']<120] or [2])
    return dict(id=p.name,asset=file,kind=p.suffix[1:].upper(),name=p.stem,objects=len(objects),
                kinds=sorted(set(o['kind'] for o,_ in objects)),tasks=len(tasks),atk=attack,
                models=sorted(set(o['model'] for o,_ in objects if o.get('model'))),
                notes=sorted(set(partial[o['model']] for o,_ in objects if o.get('model') in partial)),
                textures=sorted(set(o['tex'] for o,_ in objects if o['tex'])),duration=round(min(60,max(.8,length+.35)),3))

if __name__=='__main__':
    clumps()
    for p in sorted(TEX.rglob('*')):
        if p.suffix.lower() in ('.png','.dds','.tga','.bmp'):
            files[p.relative_to(TEX).with_suffix('').as_posix().lower()]=p
            files.setdefault(p.stem.lower(),p)
    data=[build(i,p) for i,p in enumerate(sorted(p for p in (SOURCE/'script').rglob('*') if p.suffix.lower() in ('.eft','.hef')))]
    dump(OUT/'effects.json',data)
    print(len(data),'scripts',sum(r['objects'] for r in data),'objects',sum(r['tasks'] for r in data),'tasks',len(pics),'textures',sum(not r['textures'] for r in data),'no textures',len(missing),'missing',sorted(missing)[:10])
