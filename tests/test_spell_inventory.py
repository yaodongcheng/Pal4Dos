"""Round-four spell-effect entry inventory checks."""

from __future__ import annotations

import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
INVENTORY = ROOT / "docs" / "SPELL-INVENTORY.json"


@unittest.skipUnless(INVENTORY.is_file(), "spell inventory has not been built")
class SpellInventoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(INVENTORY.read_text(encoding="utf-8"))

    def test_magic_and_stunt_target_effect_counts(self) -> None:
        data = self.data
        self.assertEqual(data["schema"], "pal4dos-spell-inventory-v1")
        self.assertEqual(data["magic"]["rows"], 143)
        target = data["magic"]["TARGET_EF"]
        self.assertEqual(target["nonempty"], 126)
        self.assertEqual(target["unique"], 45)
        self.assertEqual(target["resolved"], 126)
        self.assertEqual(target["missing"], [])
        self.assertEqual(data["magic"]["EFFECT"]["nonempty"], 0)
        self.assertEqual(len(data["magic"]["rows_data"]), 143)
        self.assertEqual(data["stunt"]["rows"], 218)
        target = data["stunt"]["TARGET_EF"]
        self.assertEqual((target["nonempty"], target["unique"], target["resolved"]), (121, 58, 120))
        self.assertEqual(target["missing"], ["H_483_X01"])
        self.assertEqual(data["stunt"]["ai_cmd_type_counts"]["3"], 24)
        self.assertEqual(data["stunt"]["ANIMATION"]["unique"], 11)
        self.assertEqual(data["skill"]["EF"]["nonempty"], 4)
        self.assertEqual(data["skill"]["EF"]["missing"], ["H_TY05_3"])
        self.assertEqual(data["skill"]["EF1"]["resolved"], 22)
        self.assertEqual(data["effect_script_files"], 599)
        plan = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.json").read_text(encoding="utf-8"))
        self.assertEqual((plan["effect_groups"], plan["object_count"], plan["task_count"]), (2, 9, 32))
        self.assertTrue((ROOT / "docs" / "SPELL-INVENTORY.md").is_file())
        graphs = json.loads((ROOT / "docs" / "EFFECT-GRAPH-INVENTORY.json").read_text(encoding="utf-8"))
        self.assertEqual(graphs["files"], 599)
        self.assertEqual(graphs["by_ext"], {"eft": 499, "hef": 100})
        self.assertEqual(graphs["errors"], [])
        self.assertEqual(graphs["nodes"], 94_130)
        self.assertEqual(graphs["timing_values"], 84_284)
        self.assertEqual(graphs["texture_refs"], 9_619)
        self.assertEqual(graphs["effect_object_labels"], {"nested": 1401, "external_eft": 0, "missing": 0})
        self.assertEqual(graphs["missing_textures"].get("未设置"), 2523)
        missing_copy = next(key for key in graphs["missing_textures"] if "113" in key)
        self.assertEqual(graphs["missing_textures"][missing_copy], 3)
        self.assertEqual(graphs["missing_texture_references"][missing_copy], ["H_B14_X02.eft", "H_XS011.eft", "H_XS018.eft"])
        schedule = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-SCHEDULE.json").read_text(encoding="utf-8"))
        self.assertEqual([(g["label"], g["frames"], g["seconds"]) for g in schedule["groups"]], [("H_TY01_2", 63, 1.05), ("H_TY01_2.1", 75, 1.25)])
        self.assertEqual(schedule["groups"][1]["rows"][1]["run_start"], 0.016667)
        self.assertEqual(schedule["groups"][1]["rows"][1]["finish"], 0.333333)
        self.assertTrue(all(row["final_phase"] == 4 for g in schedule["groups"] for row in g["rows"]))
        self.assertEqual(sum(len(g["rows"]) for g in schedule["groups"]), 32)
        vis = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-VISIBILITY.json").read_text(encoding="utf-8"))
        self.assertEqual(len(vis["windows"]), 7)
        self.assertEqual(vis["windows"][6]["candidate_visible_window"], [0.116667, 1.233333])
        self.assertEqual(vis["windows"][0]["candidate_visible_window"], [0.016667, 0.333333])
        snapshots = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-SNAPSHOTS.json").read_text(encoding="utf-8"))
        self.assertEqual(len(snapshots["samples"]), 11)
        at_02 = next(s for s in snapshots["samples"] if s["t"] == 0.2)
        self.assertEqual(at_02["visible_object_candidates"], [0, 1, 2, 3, 4, 5, 6])
        self.assertGreater(len(at_02["active_task_indices"]), 0)
        self.assertEqual(at_02["object_scale_xyz"][0], [2.85, 2.85, 0.1])
        self.assertEqual(at_02["object_scale_xyz"][3], [7.43332, 0.46667, 0.1])
        self.assertEqual(at_02["object_rgba_8bit"][0], [255, 13, 0, 154])
        self.assertEqual(at_02["object_rgba_8bit"][5], [255, 35, 30, 150])
        self.assertEqual(at_02["object_rotation_deg_where_sampled"][5], [90.0, 109.9998, 109.9998])
        self.assertIsNone(at_02["object_rotation_deg_where_sampled"][0])
        coverage = json.loads((ROOT / "docs" / "EFFECT-SCHEDULE-COVERAGE.json").read_text(encoding="utf-8"))
        self.assertEqual((coverage["effect_groups"], coverage["finite"], coverage["unbounded_negative_expect"], coverage["other_failures"]), (1919, 1255, 664, 0))
        spell_cov = json.loads((ROOT / "docs" / "SPELL-SCHEDULE-COVERAGE.json").read_text(encoding="utf-8"))
        self.assertEqual(spell_cov["groups"]["magic"]["totals"], {"effect_groups": 366, "finite": 273, "unbounded_negative_expect": 93, "targets": 45, "targets_with_unbounded": 9, "targets_all_finite": 36})
        self.assertEqual(spell_cov["groups"]["stunt"]["totals"], {"effect_groups": 301, "finite": 245, "unbounded_negative_expect": 56, "targets": 57, "targets_with_unbounded": 3, "targets_all_finite": 54})
        actions = json.loads((ROOT / "docs" / "ACTION-METADATA-INVENTORY.json").read_text(encoding="utf-8"))
        self.assertEqual((actions["amf_files"], actions["amd_files"], actions["bindings"], actions["resolved_effect"]), (624, 131, 178, 178))
        self.assertEqual(actions["unresolved_effect_strings"], {})
        self.assertEqual(actions["nameless_bind_occurrences"], 1)
        self.assertEqual(data["similar_file_candidates"]["H_483_X01"], ["H_483_X01.1.eft"])
        self.assertEqual(data["similar_file_candidates"]["H_TY05_3"], [])
        summary = json.loads((ROOT / "docs" / "EFFECT-PLANS-SUMMARY.json").read_text(encoding="utf-8"))
        self.assertEqual((summary["files"], summary["files_with_effect_groups"], summary["effect_groups"], summary["object_entries"], summary["tasks"], summary["task_list_param_length_mismatches"]), (599, 499, 1919, 10488, 29379, 0))
        self.assertEqual(summary["task_classes"]["ShowobjTask"], 8173)
        joined = json.loads((ROOT / "docs" / "SPELL-EFFECT-JOIN.json").read_text(encoding="utf-8"))
        self.assertEqual((joined["groups"]["magic"]["unique_targets"], joined["groups"]["magic"]["found"]), (45, 45))
        self.assertEqual((joined["groups"]["stunt"]["unique_targets"], joined["groups"]["stunt"]["found"]), (58, 57))
        self.assertEqual(joined["groups"]["stunt"]["missing"], ["H_483_X01"])
        self.assertEqual(joined["groups"]["magic"]["texture_refs"], 1906)
        self.assertEqual(joined["groups"]["magic"]["missing_textures"], {"未设置": 369, "HY\\113 拷贝.png": 3})
        self.assertEqual(joined["groups"]["stunt"]["texture_refs"], 1641)
        self.assertEqual(joined["groups"]["stunt"]["missing_textures"], {"未设置": 273})


if __name__ == "__main__":
    unittest.main()
