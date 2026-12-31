"""Find unbound event handlers at verified scene/flag boundaries, without enabling them."""
from collections import Counter
import json

from story_routes import CONFIG, OUT, SCENES, Program, graph, triggers, bsp, key, summary, supported


def queue(config):
    opening, edges = graph(config)
    states = {}
    for event in [opening, *edges]:
        scene = event["destination"] or next(p for p in config["scenes"] if key(p)==event["scene"])
        flags = event["after"]
        states[(scene, tuple(sorted(flags.items())))] = flags
    pending, blocked, empty = [], [], []
    services = supported()
    for (path, _), flags in states.items():
        bound = {t["name"] for e in edges if e["scene"]==key(path) and e["before"]==flags
                 for t in e["targets"]}
        for t in triggers(SCENES / path):
            if t["name"] in bound:
                continue
            row = dict(scene=path, flags=flags, trigger=t["name"], function=t["function"],
                       file=t["file"], offset=t["fileOffset"])
            try:
                pr = Program(flags,config["queries"])
                pr.run(path.split('/')[0],t["function"])
                row.update(summary(pr))
                row["destination"] = row.pop("scene") or path
                row["scene"] = path
                if not pr.steps:
                    empty.append(row)
                    continue
                missing = [dict(service=s["name"], source=s["source"], vm=s["offset"])
                           for s in pr.steps if s["name"] not in services]
                if missing or not bsp(row["destination"]).is_file():
                    row["unsupported"] = missing
                    row["missingWorld"] = not bsp(row["destination"]).is_file()
                    blocked.append(row)
                    continue
                row["candidate"] = dict(**{"from":path},on=[t["name"]],label="",requires=flags)
                pending.append(row)
            except Exception as exc:
                row["issue"] = str(exc)
                if pr.pending:
                    row["request"] = pr.pending
                    row["beforeStop"] = summary(pr)
                blocked.append(row)
    return dict(states=len(states), edges=len(edges), review=pending, blocked=blocked, empty=empty,
                missing=Counter(m['service'] for b in blocked for m in b.get("unsupported",[])))


if __name__ == "__main__":
    from story_routes import configuration
    data = queue(configuration())
    OUT.mkdir(parents=True,exist_ok=True)
    target = OUT / 'queue.json'
    target.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    print(target, data['states'],'states,',data['edges'],'routes,',
          *(f"{key}={len(data[key])}" for key in ('review','blocked','empty')))
    print('unbound services', dict(data['missing']))
