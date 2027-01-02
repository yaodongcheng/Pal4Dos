# Local data checks run independently of story chapters.
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from p4_reference import DATABASE, eligibility, report, trace


class ReferenceRules(unittest.TestCase):
    def test_reference_graph(self):
        nodes = {1: dict(links=[['P2', 2], ['P3', 2]]),
                 2: dict(links=[['附加', 1], ['P2', 3]])}
        self.assertEqual(trace(nodes, 1), dict(root=1, nodes=[1, 2],
                         issues=['循环引用 1', '缺失效果 3']))

    def test_constraints(self):
        r = dict(categories=[1], need=2, kind='锻冶')
        e = dict(type=1, potential=0, capacity=1)
        self.assertIsNone(eligibility(e, r))
        e['potential'] = 1
        self.assertIn('风险', eligibility(e, r))
        e['potential'] = 2
        self.assertEqual(eligibility(e, r), '潜力足够')
        r['kind'] = '注灵'
        self.assertIsNone(eligibility(e, r))
        e['capacity'] = 2
        self.assertEqual(eligibility(e, r), '灵蕴足够')
        e['type'] = 0
        self.assertIsNone(eligibility(e, r))


@unittest.skipUnless(DATABASE.is_file() and (ROOT/'OpenPAL4/tools/portable/game_database_reader.py').is_file(),
                     'Requires the local database and portable reader')
class OriginalData(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = report()

    def test_coverage(self):
        s = self.d['summary']
        self.assertEqual([s[k] for k in ('levels','gear','enemies','formula','effects','potential','capacity')],
                         [396,188,126,32,700,122,94])
        self.assertEqual(s['recipes'], {'制作':54,'锻冶':44,'注灵':52})
        self.assertEqual(s['skills'], {'主角':55,'敌人':184,'其他':121,'废除':1})
        self.assertEqual(s['issues'], {5746:['7746 P1 超出概率区间','缺失效果 7778']})
        self.assertFalse(self.d['skills'][5746]['owners'])
        self.assertEqual(self.d['foes'][2599]['base']['hp'], 999999)

    def test_callback_and_action(self):
        actions = self.d['comparison']['actions']
        self.assertEqual(set(actions), {str(i) for i,r in self.d['skills'].items()
                                       if i!=5500 and r['group'] in ('主角','敌人')})
        for i,root,k in [(5501,7401,2), (5504,7404,1.2)]:
            self.assertEqual(self.d['skills'][i]['root'],root)
            self.assertEqual(self.d['effects'][root]['fn'],9117)
            self.assertAlmostEqual(self.d['effects'][root]['coefficient'],k)
        self.assertEqual((actions['5504']['k'],actions['5504']['beats']), (3,5))
        self.assertEqual(self.d['skills'][5501]['prop'],3103)

    def test_status_and_dependencies(self):
        arts,fx = self.d['skills'], self.d['effects']
        self.assertEqual(arts[5013]['nodes'],[7513,7556])
        self.assertEqual((fx[7556]['duration'],fx[7556]['status']), (9,19))
        self.assertAlmostEqual(fx[7556]['args'][4],.2)
        self.assertEqual(arts[5505]['nodes'],[7405,7428,7446])
        self.assertEqual([fx[i]['args'][4] for i in (7428,7446)], [1,-.5])
        self.assertIn(7445,fx[arts[5523]['root']]['remove'])
        self.assertNotIn(7445,arts[5523]['nodes'])
        self.assertEqual(fx[7000]['links'],[['P2',17079]])
        self.assertIn(['P4',17011],fx[17079]['links'])
        self.assertIn(17011,self.d['recipes'][8051]['nodes'])
        self.assertNotIn('coefficient',fx[17011])

    def test_recipe_cross_index(self):
        gear,recipes = self.d['gear'], self.d['recipes']
        sword = gear[3524]
        self.assertEqual((sword['potential'],sword['capacity'],sword['madeBy']),(4,3,[8112]))
        self.assertEqual([(m['id'],m['count']) for m in recipes[8112]['materials']],
                         [(3522,1),(3149,3),(3137,3),(3169,5)])
        self.assertEqual(recipes[8000]['fields'], {'PAA_PHYSICAL_ADD':20})
        self.assertEqual(recipes[8003]['fields'], {'PAA_PHYSICAL_ADD':110})
        self.assertIn('风险',sword['recipes'][8004])
        self.assertFalse(gear[3503]['recipes'])
        node = self.d['effects'][recipes[8163]['root']]
        self.assertEqual(node['args'][3],48)
        self.assertAlmostEqual(node['args'][4],.3)
        for i,r in recipes.items():
            if r['kind']=='制作':
                self.assertIn(i,gear[r['product']]['madeBy'])
            else:
                self.assertTrue(r['compatible'])
                for j,reason in r['compatible'].items():
                    self.assertEqual(gear[j]['recipes'][i],reason)

    def test_comparison(self):
        c = self.d['comparison']
        self.assertEqual([(r['wu'],r['referenceCore'],r['tactical']) for r in c['example']],
                         [(110,200,185),(140,260,235),(168,316,282)])
        self.assertEqual(c['bounds']['101'][55]['wu'],dict(value=1314,gear=655,ids=[3524,3688]))
        for model,levels in c['bounds'].items():
            self.assertEqual(len(levels),100)
            for i,limits in enumerate(levels[1:],1):
                for k,row in limits.items():
                    items = [self.d['gear'][j] for j in row['ids']]
                    self.assertEqual(len({e['slot'] for e in items}),len(items))
                    self.assertTrue(all(0<e['limits'][model]<=i for e in items))
                    self.assertEqual(self.d['heroes'][model]['levels'][i]['base'][k]+sum(e['stats'][k] for e in items),row['value'])
