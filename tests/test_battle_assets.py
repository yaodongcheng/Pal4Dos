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

    def test_weapon_geometry(self):
        self.assertEqual(set(self.data['weapons']),{'WL01','WM01','WT05','WT11'})
        for k,draws in self.data['weapons'].items():
            self.assertTrue((OUT/(k+'.png')).is_file())
            for mesh in draws:
                self.assertLess(max(mesh['indices']),len(mesh['xyz'])//3)
                self.assertEqual(len(mesh['uv'])*3,len(mesh['xyz'])*2)
