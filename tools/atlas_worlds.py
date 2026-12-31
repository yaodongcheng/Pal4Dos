"""Pack independent, lazy-loading scene data for the offline atlas."""
import base64, json, struct, hashlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
import pal4_bsp as bsp
from atlas_actors import ROOT,OUT,dump,payload
from inventory_scene_objects import Reader,SCENES

def read(name):
    return json.loads((ROOT/'docs'/name).read_bytes())
def pack(x,dtype):
    a=np.asarray(x,dtype=dtype)
    if a.dtype.kind=='f':
        np.nan_to_num(a,copy=False,nan=0.,neginf=0.,posinf=0.)
    return base64.b64encode(a.tobytes()).decode()
def population(d):
    actors=[]; points=[]
    if (d/'npcInfo.npc').is_file():
        r=Reader((d/'npcInfo.npc').read_bytes())
        for _ in range(r.u32()):
            name,model,script=r.text(),r.text(),r.text()
            pos,rot=r.point(),r.point()
            r.take(12);r.xml_root();r.xml_root()
            actors.append([model,name,pos,rot])
    if (d/'GameObjs.gob').is_file():
        r=Reader((d/'GameObjs.gob').read_bytes())
        for typ in [r.u32() for _ in range(r.u32())]:
            label=r.text();r.text();model=r.text();r.text()
            p=r.point();r.point();r.text();r.take(16);r.xml_root()
            points.append([typ,label,model,p])
    return actors,points

def compile_world(pair):
    i,rec=pair
    f=bsp.SCENE_ROOT/rec['path']
    tag=f'w{i:03}'
    dest=OUT/'worlds'/(tag+'.js')
    cache=dest.with_suffix('.json')
    if dest.is_file() and cache.is_file() and cache.stat().st_mtime>max(Path(__file__).stat().st_mtime,Path(bsp.__file__).stat().st_mtime,*(p.stat().st_mtime for p in f.parent.iterdir())):
        old=json.loads(cache.read_bytes())
        if old['path']==rec['path'] and all((OUT/'worlds'/v).is_file() for v in old['images']):
            return old
    mesh=bsp.read_mesh(f.read_bytes(),rec['path'])
    lookup={p.stem.lower():p for p in f.parent.glob('*.dds')}
    pics={};missing=set();groups=[]
    def resolve(name):
        key=name.lower()
        if not key:return -1
        if key in pics:return pics[key][0]
        if key not in lookup:
            missing.add(name);return -1
        src=lookup[key]
        path=tag+'_'+str(len(pics))+'.png'
        with Image.open(src) as tex:
            img=tex.convert('RGBA')
            alpha=img.getchannel('A').getextrema()[0]<248
            img.save(dest.parent/path,compress_level=1)
        pics[key]=(len(pics),path,alpha)
        return len(pics)-1
    for g in mesh['materials']:
        tex=resolve(g['texture']);lm=resolve(g['lightmap'])
        groups.append([tex,lm,g['tint'],pack(g['positions'],'<f4'),pack(g['uvs'],'<f4'),pack(g['uv1s'],'<f4'),pack(g['colors'],'u1'),pack(g['indices'],'<u4')])
    cfg=f.with_name(f.stem+'_ltMap.cfg')
    data=dict(id=tag,path=rec['path'],triangles=mesh['triangles'],images=[v[1] for v in pics.values()],alpha=[v[2] for v in pics.values()],missing=sorted(missing),light=struct.unpack('<4f',cfg.read_bytes()) if cfg.exists() else None)
    payload(dest,json.dumps(groups,separators=(',',':')).encode())
    dump(cache,data)
    return data
if __name__=='__main__':
    (OUT/'worlds').mkdir(parents=True,exist_ok=True)
    with ProcessPoolExecutor(max_workers=4) as pool:
        worlds=list(pool.map(compile_world,enumerate(read('BSP-INVENTORY.json')['records'])))
    layouts=[]
    for i,row in enumerate(read('SCENE-MATRIX.json')['rows']):
        d=SCENES/row['group']/row['scene']
        npcs,points=population(d)
        path='worlds/l'+str(i)+'.js'
        payload(OUT/path,json.dumps(dict(npcs=npcs,points=points),ensure_ascii=False,separators=(',',':')).encode())
        layouts.append(dict(row,asset=path,models=sorted(set(n[0] for n in npcs))))
    dump(OUT/'worlds.json',dict(worlds=worlds,layouts=layouts))
    print(len(worlds),'worlds',sum(w['triangles'] for w in worlds),'triangles',len(layouts),'layouts')
