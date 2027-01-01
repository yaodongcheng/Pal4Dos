import json
import struct
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from build_battle import OUT, ACTORS

class AssetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data=json.loads((OUT/'battle-data.json').read_text(encoding='utf8'))

    def test_selected_clips_and_skin_order(self):
        self.assertEqual(len(ACTORS),10)
        for key in ACTORS:
            with (OUT/(key+'.glb')).open('rb') as f:
                f.seek(12)
                size,tag=struct.unpack('<I4s',f.read(8))
                self.assertEqual(tag,b'JSON')
                d=json.loads(f.read(size))
            self.assertEqual(set(self.data['events'][key]),{a['name'] for a in d['animations']})
            joints=d['skins'][0]['joints']
            parents={j:i for i,n in enumerate(d['nodes']) for j in n.get('children',[])}
            self.assertEqual(sum(parents[k] not in joints for k in joints),1)
            self.assertTrue(all(parents[k] not in joints or joints.index(parents[k])<i for i,k in enumerate(joints)))
            self.assertEqual(len(joints)*2,len(d['animations'][0]['channels']))

    def test_original_event_times_and_variant(self):
        marks=self.data['events']['101']['Z03']['marks']
        self.assertEqual(marks[0]['tag'],'ATK')
        self.assertAlmostEqual(marks[0]['t'],.37931,places=4)
        self.assertEqual(self.data['events']['101']['Z03']['params']['cg']['type'],'2')
        special=self.data['events']['101T01']['T01']['marks']
        self.assertEqual(special[0]['bind'],'hook_ef_pos')
        self.assertIn('wphide',[v['tag'] for v in special])

    def test_player_skill_bindings(self):
        catalog=json.loads((ROOT/'docs/HERO-SKILLS.json').read_text(encoding='utf8'))
        pairs=[]
        for entry in catalog['skills']:
            if entry['passive']:
                continue
            rig,clip=entry['preview']['clip'].split('~')
            for owner in entry['eligibleHeroes']:
                if entry['kind']=='Magic':
                    self.assertEqual(clip,'Z07')
                    rig=owner
                self.assertIn(clip,self.data['events'][rig],entry['name'])
                pairs.append((owner,entry['id']))
        self.assertEqual(len(set(pairs)),144)

    def test_weapon_geometry(self):
        self.assertEqual(set(self.data['weapons']),{'WL01','WM01','WT05','WT11'})
        for k,draws in self.data['weapons'].items():
            self.assertTrue((OUT/(k+'.png')).is_file())
            for mesh in draws:
                self.assertLess(max(mesh['indices']),len(mesh['xyz'])//3)
                self.assertEqual(len(mesh['uv'])*3,len(mesh['xyz'])*2)

    def test_battle_effect_timelines(self):
        plans=json.loads((OUT/'skill-plans.json').read_bytes())
        bank=json.loads((OUT/'skill-pack.json').read_bytes())
        self.assertEqual(len(plans),72)
        bosses={int(k):p for k,p in plans.items() if p['stunt'].get('boss')}
        original = {5742,5831,5744,5745,5833,5834,5837,5839,15100}
        receivers = {15086:'H_TM01_4',15087:'H_495_X01',13041:'H_XS013',13042:'H_XS015',
                     13043:'H_XS023',13044:'H_XS001',13045:'H_XS019',5832:'H_B19_X06.1'}
        self.assertEqual(set(bosses), original | set(receivers) | {5830})
        for num,p in bosses.items():
            model=p['stunt']['boss']
            prefix='H_'+model+'_'+p['clip']
            self.assertIn(p['clip'],self.data['events'][model])
            if num in original or num==5830:
                self.assertTrue(all(l['e']['name'].startswith(prefix) for l in p['layers']))
            if num!=15086:
                self.assertTrue(p['cues'])
            self.assertGreater(p['stunt']['release'],0)
            if num==5830:
                self.assertEqual(p['stunt']['mode'],'self')
                self.assertFalse(any(l['target'] for l in p['layers']))
            else:
                target=next(l for l in p['layers'] if l['target'])
                self.assertEqual(target['start'],p['stunt']['release'])
                if num in receivers:
                    self.assertEqual(target['e']['name'],receivers[num])
            self.assertLessEqual(p['stunt']['release'],min(p['hits']))
        self.assertEqual([round(t,2) for t in bosses[5833]['hits']],[9.8,10,10.2,10.4,11.5])
        for key,p in plans.items():
            self.assertTrue(p['hits'] and p['layers'],key)
            for layer in p['layers']:
                e=layer['e']
                for path in [e['asset'],*e['models'],*e['textures']]:
                    self.assertIn(path,bank.keys())
            for cue in p['cues']:
                self.assertLess(cue['at'],cue['end'])
                self.assertIn('sounds/'+cue['file']+'.js',bank.keys())
        sword=plans['5521']
        self.assertEqual(sword['clip'],'T06')
        self.assertEqual([round(t,2) for t in sword['hits']],[3.7,4.2])
        self.assertEqual([(l['e']['name'],l['target']) for l in sword['layers']],
                         [('H_TM06.1',False),('H_TM06.2',True)])
        self.assertTrue(any(c['at']<2.7 for c in sword['cues']))
        self.assertTrue(any(c['at']>=2.7 for c in sword['cues']))

    def test_m19_world_staging(self):
        import base64
        chapter=json.loads((OUT/'chapter.json').read_bytes())
        cues={c['sequence']:c for c in chapter['cues'].values()}
        self.assertEqual(len(cues),257)
        self.assertEqual(cues[46621]['fromCamera']['id'],'1/MC001/007')
        self.assertEqual(cues[46621]['camera']['id'],'1/MC001/008')
        self.assertEqual(set(cues[46656]['runs']),{'101','103','105'})
        self.assertEqual({m for m,p in cues[46659]['scriptPlaces'].items() if p[3]},{'B21','101'})
        for n,cue in cues.items():
            if n<46655: continue
            cast={m for m,p in cue['places'].items() if p[3]}
            expected={'101','103','105'}
            if n<46859: expected.add('B19')
            if n<46876: expected.add('B21')
            if 46792<=n<46855: expected.add('237')
            self.assertEqual(cast,expected,n)
            for m in cast:
                for other in cast:
                    if m>=other: continue
                    x,z=cue['places'][m][:2]
                    u,v=cue['places'][other][:2]
                    self.assertGreater((x-u)**2+(z-v)**2,35**2,(n,m,other))
        self.assertLess(cues[46659]['places']['B21'][0],900)
        self.assertIn('Jeffect010',cues[46792]['effects'])
        self.assertTrue(cues[46792]['places']['237'][3])
        self.assertFalse(cues[46855]['places']['237'][3])
        for code in ['M19World1','M19World2']:
            groups=json.loads((OUT/(code+'.json')).read_bytes())
            self.assertIn(code+'.json',chapter['files'])
            for g in groups.values():
                self.assertIn(g['tex'],chapter['files'])
                if g['lm']: self.assertIn(g['lm'],chapter['files'])
                n=len(base64.b64decode(g['p']))//12
                self.assertEqual(len(base64.b64decode(g['uv1'])),n*8)
                self.assertLess(max(memoryview(base64.b64decode(g['idx'])).cast('I')),n)

    def test_m19_hold_windows(self):
        cues=json.loads((OUT/'chapter.json').read_bytes())['cues']
        by_voice={c['sequence']:c for c in cues.values()}
        holds=[(m,k) for c in cues.values() for m,k,hold in c['actions'] if hold]
        self.assertEqual(len(holds),30)
        for model,clip in holds:
            marks=self.data['events'][model][clip]['marks']
            self.assertTrue(any(m['tag'].lower()=='hold' and m['t']>0 for m in marks),(model,clip))
        self.assertEqual(cues['145']['holds'],{'101':'C07'})
        self.assertEqual(cues['148']['holds'],{})
        self.assertEqual([n for n in range(46622,46627) if '101' in by_voice[n]['holds']],
                         [46623,46624,46625])
        self.assertTrue(all(by_voice[n]['holds'].get('B21')=='J04' for n in range(46757,46768)))
        # True boolean before the -1 flag, concurrent holds, and immediate unhold.
        self.assertEqual(by_voice[46768]['holds'],{'B19':'J01'})
        self.assertEqual(by_voice[46777]['holds'],{'B19':'J01','103':'C07'})
        self.assertNotIn('B21',by_voice[46791]['holds'])

    def test_original_chapter(self):
        chapter=json.loads((OUT/'chapter.json').read_bytes())
        self.assertEqual(chapter['troops'],[2574,2574,2573,2572])
        self.assertEqual([len(chapter['lines'][k]) for k in ('gate','after','summit','duel','finale')],[25,11,67,39,115])
        cues=chapter['cues']
        self.assertEqual(len(cues),257)
        self.assertEqual(sum(bool(c['voice']) for c in cues.values()),247)
        self.assertEqual(cues['13']['voice'],'46619')
        opening=[cues[str(row[0])] for row in chapter['lines']['gate'][:7]]
        self.assertEqual([c['places']['485Z'][3] for c in opening],[False]*5+[True,True])
        self.assertEqual(opening[6]['walk']['485Z'][:2],opening[5]['places']['485Z'][:2])
        self.assertAlmostEqual(opening[6]['places']['485Z'][0],12367.71,places=2)
        self.assertAlmostEqual(opening[6]['places']['485Z'][1],-14379.91,places=2)
        self.assertEqual(opening[6]['places']['485Z'][2],115)
        self.assertIn('C02',self.data['events']['485Z'])
        self.assertEqual(cues['13']['actions'],[['103','J02',True]])
        self.assertEqual(cues['17']['actions'],[['105','J13',False]])
        self.assertEqual(cues['13']['camera']['id'],'1/MC001/002')
        self.assertEqual(sum(len(c['actions']) for c in cues.values()),103)
        for scene in chapter['lines'].values():
            for idx,who,line in scene:
                cue=cues[str(idx)]
                if cue['voice']:
                    track=cue['voice']+'.mp3'
                    self.assertIn(track,chapter['files'])
                    self.assertGreater((OUT/track).stat().st_size,512)
                else:
                    self.assertFalse(line.strip('… '))
                for model,clip,hold in cue['actions']:
                    self.assertIn(clip,self.data['events'][model])
                self.assertGreater(cue['camera']['distance'],0)
            self.assertEqual([r[0] for r in scene],sorted(set(r[0] for r in scene)))
            self.assertTrue(all(speaker and text and '<colour' not in text for _,speaker,text in scene))
        for code in ['M19A','M19B','M19C']:
            groups=json.loads((OUT/(code+'.json')).read_bytes())
            for g in groups.values():
                self.assertLess(max(g['idx']),len(g['p'])//3)
                self.assertEqual(len(g['uv'])*3,2*len(g['p']))
                self.assertIn(g['tex'],chapter['files'])
                if g['lm']: self.assertIn(g['lm'],chapter['files'])
        for key in ['485Z','486Z','487Z','B20','B19','B21']:
            self.assertTrue({'Z01','X01','Z03','Z04'}.issubset(self.data['events'][key]),key)
        for k in ['p01-1','p28','p29','p30','p40','p47','p13','p53']:
            self.assertIn(k+'.mp3',chapter['files'])
            self.assertGreater((OUT/(k+'.mp3')).stat().st_size,100000)
