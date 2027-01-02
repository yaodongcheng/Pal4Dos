import shutil
import sys
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'tools'))
from p4_routes import DATABASE, earnings, report, simulate


class GoldTest(unittest.TestCase):
    def test_shared_income_filters_boss_and_freezes_after_cap(self):
        monster = dict(IS_BOSS=0, CA_LEVEL=1, CA_EXPERIENCE=4,
                       MA_MIN_DROP_MONEY=2, MA_MAX_DROP_MONEY=6)
        rows = [monster, dict(monster, IS_BOSS=1, MA_MIN_DROP_MONEY=900),
                dict(monster, CA_EXPERIENCE=0), dict(monster, CA_LEVEL=60)]
        values = earnings(rows, [None]+[dict(xp=i*8) for i in range(1,100)])
        self.assertEqual(values[2],dict(gold=8,samples=1))
        self.assertEqual(values[5]['gold'],0)
        self.assertEqual(values[60]['gold'],8)
        self.assertFalse(any(x['gold'] for x in values[61:]))


@unittest.skipUnless(DATABASE.exists() and DATABASE.with_name('shopdb.db').exists()
                     and (ROOT/'input/story/script/M17.csb').exists()
                     and (ROOT/'OpenPAL4/tools/portable/game_database_reader.py').exists()
                     and shutil.which('node'), 'Requires original tables, scripts, OpenPAL4 and Node')
class RouteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data=report()
        cls.routes=simulate(cls.data)
        cls.s=cls.data['supply']

    def test_sources(self):
        offers=self.s['offers']
        self.assertEqual((len(offers),len({r['shop'] for r in offers})),(859,39))
        self.assertEqual(sum(r['gate']!=[0,0] for r in offers),18)
        for r in offers:
            if r['gate']!=[0,0] or r['shop'] in ('shop038','shop039'):
                self.assertIsNone(r['stage'])
        self.assertFalse(any(o['item']==3524 for o in offers))
        self.assertEqual([o['stage'] for o in offers if o['item']==8112 and o['stage']],[53])
        for art,prop,func in [(5502,3106,'Q03.func2011'),(5504,3249,'Q09.func2004'),(5506,3115,'M17.func2002')]:
            group=[e for e in self.s['events'] if e['event']==func]
            self.assertTrue(any(e['sid']==98 and e['args'][0]==prop for e in group))
            self.assertTrue(any(e['sid']==145 and e['args'][:2]==[0,art] for e in group))

    def test_shared_wallet_and_recipes(self):
        source={x['row']:x for x in self.s['offers']}
        for r in self.routes:
            known=set()
            instances={}
            loot=Counter()
            cash=0
            for n,x in enumerate(r['levels'][1:],1):
                cash+=x['credit']
                for e in r['ledger']:
                    if e['level']!=n:
                        continue
                    cash-=e['gold']
                    self.assertGreaterEqual(cash,0)
                    if e['kind']=='假设收集':
                        self.assertTrue(r['optional'])
                        loot[e['id']]+=2
                    if 'parts' in e:
                        self.assertEqual(e['gold'],sum(p['gold'] for p in e['parts'])+e.get('fee',0))
                        materials=Counter()
                        for p in e['parts']:
                            o=source[p['row']]
                            self.assertLessEqual(o['stage'],n)
                            self.assertEqual((o['item'],o['price']*p['count']),(p['item'],p['gold']))
                            materials[p['item']]+=p['count']
                        if 'recipe' in e:
                            rid=e['recipe']
                            recipe=self.data['recipes'][rid]
                            self.assertEqual(materials.pop(rid,0),int(rid not in known))
                            known.add(rid)
                            for uid in e['used']:
                                materials[instances.pop(uid)]+=1
                            for p in e['drops']:
                                materials[p['item']]+=p['count']
                                loot[p['item']]-=p['count']
                                self.assertGreaterEqual(loot[p['item']],0)
                            self.assertEqual(materials,Counter({p['id']:p['count'] for p in recipe['materials']}))
                            if recipe['kind']=='制作':
                                self.assertEqual(recipe['product'],e['id'])
                            else:
                                self.assertIn('足够',recipe['compatible'][instances[e['uid']]])
                    if e['kind'] in ('制作','购买','剧情'):
                        self.assertNotIn(e['uid'],instances)
                        instances[e['uid']]=e['id']
                self.assertEqual(cash,x['cash'])
                for model,u in x['party'].items():
                    slots=set()
                    for g in u['gear']:
                        entry=r['ledger'][g['index']]
                        self.assertEqual(entry['model'],model)
                        gear=self.data['gear'][instances[entry['uid']]]
                        self.assertTrue(0<gear['limits'][model]<=n)
                        self.assertNotIn(gear['slot'],slots)
                        slots.add(gear['slot'])

    def test_party_access_and_point_conservation(self):
        for r in self.routes:
            self.assertEqual(r['join'],{'101':1,'103':2,'106':11,'105':36})
            self.assertEqual(len(r['levels']),100)
            for n,x in enumerate(r['levels'][1:],1):
                self.assertEqual(set(x['party']),{k for k,v in r['join'].items() if v<=n})
                for k,u in x['party'].items():
                    first=max(2,r['join'][k])
                    self.assertEqual(u['spirit']+sum(self.data['skills'][i]['points'] for i in u['books']),
                                     0 if n<first else 5+n-first)
                    self.assertEqual(len(u['books']),len(set(u['books'])))
                    spent=sum(e['points'] for e in r['ledger'] if e['kind']=='感悟' and e['model']==k and e['level']<=n)
                    self.assertEqual(u['available']+spent,min(12,n//5))
                arts={a['id'] for a in x['party']['101']['arts']}
                for id,level in ((5501,7),(5502,14),(5504,39),(5506,55)):
                    self.assertEqual(id in arts,n>=level)

    def test_conditioned_enchantment_and_checkpoint(self):
        self.assertEqual([r['levels'][55]['party']['101']['stats']['wu'] for r in self.routes[:3]],
                         [789,913,1189])
        high,extra=self.routes[2:]
        self.assertEqual(high['levels'][:56],extra['levels'][:56])
        self.assertFalse(any(e['kind']=='注灵' for e in high['ledger']))
        self.assertEqual([(e['id'],e['gold']) for e in extra['ledger'] if e['kind']=='注灵'],[(8051,1180)])
        self.assertEqual([(e['level'],e['gold']) for e in high['ledger'] if e['id']==3524],[(56,25510),(60,21730)])
