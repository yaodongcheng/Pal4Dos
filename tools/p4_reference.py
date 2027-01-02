# Local numeric evidence, separate from gameplay and original resources.
import json
import subprocess
from collections import Counter
from pathlib import Path
from build_progression import ROOT, LOCAL, project, COLUMNS
from inventory_spells import DATABASE, rows_of

CATEGORIES = ['剑','双剑','琴','头部','身体','足部','饰品']
MASK = 'SWORD DSWORD INSTRUMENT HELMET CORSELET LEGHARNESS ORNAMENT'.split()
# Some operands identify effects to remove, actors or properties. Never follow those as casts.
CHILDREN = {9000:range(2,10), 9001:(4,), 9133:range(2,10), 9136:(4,)}
KINDS = {9116:'五灵伤害',9117:'物理伤害',9118:'资源变化',9100:'属性变化',
         9000:'效果组',9133:'候选触发',9136:'条件效果',9135:'移除状态',
         9115:'召唤',9125:'变身',9132:'演出'}


def indexed(tables, name, key='ID'):
    rows = rows_of(tables,name)[1]
    out = {r[key]:r for r in rows}
    if len(out)!=len(rows):
        raise ValueError(f'{name} duplicate {key}')
    return out


def effects(rows):
    nodes = {}
    for sid,row in rows.items():
        fn = row['FUNCTION']
        args = [row[f'SKILL_PARAM_{i}'] for i in range(1,10)]
        links = []
        if row['ATTACHED_SKILL']:
            links.append(['附加',row['ATTACHED_SKILL']])
        for i in CHILDREN.get(fn,()):
            value = args[i-1]
            if value:
                if value!=int(value):
                    raise ValueError(f'Skill {sid} P{i}: {value}')
                links.append([f'P{i}',int(value)])
        node = dict(fn=fn,kind=KINDS.get(fn,'保留参数'),args=args,links=links,status=row['STATUS_ID'],
                    duration=row['EXIST_TIME'],mutex=row['MUTEX_ID'],trigger=row['TRIGER'],type=row['TYPE'])
        if fn in (9116,9117):
            node['coefficient'] = args[3]
        if fn==9135:
            node['remove'] = [int(n) for n in args if n]
        if fn in (9000,9133) and not 0<=args[0]<=1:
            node['warning'] = 'P1 超出概率区间'
        nodes[sid] = node
    return nodes


def trace(nodes,root):
    order,seen,issues = [],set(),[]
    def visit(key,path):
        if key in path:
            issues.append('循环引用 '+str(key))
        elif key not in nodes:
            issues.append('缺失效果 '+str(key))
        elif key not in seen:
            seen.add(key)
            order.append(key)
            n = nodes[key]
            if 'warning' in n:
                issues.append(str(key)+' '+n['warning'])
            for _,child in n['links']:
                visit(child,path+(key,))
    visit(root,())
    return dict(root=root,nodes=order,issues=issues)


def eligibility(e,r):
    if e['type'] not in r['categories']:
        return None
    if r['kind']=='注灵':
        return '灵蕴足够' if e['capacity']>=r['need'] else None
    if r['kind']=='锻冶' and e['potential']>0:
        return '潜力足够' if e['potential']>=r['need'] else '潜力不足，有失败风险'


def recipes(tables,gear,nodes):
    items = {k:r['PA_NAME'] for k,r in indexed(tables,'Property').items()}
    items.update({k:r['name'] for k,r in gear.items()})
    result = {}
    for rid,r in indexed(tables,'Prescription').items():
        kind = ('制作','锻冶','注灵')[r['TYPE']]
        materials = []
        for i in range(1,5):
            key,count = r[f'P_MAT_{i}'],r[f'P_MAT_{i}_NUMBER']
            if key or count:
                if key not in items or count<=0:
                    raise ValueError(f'Prescription {rid} material {key} × {count}')
                materials.append(dict(id=key,name=items[key],count=count))
        data = dict(name=r['PRA_NAME'],kind=kind,price=r['PRA_PRICE'],text=r['PRA_PROPERTY'],
                    materials=materials,categories=[i for i,k in enumerate(MASK) if r['EET_'+k]>0],
                    need=r['PRA_NEED_MAGIC'] if kind=='注灵' else r['PRA_NEED_POTENTIAL'],
                    fields={k:v for k,v in r.items() if k.startswith(('PRI_','PAA_','PSA_','EFE_')) and v})
        if kind=='制作':
            data['product'] = r['PRA_PRODUCT_ID']
            gear[data['product']]['madeBy'].append(rid)
        else:
            if kind=='注灵':
                data.update(trace(nodes,r['PRA_SKILL_ID']))
            data['compatible'] = {}
            for key,e in gear.items():
                reason = eligibility(e,data)
                if reason:
                    data['compatible'][key] = reason
                    e['recipes'][rid] = reason
        result[rid] = data
    return result


def build(tables,catalog):
    from enemy_arts import compile_arts
    base = project(tables,catalog)
    monsters,enemy = compile_arts(tables)
    nodes = effects(indexed(tables,'Skill'))
    gear = base['gear']
    for key,r in indexed(tables,'Equip').items():
        gear[key].update(type=r['TYPE'],category=CATEGORIES[r['TYPE']],potential=r['EA_FORGE_POTENTIAL'],
                         capacity=r['EA_LING_CAPACITY'],price=r['EA_PRICE'],madeBy=[],recipes={},
                         extra={k:v for k,v in r.items() if k.startswith('CA_') and k not in COLUMNS.values() and v})
    rec = recipes(tables,gear,nodes)
    hero_ids = {s['id'] for s in catalog}
    arts = {}
    for table in ('Magic','Stunt'):
        for key,r in indexed(tables,table).items():
            if key in arts:
                raise ValueError(f'duplicate art {key}')
            owners = [m for m,u in monsters.items() if key in u['bindings']]
            group = ('主角' if key in hero_ids else '废除' if enemy.get(key,{}).get('disabled')
                     else '敌人' if owners else '其他')
            art = dict(name=r['NAME'],group=group,table=table,owners=owners,text=r['PROP'],
                       target=r['TARGET'],hit=r['HIT_EXTRA'],**trace(nodes,r['ATTACHED_SKILL']))
            if table=='Magic':
                art.update(mp=r['CONSUMED_MP'],element=r['FELEMENTS'],points=r['NEED_POINT'],
                           spent=r['NEED_TOTAL_USED_POINT'],parent=r['PARENT_MAGIC'])
            else:
                art.update(qi=r['CONSUMED_RAGE'],money=r['CONSUMED_MONEY'],prop=r['NEED_PROP_ID'],
                           requires=r['SKILL_DEPENDED'],materials=[[r[f'SCP_ID_{i}'],r[f'SCP_ID_{i}_NUMBER']]
                           for i in range(1,6) if r[f'SCP_ID_{i}']])
            arts[key] = art
    for key,r in indexed(tables,'Monster','MONSTER_ID').items():
        base['foes'][key].update(name=r['MA_NAME'],race=r['RACE'],boss=bool(r['IS_BOSS']),
            bindings=monsters[key]['bindings'],extra={k:v for k,v in r.items() if v and
            k.startswith(('EAS','ESI_','CA_ATTACK_','CA_FEND','CA_COUNTER','CA_ADDITIONAL_'))},
            drops=[[r[f'MDT_{i}_ID'],r[f'MDT_{i}_RATE']] for i in range(1,5) if r[f'MDT_{i}_ID']])
    return dict(base,effects=nodes,recipes=rec,formula=indexed(tables,'CombatFormulaConfig'),skills=arts,categories=CATEGORIES)


def summary(d):
    return dict(roles=len(d['heroes']),levels=sum(len(h['levels'])-1 for h in d['heroes'].values()),
                enemies=len(d['foes']),gear=len(d['gear']),formula=len(d['formula']),
                potential=sum(e['potential']>0 for e in d['gear'].values()),
                capacity=sum(e['capacity']>0 for e in d['gear'].values()),
                recipes=Counter(r['kind'] for r in d['recipes'].values()),
                skills=Counter(a['group'] for a in d['skills'].values()),effects=len(d['effects']),
                issues={k:r['issues'] for t in ['recipes','skills'] for k,r in d[t].items() if r.get('issues')})


def report():
    from enemy_arts import read_database
    catalog=json.loads((ROOT/'docs/HERO-SKILLS.json').read_text(encoding='utf8'))['skills']
    d=build(read_database(DATABASE.read_bytes())['tables'],catalog)
    raw=json.dumps(d,ensure_ascii=False,separators=(',',':'),allow_nan=False)
    snapshot=subprocess.run(['node','tools/p4_compare.mjs'],cwd=ROOT,input=raw.encode(),stdout=subprocess.PIPE,check=True)
    d['comparison']=json.loads(snapshot.stdout)
    d['summary']=summary(d)
    return d


def main():
    d=report()
    LOCAL.mkdir(exist_ok=True,parents=True)
    payload=json.dumps(d,ensure_ascii=False,separators=(',',':'),allow_nan=False)
    template=Path(__file__).with_name('p4_reference.html').read_text(encoding='utf8')
    (LOCAL/'P4-REFERENCE.json').write_text(payload,encoding='utf8')
    (LOCAL/'P4-REFERENCE.html').write_text(template.replace('__DATA__',payload.replace('<',r'\u003c')),encoding='utf8')
    print(json.dumps(d['summary'],ensure_ascii=False))


if __name__=='__main__':
    main()
