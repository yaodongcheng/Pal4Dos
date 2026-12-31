"""Compile the local character library. No source-game files leave input/."""
import base64, json, tempfile
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from pal4_glb import export_actor_glb
from build_preview import read_animations
from build_battle import events

ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'input/original/PALActor'
OUT=ROOT/'dist/atlas'

def dump(p,x):
    p.parent.mkdir(exist_ok=True,parents=True)
    tmp=p.with_suffix('.tmp')
    tmp.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf8')
    tmp.replace(p)

def payload(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.tmp')
    tmp.write_bytes(b'window.atlasData(document.currentScript,'+data+b');')
    tmp.replace(path)

def build(d):
    k=d.name
    dest=OUT/'actors'/(k+'.js')
    meta=OUT/'actors'/(k+'.json')
    watch=[Path(__file__), ROOT/'tools/pal4_glb.py',ROOT/'tools/pal4_rw.py',ROOT/'tools/build_battle.py',*d.iterdir()]
    if dest.exists() and meta.exists() and min(dest.stat().st_mtime,meta.stat().st_mtime)>max(f.stat().st_mtime for f in watch):
        return json.loads(meta.read_bytes())
    clips=read_animations(d,k)
    result=dict(id=k,clips=clips,notes=[])
    try:
        for c in clips:
            c['marks']=events(d,c['name'])['marks']
        with tempfile.TemporaryDirectory() as td:
            tmp=Path(td)/'actor.glb'
            st=export_actor_glb(k,d,tmp,preview_notes=result['notes'])
            payload(dest,b'"'+base64.b64encode(tmp.read_bytes())+b'"')
            result.update(faces=st.triangle_count,joints=st.joint_count,textures=st.texture_names)
        dump(meta,result)
    except Exception as e:
        result['error']=str(e)
        print(k,str(e)[:150],flush=True)
    return result

if __name__=='__main__':
    with ProcessPoolExecutor(max_workers=4) as pool:
        items=list(pool.map(build,sorted(d for d in RAW.iterdir() if d.is_dir())))
    print(len(items),'rigs',sum(len(i['clips']) for i in items),'clips',sum('error' in i for i in items),'errors')
    if any('error' in i for i in items):
        raise SystemExit('Incomplete actor export. Keeping previous catalog.')
    dump(OUT/'actors.json',items)
