"""Rebuild local M19 resources from the player's files. Never stage generated assets."""
from pathlib import Path
import json
import base64
import re
import struct
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
import pal4_bsp as bsp
from pal4_cpk import CpkArchive
from extract_pal4_assets import DEFAULT_GAMEDATA, ROOT
from inventory_scene_monsters import Reader, SCENES

def m19_calls():
    """Read the compact AS2.2 instructions for this edition's two main events.
    Only literal calls are accepted. No attempt to execute branches or waits.
    """
    data=(ROOT/'input/story/script/M19.csb').read_bytes()
    pos=130
    def number(width=4):
        nonlocal pos
        pos+=width
        if pos>len(data): raise ValueError('Truncated M19')
        return int.from_bytes(data[pos-width:pos],'little')
    def text():
        nonlocal pos
        size=number()
        pos+=size
        return data[pos-size:pos].decode('gbk')
    def scalar():
        if number(1): raise ValueError('Unexpected M19 array')
        number(); text(); number()
    if int.from_bytes(data[:4],'little')!=len(data)-4 or data[126:130]!=b'\x0a\x00\x00\x00':
        raise ValueError('Unknown M19 header')
    # Sizes in compact format exclude VM alignment padding.
    widths={op:2 for op in (0,1,4,7,8,13,64,90,111,112,113,118,119)}
    widths.update({op:4 for op in (2,12,14,15,16,65,110,114,122,*range(91,108))})
    widths.update({66:8,109:8})
    functions={}
    for _ in range(10):
        name=text(); scalar()
        for _ in range(number()): scalar()
        number()
        remaining=number()
        code=[]
        while remaining>0:
            op=number(1)
            if op>122: raise ValueError('Unknown opcode')
            width=widths.get(op,0)
            code.append((op,number(width)))
            remaining-=4+width
        if remaining: raise ValueError('Invalid function size')
        for _ in range(number()): text(); number()
        number(); text()
        for _ in range(number()): number()
        functions[name]=code
    pool=[text() for _ in range(number())]
    if len(pool)!=712 or pool[7]!='M19' or number()!=0 or pos!=len(data):
        raise ValueError('Unknown M19 string pool')
    for scene in (1,2):
        args=[]
        for op,value in functions['func200'+str(scene)]:
            if op==108: args=[]
            elif op==90: args.append((value-7,pool[value]))
            elif op==97 and 2**32-value>40:
                yield scene,2**32-value,args
                args=[]
            else: args.append((op,value))

def cameras(scene, reel, group='M19'):
    path=SCENES/str(group)/str(scene)/(reel+'.cam')
    def parse(compact):
        r=Reader(path.read_bytes())
        shots={}
        for _ in range(r.u32()):
            name=r.text()
            if compact:
                x,y,z,pitch,yaw,roll,_,distance,duration,cut,_=struct.unpack('<6fiffii',r.take(44))
                if cut not in (0,1) or not 0 < distance < 100000 or not 0 <= duration < 3600:
                    raise ValueError(f'invalid compact camera {path}')
            else:
                x,y,z,pitch,yaw,roll,_,_,distance,_,duration,cut,_=struct.unpack('<6f2ififii',r.take(52))
                r.xml_root()
            shots[name]=dict(id=f'{scene}/{reel}/{name}',target=[x,y,z],pitch=pitch,
                             yaw=yaw,roll=roll,distance=distance,duration=duration,cut=cut)
            if compact:
                shots[name]['layout']='inferred44'
        if r.p != len(r.data):
            raise ValueError(f'trailing camera bytes {path}')
        return shots
    try:
        return parse(False)
    except ValueError as exc:
        try:
            return parse(True)
        except ValueError:
            raise ValueError(f'unknown camera layout {path}') from exc

# M19/2 blocking in original PAL X/Z units. Companions take stable marks
# behind or beside the principals. A cut never removes a cast member.
PEAK_MARKS=(
    # first voice, Han Lingsha, Murong Ziying, Suyao
    (46659,(702,1088),(753,1144),(944,1131)),
    (46676,(713,1047),(787,1142),(925,1116)),
    (46711,(713,1047),(751,1170),(925,1116)),
    (46729,(729,1076),(778,1137),(934,1119)),
    (46759,(729,1076),(778,1137),(934,1060)),
    (46768,(678,1059),(749,1106),(913,1105)),
    (46792,(721,1040),(770,1114),(893,1077)),
)

def peak_cast(cue):
    n=cue['sequence']
    p=cue['places']
    # Keep the script's flags as evidence only. The three leads stay on
    # stage, even in close-ups. Only story entrances and exits change cast.
    cue['scriptPlaces']={key:pose.copy() for key,pose in p.items()}
    for key,pose in p.items():
        pose[3]={'237':46792<=n<46855,'B19':n<46859,'B21':n<46876}.get(key,True)
    if 46659<=n<46855:
        _,*marks=next(row for row in reversed(PEAK_MARKS) if row[0]<=n)
        for key,mark in zip(('103','105','B19'),marks):
            p[key][:2]=mark
            # Use the conversation axis until the party turns towards Jiutian.
            if n<46792:
                x,z=mark
                opposite=p['101' if key=='B19' else 'B21']
                p[key][2]=float(np.degrees(np.arctan2(opposite[0]-x,opposite[1]-z)))%360

def dialogue(out,files):
    ranges={'gate':(46619,46643),'after':(46644,46654),'summit':(46655,46721),
            'duel':(46729,46767),'finale':(46768,46883)}
    scenes={k:[] for k in ranges}
    cues={}
    actions=[]
    camera=None
    players=['101','103','106','105']
    npc={1:{'MN001':'485Z'},2:{'MN001':'B21','MN002':'B19','MN003':'237'}}
    # X, Z, facing, visible, height. Never inherit a previous map's cast.
    active_scene=0
    def real(n): return struct.unpack('<f',struct.pack('<I',n))[0]
    for scene,call,args in m19_calls():
        strings=[(n,s) for n,s in args if isinstance(s,str)]
        if scene!=active_scene:
            active_scene=scene
            places={}; moving={}; runs=set(); visible_fx=set(); camera=origin=None
            holds={}
            wait_camera=False
            r=Reader((SCENES/'M19'/str(scene)/'npcInfo.npc').read_bytes())
            for _ in range(r.u32()):
                key,model=r.text(),r.text()
                r.text()
                x,y,z=r.point()
                yaw=r.point()[1]
                r.take(12);r.xml_root();r.xml_root()
                if key in npc[scene]:
                    if model!=npc[scene][key]: raise ValueError(key)
                    places[model]=[x,z,yaw,model in ('B21','B19'),y]
        if call==71:
            visible,actor=[v for k,v in args if k in (2,63) and isinstance(v,int)][:2]
            if players[actor] in places: places[players[actor]][3]=bool(visible)
        if call==97 and strings and strings[0][1].startswith('Jeffect'):
            label=strings[0][1]
            (visible_fx.add if args[0][1] else visible_fx.discard)(label)
        if call in (76,249,252,255,257,258,269,270,274,276,279,280,286):
            raw=[v for k,v in args if k in (2,63) and isinstance(v,int)]
            if strings:
                model=npc[scene].get(strings[0][1])
                if not model: continue
            else:
                model=players[raw[-1]]
            if call in (249,257,258,269,270,274):
                walk=call not in (249,274)
                z,y,x=map(real,raw[1:4] if walk else raw[:3])
                pose=places.setdefault(model,[x,z,0,True,y])
                if walk:
                    moving[model]=[pose[0],pose[1],pose[4]]
                    if call in (258,270): runs.add(model)
                else:
                    moving.pop(model,None);runs.discard(model)
                pose[:2]=[x,z];pose[4]=y
            if call in (252,255,276,286): places[model][2]=real(raw[int(call in (255,276))])
            if call in (76,279,280): places[model][3]=bool(raw[0]) if call==76 else call==280
        if call==287:
            shots=cameras(scene,strings[0][1])
            camera=origin=None
        elif call==288:
            origin,camera=camera,shots[strings[0][1]]
            wait_camera=bool(args[0][1])
        elif call==290:
            wait_camera=True
        elif call in (245,272):
            clip=strings[0][1]
            model=players[args[-2][1]] if call==245 else npc[scene][strings[1][1]]
            # Reversed argument order: bool, execution flag, clip, actor.
            # -1 waits at AMF HOLD until UnHoldAct, even across several lines.
            hold=args[1][1]==0xffffffff
            if hold: holds[model]=clip
            else: holds.pop(model,None)
            if not (ROOT/'input/original/PALActor'/model/(clip+'.anm')).exists():
                raise ValueError((model,clip))
            actions.append([model,clip,hold])
        elif call in (118,119,246,273):
            # Player / NPC UnHoldAct and EndAction.
            model=players[args[0][1]] if call in (118,246) else npc[scene].get(strings[0][1])
            holds.pop(model,None)
        elif call==240:
            (index,voice),(ref,dialog)=strings
            index=index+1 if ref==index+1 else index
            tag=next((k for k,(start,end) in ranges.items() if start<=int(voice)<=end),None)
            if tag:
                who,line=re.sub(r'<[^>]+>','',dialog).split('：',1)
                src=DEFAULT_GAMEDATA/'PALSound'/(voice+'.mp3')
                if src.is_file():
                    (out/src.name).write_bytes(src.read_bytes())
                    files.append(src.name)
                elif line.strip('… '):
                    raise ValueError('Missing line '+voice)
                scenes[tag].append([index,who,line.strip()])
                cues[index]=dict(voice=voice if src.is_file() else None,actions=actions,holds=holds.copy(),camera=camera)
                # MC001/002 has already finished the opening pan before the first voice.
                if origin and not camera['cut'] and not wait_camera and voice!='46619':
                    cues[index]['fromCamera']=origin
                cues[index].update(places={m:p.copy() for m,p in places.items()},walk=moving,
                                   runs=sorted(runs),sequence=int(voice),effects=sorted(visible_fx))
                if scene==2: peak_cast(cues[index])
                moving={};runs=set()
            actions=[]
    if len(cues)!=sum(map(len,scenes.values())): raise ValueError('Duplicate dialogue key')
    print('Voice lines',sum(bool(c['voice']) for c in cues.values()),'actions',sum(len(c['actions']) for c in cues.values()))
    return scenes,cues

def troops():
    r=Reader((SCENES/'M19/1/mstInfo.mst').read_bytes())
    for _ in range(r.u32()):
        name=r.text(); r.text();r.point();r.point()
        r.take(16);ids=[r.u32() for _ in range(r.u32())]
        r.xml_root();r.xml_root()
        if name=='m19-07-01':
            if ids!=[2574,2574,2573,2572]: raise ValueError(ids)
            return ids
    raise ValueError('Missing m19-07-01')

def title(out):
    base=ROOT/'input/ui-original/ui'
    rects={}
    for f in (base/'imagesets').glob('biaoti*_0.imageset'):
        sheet=ET.parse(f).getroot()
        name=sheet.get('Name')
        for node in sheet.findall('Image'):
            rects['set:'+name+' image:'+node.get('Name')]=[name,*[int(node.get(k)) for k in ['XPos','YPos','Width','Height']]]
        (out/(name+'.png')).write_bytes((base/'imagesets'/(name+'.png')).read_bytes())
    layout={}
    for node in ET.parse(base/'layouts/MainWindow.xml').iter('Window'):
        props={p.get('Name'):p.get('Value') for p in node.findall('Property')}
        if 'olNormalImage' not in props: continue
        xy=[round(float(v)) for v in re.findall(r',(-?\d+\.\d+)',props['UnifiedAreaRect'])]
        layout[node.get('Name')]=[xy,*[rects[props[k]] for k in ['olNormalImage','olHighlightImage','olPushedImage'] if k in props]]
    for name in ['yun','yj01']:
        (out/('title-'+name+'.png')).write_bytes((base/'uiWorld/zjm'/(name+'.png')).read_bytes())
    return layout

def build_map(code,out,source=None,native=None,aliases=None,*,diffuse_only=False):
    if source is not None:
        # New story maps name their exact original BSP; no ordering or
        # single-character map-code assumption is made here.
        f=Path(source)
        folder=f.parent
        native=True if native is None else native
    else:
        native=code.startswith('M19World') if native is None else native
        folder=(bsp.SCENE_ROOT/'world/m19'/code[-1] if native else bsp.SCENE_ROOT/'combatworld'/code.lower()/code)
        f=folder/((code[-1] if native else code)+'.bsp')
    mesh=bsp.read_mesh(f.read_bytes(),f.relative_to(bsp.SCENE_ROOT).as_posix())
    textures={f.stem.lower():f for ext in ('png','dds') for f in folder.glob('*.'+ext)}
    for key, replacement in (aliases or {}).items():
        if key.lower() not in textures:
            textures[key.lower()]=textures[replacement.lower()]
    groups={}
    files=set()
    def texture(key):
        if not key: return ''
        name=code+'-'+key+'.png'
        if name not in files:
            with Image.open(textures[key.lower()]) as im:
                im.convert('RGBA').save(out/name,compress_level=3)
            files.add(name)
        return name
    for g in mesh['materials']:
        name=g['texture']
        if not name:continue
        a=groups.setdefault(name+'@'+g['lightmap'],dict(tex=texture(name),lm='' if diffuse_only else texture(g['lightmap']),p=[],uv=[],uv1=[],idx=[],rgb=[]))
        offset=len(a['p'])//3
        for dest,src in [('p','positions'),('uv','uvs'),('uv1','uv1s')]:
            a[dest].extend(np.ravel(g[src]).round(6).tolist())
        a['idx'].extend(i+offset for i in np.ravel(g['indices']).tolist())
        a['rgb'].extend(round(c/255,4) for i,c in enumerate(np.ravel(g['colors']).tolist()) if i%4!=3)
    if native:
        # Pack the world meshes directly as typed arrays. Combat areas keep their legacy format.
        for g in groups.values():
            for field in ('p','uv','uv1','idx','rgb'):
                a=np.asarray(g[field],dtype='<u4' if field=='idx' else '<f4')
                g[field]=base64.b64encode(a.tobytes()).decode('ascii')
    (out/(code+'.json')).write_text(json.dumps(groups,separators=(',',':')),encoding='utf8')
    return [code+'.json',*sorted(files)]

def build(out):
    files=['chapter.json','biaoti0.png','biaoti20.png','biaoti30.png','title-yj01.png','title-yun.png']
    lines,cues=dialogue(out,files)
    story=dict(title=title(out),lines=lines,cues=cues,troops=troops())
    for code in ['M19A','M19B','M19C','M19World1','M19World2']:
        files.extend(build_map(code,out))
    for track in ['p01-1','p40','p28','p29','p30','p47','p13','p53']:
        source=DEFAULT_GAMEDATA/'Music'/(track+'.smp')
        target=out/(track+'.mp3')
        if not target.exists() or target.stat().st_mtime<source.stat().st_mtime:
            with CpkArchive(source) as archive:
                member,=archive.files
                if Path(member.output_path).name.lower()!=target.name: raise ValueError(source)
                target.write_bytes(archive.read(member))
        files.append(target.name)
    story['files']=files
    (out/'chapter.json').write_text(json.dumps(story,ensure_ascii=False),encoding='utf8')
    print('M19',len(files),'files', {k:len(v) for k,v in story['lines'].items()})
    return cues
