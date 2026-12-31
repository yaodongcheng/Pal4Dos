"""Export static PAL4 type-0 GOB instances using the shared DFF reader."""
from pathlib import Path
import re

import numpy as np
from PIL import Image
from pal4_rw import parse_actor_dff
from story_routes import SCENES, bsp


def export_props(scenes, out, files):
    assets = {}
    issues = []
    for zone in scenes.values():
        for item in zone['objects']:
            if item['type'] != 0:
                continue
            model, skin = item['model'], item['variant']
            if not all(re.fullmatch('[A-Za-z0-9_-]+', x) for x in [model,skin]):
                issues.append([zone['path'], item['name'], 'unknown model/skin'])
                continue
            world = 'palworld' in item['directory'].lower()
            folder = bsp(zone['path']).parent if world else SCENES.parent / 'palobject' / model
            prefix = zone['path'].replace('/', '_') if world else 'obj'
            key = f'gob-{prefix}-{model}-{skin}'
            if key not in assets:
                try:
                    dff = parse_actor_dff((folder / (model + '.dff')).read_bytes())
                    tex = next(f for ext in ('.png','.dds') if (f := folder / (skin+ext)).is_file())
                    frames, draws = [], []
                    for parent, raw in zip(dff.frame_parents, dff.frame_locals):
                        local = np.array(raw).reshape(4,4).T
                        frames.append(local if parent < 0 else frames[parent] @ local)
                    for draw in dff.draws:
                        geo = dff.geometries[draw.geometry_index]
                        mat = frames[dff.atomics[draw.atomic_index].frame]
                        xyz = np.array(geo.points) @ mat[:3,:3].T + mat[:3,3]
                        if len(geo.uvs) != len(xyz):
                            raise ValueError('missing UV')
                        draws.append(dict(xyz=xyz.round(6).flatten().tolist(),
                                          uv=np.array(geo.uvs).flatten().tolist(), indices=draw.indices))
                    with Image.open(tex) as img:
                        img.convert('RGBA').save(out / (key+'.png'))
                    assets[key] = draws
                    files.append(key+'.png')
                except (OSError, ValueError, StopIteration, IndexError) as err:
                    issues.append([zone['path'], item['name'], str(err) or 'missing texture'])
                    continue
            item['asset'] = key
    return assets, issues
