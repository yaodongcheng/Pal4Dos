'Compile combat and field economy from local tables. No story-state guesses.'
import json
from build_progression import ROOT
from inventory_spells import DATABASE
from p4_reference import build, indexed
from p4_routes import ACCESS
from enemy_arts import read_database


def rules():
    tables = read_database(DATABASE.read_bytes())['tables']
    catalog = json.loads((ROOT/'docs/HERO-SKILLS.json').read_bytes())['skills']
    data = build(tables, catalog)
    for key in ('formula', 'effects', 'categories'):
        data.pop(key, None)
    for g in data['gear'].values():
        g.pop('recipes', None)
    for r in data['recipes'].values():
        for key in ('compatible','nodes','issues'):
            r.pop(key, None)
    for row in indexed(tables, 'Monster', 'MONSTER_ID').values():
        m = data['foes'][row['MONSTER_ID']]
        m['money'] = [row['MA_MIN_DROP_MONEY'], row['MA_MAX_DROP_MONEY']]
    data['propsCatalog'] = {i: dict(name=r['PA_NAME'], price=r['PA_PRICE'])
                            for i,r in indexed(tables, 'Property').items()}
    trade = read_database(DATABASE.with_name('shopdb.db').read_bytes())['tables']
    shops = indexed(trade, 'ShopProperty')
    offers = {}
    for r in indexed(trade, 'Good').values():
        shop = r['SHOP_ID']
        if not shop or shop in ('shop038','shop039') or r['OPEN_CONDITION'] or r['OPEN_NUM']:
            continue
        area = shops[shop]['POSITION']
        if area in ACCESS:
            offers.setdefault(area, []).append([r['GOODS_TYPE'], r['GOODS_ID']])
    data.update(stores=offers, access=ACCESS)
    return data


if __name__ == '__main__':
    out = ROOT/'docs/.local/p5-rules.json'
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_text(json.dumps(rules(),ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print(out)
