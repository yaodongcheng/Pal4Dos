import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import pal4_csb as csb
import pal4_csb_trace as trace


class CsbReaderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = csb.load_csb(ROOT / "input/story/script/script.csb")
        cls.q01 = csb.load_csb(ROOT / "input/story/script/Q01.csb")

    def test_module_shapes_match_the_original_runtime_inventory(self):
        self.assertEqual(len(self.script["functions"]), 1)
        self.assertEqual(len(self.script["strings"]), 5)
        self.assertEqual(sum(len(f["instructions"]) for f in self.script["functions"]), 97)
        self.assertEqual(len(self.q01["functions"]), 31)
        self.assertEqual(len(self.q01["strings"]), 923)
        self.assertEqual(sum(len(f["instructions"]) for f in self.q01["functions"]), 32363)

    def test_every_original_csb_parses_to_exact_end(self):
        files = sorted((ROOT / "input/story/script").glob("*.csb"))
        self.assertGreaterEqual(len(files), 37)
        for path in files:
            module = csb.load_csb(path)
            self.assertEqual(module["size"], path.stat().st_size, path.name)
            self.assertGreaterEqual(len(module["functions"]), 1, path.name)

    def test_opcode_table_is_angel_script_2_2(self):
        self.assertEqual(len(csb.OPCODE_SIZES), 123)
        self.assertEqual(csb.OPCODE_SIZES[97], 8)  # CALLSYS carries 4 operand bytes
        self.assertEqual(csb.OPCODE_SIZES[108], 4)  # SUSPEND has no operand
        self.assertEqual(csb.OPCODE_SIZES[90], 6)  # STR carries a 2-byte pool index
        with self.assertRaises(csb.CsbError):
            csb.read_csb(b"bad")

    def test_newgame_trace_has_the_two_original_videos_before_q01(self):
        result = trace.linear_calls(self.script, "NewGame", {})
        self.assertEqual(len(result.calls), 8)
        self.assertEqual([c.name for c in result.calls], [
            "giFlashOutBlack", "giScriptMusicPause", "giPlayMovie", "giPlayMovie",
            "giOpenMovieFlag", "giNewGame", "giScriptMusicResume", "giArenaLoad"])
        self.assertEqual([c.args[0] for c in result.calls if c.name == "giPlayMovie"],
                         ["1A.bik", "Pal4A.bik"])
        self.assertEqual(result.calls[-1].args, ["Q01", "N01", "", True])
        self.assertEqual(result.globals[0], 10100)
        self.assertEqual(result.script_calls, [])

    def test_q01_opening_trace_is_complete_and_keeps_repeated_lines(self):
        result = trace.linear_calls(self.q01, "func2001", {0: 10100})
        self.assertEqual(len(result.calls), 164)
        self.assertEqual(result.globals[0], 10201)
        talks = [c for c in result.calls if c.name == "giTalk"]
        self.assertEqual(len(talks), 25)
        self.assertEqual([int(c.args[1]) for c in talks], list(range(40001, 40026)))
        self.assertEqual(talks[0].args[0], "小山猪：哦咿～哦咿～")
        self.assertEqual(result.calls[0].name, "giScriptMusicPlay")
        self.assertEqual(result.calls[0].args, ["P23", 2, 0.0, 2.5])
        self.assertEqual(result.calls[4].name, "giPlayerLock")
        self.assertEqual(result.calls[5].args, [7.0, 7.0, -22.0])
        self.assertEqual(result.calls[10].args, [0, "J08", -1, True])
        self.assertEqual([c.args for c in result.calls
                          if c.name == "giAddPlayerEquip"],
                         [[0, 3586], [0, 3501]])

    def test_new_scene_initializer_path_at_current_story(self):
        init = trace.linear_calls(self.q01, "Q01_Q01_init", {0: 10201})
        self.assertEqual([(c.name, c.args) for c in init.calls], [
            ("giSetObjectVisible", ["entrance0", False]),
            ("giSetObjectVisible", ["entrance2", True]),
            ("giSetObjectVisible", ["entrance2", False]),
            ("giArenaReadyRestore", []),
        ])
        # The 10100 branch enters func2001 via an internal CALL; the reader
        # stops at CALL rather than pretending to execute nested functions.
        probe = trace.Trace(self.q01, "Q01_N01_init", {0: 10100})
        self.assertEqual(probe.run(), "call")
        self.assertEqual(probe.script_calls[-1]["target"], 15)  # func2001
        self.assertEqual(probe.script_calls[-1]["offset"], 572)


if __name__ == "__main__":
    unittest.main()
