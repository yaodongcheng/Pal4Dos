"""Batch-audit original exploration maps, or build separate local staging directories."""
import argparse
import json
from pathlib import Path

import chapter
from q01_opening import load_cameras, read_scene_meta
from story_props import export_props
from story_routes import configuration, triggers, key, SCENES, WORLD, OUT
import pal4_bsp as bsp


def audit(file, path, config, export):
    group,zone = path.split('/')
    meta = read_scene_meta(zone, group)
    folder = SCENES / path
    cams = load_cameras([path])[key(path)]
    refs = list(triggers(folder))
    mesh = bsp.read_mesh(file.read_bytes(),file.relative_to(bsp.SCENE_ROOT).as_posix())
    names = {f.stem.lower() for f in file.parent.iterdir() if f.suffix.lower() in ('.dds','.png')}
    aliases = config.get('textureAliases',{}).get(path,{})
    wanted = {m[k] for m in mesh['materials'] for k in ('texture','lightmap') if m[k]}
    missing = sorted(x for x in wanted if x.lower() not in names and aliases.get(x,'').lower() not in names)
    row = dict(path=path, source=file.name, triangles=mesh['triangles'], cameras=sum(map(len,cams.values())),
               npcs=len(meta['npcs']), monsters=len(meta['monsters']), objects=len(meta['objects']),
               inferredCAM=[k for k,v in cams.items() if any(shot.get('layout') for shot in v.values())],
               triggers=len(refs), missing=missing, configured=path in config['scenes'],
               otherName=file.stem.lower()!=zone.lower(), folder=folder.is_dir())
    if export and not missing:
        dest = OUT / 'maps' / path / file.stem
        dest.mkdir(parents=True,exist_ok=True)
        files = list(chapter.build_map(path.replace('/','_'),dest,source=file,aliases=aliases))
        meta['path']=path
        assets,issues = export_props({path:meta},dest,files)
        payload = dict(meta=meta,cameras=cams,targets=refs,props=assets,issues=issues,files=sorted(files))
        (dest/'scene.json').write_text(json.dumps(payload,ensure_ascii=False,allow_nan=False),encoding='utf8')
        row.update(exported=True,issues=issues)
    return row


if __name__ == '__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--group',help='Q01, M01, ...')
    cli.add_argument('--export',action='store_true',help='also write previews to dist/story/maps')
    args=cli.parse_args()
    config=configuration()
    rows=[]
    for f in sorted(WORLD.glob('*/*/*.bsp')):
        group=f.parent.parent.name.upper()
        if args.group and args.group.upper()!=group:
            continue
        path=group+'/'+f.parent.name
        try:
            rows.append(audit(f,path,config,args.export))
        except Exception as exc:
            rows.append(dict(path=path,issue=str(exc)))
    if not rows:
        raise ValueError('no matching worlds')
    OUT.mkdir(parents=True,exist_ok=True)
    target=OUT/('maps-'+(args.group or 'all')+'.json')
    target.write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
    print(target,len(rows),'worlds',sum('issue' in r for r in rows),'read failures',
          sum(bool(r.get('missing')) for r in rows),'with missing textures',
          sum(bool(r.get('exported')) for r in rows),'exported')
