import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import q01_opening as q


class Q01OpeningDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.steps = q.make_steps()
        cls.cameras = q.load_cameras()
        cls.scenes = {name: q.read_scene_meta(name) for name in q.SCENE_MAP}
        cls.npcs = {name: meta["npcs"] for name, meta in cls.scenes.items()}
        cls.state = q.initial_state()
        cls.rows = []
        cls.cues = {}
        for index, step in enumerate(cls.steps):
            if step["name"] == "giTalk":
                raw, voice = step["args"]
                who, text = q.clean_line(raw)
                cls.rows.append([voice, who, text])
                cls.cues[voice] = dict(step=index, sequence=len(cls.rows),
                    **q.snapshot(cls.state, cls.npcs))
            q.apply_state(cls.state, step, cls.cameras, cls.npcs)
            for child in step.get("entered", []):
                q.apply_state(cls.state, child, cls.cameras, cls.npcs)
        cls.final = q.snapshot(cls.state, cls.npcs)

    def test_steps_keep_original_source_offsets_and_order(self):
        self.assertEqual(len(self.steps), 177)
        sources = [s["source"] for s in self.steps]
        self.assertEqual(sources[0], "script.csb/NewGame")
        self.assertEqual(sources[-1], "Q01.csb/Q01_N01_init")
        self.assertEqual(sum(s["source"] == "Q01.csb/func2001" for s in self.steps), 164)
        load = next(s for s in self.steps if s["name"] == "giArenaLoad" and s["args"][1] == "Q01")
        self.assertEqual([c["args"] for c in self.steps if c['source']=='Q01.csb/Q01_Q01_init'], [
            ["entrance0", False], ["entrance2", True], ["entrance2", False], []])
        self.assertEqual(load["offset"], 8964)

    def test_twentyfive_lines_are_ordered_unique_calls_with_real_voices(self):
        self.assertEqual(len(self.rows), 25)
        self.assertEqual([r[0] for r in self.rows], [str(v) for v in range(40001, 40026)])
        self.assertEqual(self.rows[0][1:], ["小山猪", "哦咿～哦咿～"])
        self.assertEqual(self.rows[1][1:], ["云天河", "爹，孩儿知错了……"])
        self.assertEqual(self.rows[-1][1:], ["云天河",
            "（呵呵，八成是小山猪的叫声把它引来了，早上梦见吃烤全猪果然是好兆头～）"])
        self.assertNotIn("<", "".join(r[2] for r in self.rows))
        missing = {v for v, c in self.cues.items() if not (q.DEFAULT_GAMEDATA / "PALSound" / (v + ".mp3")).is_file()}
        self.assertEqual(missing, q.MISSING_VOICE_EXPECTED)
        self.assertEqual(len(missing), 6)
        self.assertTrue(all((q.DEFAULT_GAMEDATA / "PALSound" / (v + ".mp3")).is_file()
                            for v in self.cues if v not in missing))

    def test_cues_carry_scene_actor_camera_and_motion_snapshots(self):
        first, last = self.cues["40001"], self.cues["40025"]
        self.assertEqual(first["scene"], "N01")
        self.assertEqual(last["scene"], "Q01")
        self.assertEqual(first["camera"]["id"], "N01/MC001/002")
        self.assertEqual(first["places"]["101"], [7.0, -22.0, 180.0, True, 7.0])
        self.assertEqual(first["motion"], {"clip": "J08", "mode": -1, "hold": True})
        self.assertEqual(last["camera"]["id"], "Q01/MC002/003")
        self.assertEqual(last["places"]["101"], [-670.0, -465.0, 252.0, True, 53.0])
        self.assertEqual(last["motion"], {"clip": "J16", "mode": 1, "hold": False})
        self.assertEqual(self.cues["40004"]["cameraPlay"]["duration"], 20.0)
        self.assertEqual(self.cues["40014"]["cameraPlay"]["time"], 3.5)
        self.assertEqual(self.cues["40014"]["cameraPlay"]["duration"], 9.5)
        self.assertNotIn("236", self.cues["40021"]["places"])
        self.assertEqual(self.cues["40022"]["places"]["408"][3], False)

    def test_event_ends_at_story_10201_and_returns_control(self):
        self.assertEqual(self.final["story"], 10201)
        self.assertEqual(self.final["scene"], "Q01")
        self.assertEqual(self.final["places"]["101"], [-579.0, -421.0, 174.0, True, 56.0])
        self.assertEqual(self.final["places"]["408"][3], False)
        self.assertEqual(self.final["objects"], {
            "entrance0": False, "entrance2": False, "entrance1": True,
            "title01": True, "Jeffect001": False})
        # The resumed Q01_N01_init return acknowledgement is the last call.
        self.assertEqual(self.steps[-1]["name"], "giArenaReadyRestore")
        self.assertEqual(self.final["story"], 10201)


if __name__ == "__main__":
    unittest.main()
