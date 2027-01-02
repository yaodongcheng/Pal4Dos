'''Local economic scenarios for PAL4. No writes to story data or game state.'''
import json
import statistics
import subprocess
from pathlib import Path

from build_progression import ROOT, LOCAL
from inventory_spells import DATABASE, rows_of
from p4_reference import indexed, report
from pal4_csb import load_csb, service_id, signed32
from pal4_csb_trace import SIGNATURES

# Proposed pacing only. Neither monster level nor equipment level proves map access.
ACCESS = dict(Q02=6,Q03=11,Q04=16,Q05=21,Q06=26,Q07=31,Q09=37,Q10=40,Q11=44,Q13=49,Q14=53)
EVENTS = {'Q01.func2001':1,'Q01.func2002':1,'M01.func2004':2,'Q03.func2008':11,
          'Q03.func2011':14,'Q06.func2015':36,'Q09.func2004':39,'Q14.func2002':53,'M17.func2002':55}
MODELS = ['101','103','106','105']


def calls(directory):
    for path in sorted(directory.glob('*.csb')):
        for f in load_csb(path)['functions']:
            code = f['instructions']
            for i,op in enumerate(code):
                if op['op'] != 97:
                    continue
                sid = service_id(op['arg'])
                if sid not in (98,99,108,109,112,145,160,178,212):
                    continue
                n = len(SIGNATURES[sid]['params'])
                operands = code[max(0,i-n):i][::-1]
                if len(operands)!=n or any(v['op'] not in (2,63) for v in operands):
                    continue
                args = [0 if v['op']==63 else signed32(v['arg']) for v in operands]
                key = path.stem+'.'+f['name']
                yield dict(event=key,vm=op['vm'],sid=sid,call=SIGNATURES[sid]['name'],args=args,
                           level=EVENTS.get(key))


def earnings(monsters, levels):
    # One common XP ladder and a single treasury. Never multiply income by party size.
    result = [None,dict(gold=0,samples=0)]
    for lvl in range(1,99):
        ratios = [(r['MA_MIN_DROP_MONEY']+r['MA_MAX_DROP_MONEY'])/(2*r['CA_EXPERIENCE'])
                  for r in monsters if not r['IS_BOSS'] and r['CA_EXPERIENCE']>0
                  and abs(r['CA_LEVEL']-lvl)<=2 and lvl<60]
        dx = levels[lvl]['xp']-(levels[lvl-1]['xp'] if lvl>1 else 0)
        result.append(dict(gold=round(dx*statistics.median(ratios)) if ratios else 0,samples=len(ratios)))
    return result


def supply(d):
    from enemy_arts import read_database
    tables = read_database(DATABASE.read_bytes())['tables']
    trade = read_database(DATABASE.with_name('shopdb.db').read_bytes())['tables']
    shops = indexed(trade,'ShopProperty')
    props = {k:dict(name=r['PA_NAME'],price=r['PA_PRICE']) for k,r in indexed(tables,'Property').items()}
    catalog = [d['gear'],props,d['recipes']]
    places = {}
    for scene in rows_of(tables,'Scene')[1]:
        places.setdefault(scene['SCENE'],scene['NAME'])
    offers = []
    for r in indexed(trade,'Good').values():
        if not r['ID'] and not r['SHOP_ID']:
            continue
        shop = shops[r['SHOP_ID']]
        area = shop['POSITION']
        item = r['GOODS_ID']
        typ = r['GOODS_TYPE']
        entry = catalog[typ][item]
        gate = [r['OPEN_CONDITION'],r['OPEN_NUM']]
        # Two late NPC inventories in Q05 repeat endgame equipment. Access unknown.
        stage = ACCESS.get(area) if gate==[0,0] and r['SHOP_ID'] not in ('shop038','shop039') else None
        offers.append(dict(row=r['ID'],shop=r['SHOP_ID'],store=shop['NAME'],area=area,
                           place=places[area],item=item,name=entry['name'],price=entry['price'],
                           type=typ,gate=gate,stage=stage))
    scripts = list(calls(ROOT/'input/story/script'))
    for key in EVENTS:
        if not any(s['event']==key for s in scripts):
            raise ValueError('Missing script '+key)
    levels = d['heroes']['101']['levels']
    monsters = rows_of(tables,'Monster')[1]
    return dict(offers=offers,events=scripts,models=MODELS,access=ACCESS,props=props,
                income=earnings(monsters,levels))


def simulate(d):
    d['supply']=supply(d)
    raw=json.dumps(d,ensure_ascii=False,allow_nan=False).encode()
    result=subprocess.run(['node','tools/p4_routes.mjs'],input=raw,cwd=ROOT,stdout=subprocess.PIPE,check=True)
    return json.loads(result.stdout)


def main():
    d=report()
    routes=simulate(d)
    LOCAL.mkdir(parents=True,exist_ok=True)
    public={k:d[k] for k in ('supply','gear','recipes','skills','foes','heroes')}
    public.update(routes=routes,bounds=d['comparison']['bounds'])
    raw=json.dumps(public,ensure_ascii=False,separators=(',',':'),allow_nan=False)
    (LOCAL/'P4-ROUTES.json').write_text(raw,encoding='utf8')
    template=Path(__file__).with_name('p4_routes.html').read_text(encoding='utf8')
    (LOCAL/'P4-ROUTES.html').write_text(template.replace('__DATA__',raw.replace('<',r'\u003c')),encoding='utf8')
    print(len(d['supply']['offers']), 'offers,',len(d['supply']['events']),'literal calls')
    for r in routes:
        print(r['name'],len(r['ledger']),r['levels'][55]['cash'],r['levels'][55]['party']['101']['stats']['wu'])


if __name__=='__main__':
    main()
