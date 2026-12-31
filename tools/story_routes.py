"""Discover PAL4 trigger records and compile the verified reachable story graph."""
import argparse
from collections import Counter, deque
import json
from pathlib import Path
import re

from pal4_story import Program, SCENES, module, triggers, csb, TraceError

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "src/opening/routes.json"
OUT = ROOT / "dist/story"
WORLD = ROOT / "input/scene-original/world"


def supported():
    script = (ROOT / "src/opening/main.mjs").read_text(encoding="utf8")
    return set(re.findall(r"case '(gi\w+)'", script))


def configuration(path=CONFIG):
    config = json.loads(path.read_bytes())
    for extra in sorted((path.parent / "chapters").glob("*.json")):
        part = json.loads(extra.read_bytes())
        for section, content in part.items():
            if section == "routes":
                config["routes"].extend(content)
            elif section in ("scenes", "textureAliases", "environment", "items"):
                if config.setdefault(section, {}).keys() & content.keys():
                    raise ValueError(f"{extra.name} duplicate key in {section}")
                config[section].update(content)
            else:
                raise ValueError(f"{extra.name} unknown content field {section}")
    return config


def key(path):
    group, zone = path.split('/')
    return zone if group == 'Q01' else path


def bsp(path):
    group, zone = path.split('/')
    folder = WORLD / group.lower() / zone
    exact = folder / (zone + '.bsp')
    if exact.is_file():
        return exact
    candidates = list(folder.glob('*.bsp'))
    return candidates[0] if len(candidates)==1 else exact


def event(program):
    return dict(steps=program.steps, entries=program.entries, writes=program.writes,
                after=program.flags, destination=program.scene)


def graph(config):
    start = Program(queries=config['queries']).run('script', 'NewGame')
    queue = deque([(start.scene, start.flags)])
    visited, used, edges = set(), set(), []
    bindings = {}
    for path in config['scenes']:
        if not re.fullmatch('[MQ][0-9]{2}/[a-zA-Z0-9_]+', path) or not bsp(path).is_file():
            raise ValueError('missing world ' + path)
        bindings[path] = {t['name']: t for t in triggers(SCENES / path)}
    while queue:
        scene, flags = queue.popleft()
        token = (scene, tuple(sorted(flags.items())))
        if token in visited:
            continue
        if len(visited) >= 500:
            raise ValueError("graph exceeds 500 states, split this pack")
        visited.add(token)
        if scene not in bindings:
            raise ValueError('unregistered destination ' + scene)
        seen = set()
        for i, spec in enumerate(config['routes']):
            if scene != spec['from'] or ('story' in spec and flags[0] not in spec['story']):
                continue
            if not all(flags.get(int(k)) == v for k, v in spec.get('requires', {}).items()):
                continue
            used.add(i)
            matches = [bindings[scene][name] for name in spec['on']]
            if seen.intersection(spec['on']):
                raise ValueError(f'ambiguous trigger {scene} {spec["on"]}')
            seen.update(spec['on'])
            fn, = {t['function'] for t in matches}
            result = Program(flags, config['queries']).run(scene.split('/')[0], fn)
            if not result.steps:
                raise ValueError(f'empty path {scene}/{fn} {flags}')
            edges.append(dict(id=f'{scene}/{fn}@{len(edges)}', scene=key(scene),
                              label=spec['label'], targets=matches, before=flags, **event(result)))
            queue.append((result.scene or scene, result.flags))
    if len(used) != len(config['routes']):
        raise ValueError('unreachable routes ' + str(set(range(len(config['routes']))) - used))
    return event(start), edges


def scan(story=None, group=None):
    """Static index by default. An optional state probe is NOT evidence of reachability."""
    services = supported()
    rows, errors, totals = [], [], Counter()
    for path in sorted(csb.DEFAULT_SCRIPT.glob('*.csb')):
        world = path.stem
        if group and group != world:
            continue
        data = module(world)
        funcs = {f['name']: f for f in data['functions']}
        totals.update(modules=1, functions=len(funcs))
        mapped = set()
        for folder in sorted((SCENES / world).glob('*')):
            if not folder.is_dir():
                continue
            scene = world + '/' + folder.name
            try:
                items = list(triggers(folder))
            except Exception as exc:
                errors.append([scene, str(exc)])
                continue
            init = world + '_' + folder.name + '_init'
            if init in funcs:
                items.insert(0, dict(name=init, function=init, kind='init'))
            if not items and not bsp(scene).is_file():
                continue
            totals['folders'] += 1
            totals['bsp'] += int(bsp(scene).is_file())
            for item in items:
                fn = item['function']
                totals[item['kind']] += 1
                mapped.add(fn)
                if fn not in funcs:
                    item['issue'] = 'unresolved function'
                elif story is not None:
                    try:
                        pr = Program({0: story}, limit=50000).run(world, fn)
                        item['probe'] = summary(pr)
                        unbound = sorted(set(item['probe']['services']) - services)
                        if unbound:
                            item['issue'] = 'missing player services ' + ', '.join(unbound)
                    except Exception as exc:
                        item['issue'] = str(exc)
                if 'issue' in item:
                    errors.append([scene, item['name'], item['issue']])
            rows.append(dict(scene=scene, bsp=bsp(scene).is_file(), items=items))
        rows.append(dict(module=world, otherFunctions=sorted(funcs.keys() - mapped)))
    if not totals['modules']:
        raise ValueError('no matching modules')
    return dict(probeStory=story, totals=totals, rows=rows, issues=errors)


def summary(pr):
    return dict(after=pr.flags, scene=pr.scene, steps=len(pr.steps),
                lines=sum(s['name']=='giTalk' for s in pr.steps),
                services=sorted(set(s['name'] for s in pr.steps)))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--group', help='e.g. M01')
    p.add_argument('--story', type=int, help='probe scenario, never enables a route')
    args = p.parse_args()
    data = scan(args.story, args.group)
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{args.group or "all"}-{args.story or "index"}.json'
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf8')
    print(path, dict(data['totals']), 'issues', len(data['issues']))
