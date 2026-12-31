"""Checks for the round-one full scene/world extraction inventory."""

from __future__ import annotations

import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
SCENE_ROOT = ROOT / "input" / "scene-original"
INVENTORY = ROOT / "docs" / "SCENE-INVENTORY.json"


@unittest.skipUnless(
    INVENTORY.is_file() and (SCENE_ROOT / "core" / "manifest.json").is_file(),
    "scene inventory has not been built",
)
class SceneInventoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(INVENTORY.read_text(encoding="utf-8"))

    def test_all_scene_archives_were_extracted_and_counted(self) -> None:
        data = self.data
        self.assertEqual(data["schema"], "pal4dos-scene-inventory-v1")
        self.assertEqual(data["totals"]["archives"], 76)
        self.assertEqual(data["totals"]["files"], 16_605)
        self.assertEqual(data["totals"]["directories"], 931)
        self.assertEqual(data["totals"]["decoded_bytes"], 2_166_985_195)
        self.assertEqual(data["totals"]["source_bytes"], 1_140_156_634)
        self.assertEqual(
            {key: group["files"] for key, group in data["groups"].items()},
            {"core": 3408, "world": 12005, "combatworld": 1192},
        )
        for label in ("core", "world", "combatworld"):
            manifest = json.loads(
                (SCENE_ROOT / label / "manifest.json").read_text(encoding="utf-8")
            )
            self.assertEqual(manifest["totals"]["files"], data["groups"][label]["files"])
            self.assertEqual(len(manifest["archives"]), data["groups"][label]["archives"])
            self.assertTrue(all(archive["sha256"] for archive in manifest["archives"]))

    def test_scenedata_and_world_scene_coverage(self) -> None:
        data = self.data
        scenedata = data["scenedata"]
        self.assertEqual(scenedata["groups"], 34)
        self.assertEqual(scenedata["scene_directories"], 328)
        self.assertEqual(scenedata["files"], 1958)
        self.assertEqual(scenedata["coverage"]["has_floor"], 226)
        self.assertEqual(scenedata["coverage"]["has_wall"], 225)
        self.assertEqual(scenedata["coverage"]["has_evf"], 286)
        self.assertEqual(scenedata["coverage"]["has_gob"], 271)
        self.assertEqual(scenedata["coverage"]["has_npc"], 195)
        self.assertEqual(scenedata["coverage"]["has_pathway"], 123)
        self.assertEqual(scenedata["coverage"]["has_monsters"], 104)
        self.assertEqual(scenedata["cameras"], 286)
        self.assertEqual(data["world"]["scene_directories"], 213)
        self.assertEqual(data["world"]["matched_scenedata_directories"], 213)
        self.assertEqual(len(data["world"]["scenedata_directories_without_same_named_world_dir"]), 115)
        self.assertEqual(data["world"]["files_by_extension"]["bsp"], 214)
        self.assertEqual(data["combatworld"]["scene_directories"], 39)
        self.assertEqual(data["combatworld"]["files_by_extension"]["bsp"], 40)

    def test_database_crosswalk_differences_are_recorded_not_hidden(self) -> None:
        database = self.data["database"]
        self.assertEqual(database["scene_rows"], 291)
        self.assertEqual(len(database["scene_rows_without_scenedata_directory"]), 7)
        self.assertEqual(len(database["scenedata_directories_without_scene_row"]), 44)
        self.assertEqual(database["combat_scene_rows"], 58)
        self.assertEqual(database["combat_scene_targets"], 37)
        self.assertEqual(
            database["combatworld_directories_without_combat_scene_row"], ["m03b", "m19c"]
        )
        self.assertEqual(database["combat_targets_without_combatworld_directory"], [])
        self.assertTrue((ROOT / "docs" / "SCENE-INVENTORY.md").is_file())
        data = self.data
        self.assertEqual(data["scope"].split(";")[0], "all scene-related archives extracted to input/scene-original")
        self.assertTrue(any("inventory only" in item for item in [data["scope"]]))
        objects = json.loads((ROOT / "docs" / "SCENE-OBJECTS.json").read_text(encoding="utf-8"))
        self.assertEqual((objects["files"], objects["records"]), (271, 3874))
        self.assertEqual(objects["by_type"]["8"], 1329)
        self.assertEqual(objects["by_type"]["0"], 350)
        self.assertEqual(objects["records"], 3874)
        self.assertEqual(objects["schema"], "pal4dos-gob-records-v1")
        self.assertGreater(objects["xml_nodes"], 3874)
        cam_npc = json.loads((ROOT / "docs" / "SCENE-CAM-NPCS.json").read_text(encoding="utf-8"))
        self.assertEqual(cam_npc["cameras"]["files"], 286)
        self.assertEqual(cam_npc["cameras"]["files_ok"], 284)
        self.assertEqual(cam_npc["cameras"]["records"], 2364)
        self.assertEqual(len(cam_npc["cameras"]["errors"]), 2)
        self.assertEqual(cam_npc["npcs"], {"files": 195, "records": 1054, "scenes_with_npcs": 183})
        paths = json.loads((ROOT / "docs" / "SCENE-PATHWAYS.json").read_text(encoding="utf-8"))
        self.assertEqual((paths["files"], paths["records"], paths["points"], paths["empty_marker_records"]), (123, 1018, 2893, 0))
        events = json.loads((ROOT / "docs" / "SCENE-EVENTS.json").read_text(encoding="utf-8"))
        self.assertEqual((events["files"], events["files_ok"], events["records"], events["property_rows"]), (287, 287, 1419, 9455))
        self.assertEqual(events["clumps"], 1419)
        self.assertEqual(events["errors"], [])
        self.assertEqual(events["effect_types"]["1"], 801)
        monsters = json.loads((ROOT / "docs" / "SCENE-MONSTERS.json").read_text(encoding="utf-8"))
        self.assertEqual((monsters["files"], monsters["records"], monsters["value_words"]), (104, 768, 1876))
        self.assertEqual(monsters["unique_resources"], 95)
        matrix = json.loads((ROOT / "docs" / "SCENE-MATRIX.json").read_text(encoding="utf-8"))
        self.assertEqual(matrix["scene_count"], 328)
        self.assertEqual(sum(r["world_bsp"] is not None for r in matrix["rows"]), 213)
        self.assertEqual(sum(r["gobs"] for r in matrix["rows"]), 3874)
        self.assertEqual(sum(r["npcs"] for r in matrix["rows"]), 1054)
        self.assertEqual(sum(r["events"] for r in matrix["rows"]), 1419)
        self.assertEqual(sum(r["monsters"] for r in matrix["rows"]), 768)
        self.assertEqual(sum(r["paths"] for r in matrix["rows"]), 1018)
        self.assertEqual(sum(r["world_parent_candidate"] is not None for r in matrix["rows"]), 113)
        self.assertEqual(
            sorted(f"{r['group']}/{r['scene']}" for r in matrix["rows"] if r["world_bsp"] is None and r["world_parent_candidate"] is None),
            ["Q07/N01", "Q09/N04"],
        )
        collision = json.loads((ROOT / "docs" / "SCENE-COLLISION.json").read_text(encoding="utf-8"))
        self.assertEqual(collision["by_kind"]["floor"], {"files": 227, "triangles": 230768, "geometries": 227})
        self.assertEqual(collision["by_kind"]["wall"], {"files": 226, "triangles": 214638, "geometries": 226})
        self.assertEqual(collision["errors"], [])


if __name__ == "__main__":
    unittest.main()
