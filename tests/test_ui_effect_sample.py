"""Checks for the local ui.cpk extraction and 101 飞羽箭 resource sample."""

from __future__ import annotations

import json
import unittest
from collections import Counter
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parent.parent
UI_RAW = ROOT / "input" / "ui-original"
UI_ROOT = UI_RAW / "ui"
EFFECT_ROOT = ROOT / "input" / "original" / "Effect"
SAMPLE = ROOT / "dist" / "ui-effect-sample"


@unittest.skipUnless((SAMPLE / "data.json").is_file(), "UI/effect sample has not been built")
class UiEffectSampleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads((SAMPLE / "data.json").read_text(encoding="utf-8"))
        cls.ui_manifest = json.loads((UI_RAW / "manifest.json").read_text(encoding="utf-8"))

    def test_ui_archive_extracted_with_full_manifest(self) -> None:
        archive = self.ui_manifest["archives"][0]
        self.assertEqual(archive["name"], "ui.cpk")
        self.assertEqual(archive["bytes"], 92_405_369)
        self.assertEqual(
            archive["sha256"],
            "a81ae971616af98dd8550100bc9607fd2f4238a097f2ea1db55f24754bee7522",
        )
        self.assertEqual(archive["index_records"], 547)
        self.assertEqual(archive["directories"], 33)
        self.assertEqual(archive["files"], 514)
        self.assertEqual(archive["decoded_bytes"], 95_054_475)
        self.assertEqual(len(self.ui_manifest["files"]), 514)
        self.assertEqual(
            Counter(Path(item["path"]).suffix.lower().lstrip(".") for item in self.ui_manifest["files"])["png"],
            268,
        )
        for item in self.ui_manifest["files"]:
            path = UI_ROOT / item["path"].removeprefix("ui/")
            self.assertTrue(path.is_file(), item["path"])
            self.assertEqual(path.stat().st_size, item["bytes"], item["path"])
        for relative in (
            "layouts/CombatActionConsoleWindow.xml",
            "layouts/CombatStuntSelectWindow.xml",
            "imagesets/gy0.png",
            "imagesets/jingquedianji0.png",
            "imagesets/gy_0.imageset",
            "sequence_images/tianhe.seqimage",
        ):
            self.assertTrue((UI_ROOT / relative).is_file(), relative)
        self.assertTrue((UI_ROOT / "layouts" / "CombatStuntSelectWindow.xml").read_text(encoding="utf-8").find("EditDescription") >= 0)

    def test_flying_arrow_uses_original_skillattack_icon_and_stunt_row(self) -> None:
        data = self.data
        self.assertEqual(data["schema"], "pal4dos-ui-effect-sample-v1")
        self.assertEqual(data["ui_archive"]["files"], 514)
        stunt = data["stunt"]
        self.assertEqual(stunt["id"], 5501)
        self.assertEqual(stunt["name"], "飞羽箭")
        self.assertEqual(stunt["owner"], "101")
        self.assertEqual(stunt["ai_cmd_type"], 0)
        self.assertEqual(stunt["icon"], "skillattack")
        self.assertEqual(stunt["animation"], "T01")
        self.assertEqual(stunt["consumed_rage"], 10)
        self.assertEqual(stunt["target_effect"], "H_TY01_2")
        self.assertEqual(stunt["target_bind"], "hook_ef_pos")
        self.assertEqual(stunt["description"], "疾箭去势如虹，有破云之势。消耗10点气。")
        mapping = data["stunt_mapping"]
        self.assertEqual(len(mapping["rows"]), 25)
        self.assertEqual(
            mapping["icon_counts"],
            {"skillattack": 14, "skillbuff": 9, "skillcure": 1, "skipped": 1},
        )
        self.assertEqual(mapping["target_effect_count"], 18)
        self.assertEqual(mapping["target_effect_resolved"], 18)
        self.assertEqual(mapping["target_effect_missing"], [])
        self.assertEqual(next(row for row in mapping["rows"] if row["id"] == 5500)["icon"], None)
        self.assertEqual(next(row for row in mapping["rows"] if row["id"] == 5513)["icon"], "skillcure")
        self.assertEqual(next(row for row in mapping["rows"] if row["id"] == 5519)["icon"], "skillattack")
        visual = data["action_console"]
        self.assertEqual(visual["panel"]["size"], [180, 173])
        self.assertEqual(
            [button["name"] for button in visual["buttons"]],
            ["BtnArticle", "BtnAttack", "BtnFlee", "BtnDefend", "BtnMagic", "BtnStunt"],
        )
        self.assertEqual(
            next(button for button in visual["buttons"] if button["name"] == "BtnStunt")["normal"],
            "set:jingquedianji0 image:jineng1",
        )
        for asset in ("icon_skillattack.png", "icon_skillcure.png", "icon_skillbuff.png"):
            self.assertTrue((SAMPLE / "assets" / asset).is_file(), asset)
        self.assertTrue((SAMPLE / "index.html").is_file())
        html = (SAMPLE / "index.html").read_text(encoding="utf-8")
        self.assertIn("飞羽箭", html)
        self.assertIn("data:image/png;base64,", html)
        self.assertNotIn('src="assets/', html)
        self.assertIn("data:audio/", html)
        self.assertIn("<details open>", html)
        with Image.open(SAMPLE / "assets" / "action_console_normal.png") as image:
            self.assertEqual(image.size, (180, 173))
            self.assertEqual(image.mode, "RGBA")
        self.assertNotEqual(
            (SAMPLE / "assets" / "action_console_normal.png").read_bytes(),
            (SAMPLE / "assets" / "action_console_stunt_highlight.png").read_bytes(),
        )

    def test_effect_dependencies_and_decoded_texture_assets(self) -> None:
        effect = self.data["effect"]
        self.assertEqual(effect["id"], "H_TY01_2")
        self.assertEqual(effect["bytes"], 22_135)
        self.assertEqual(effect["node_count"], 98)
        self.assertEqual(effect["task_counts"]["PlayEffectTask"], 1)
        self.assertEqual(effect["task_counts"]["MessageTask"], 1)
        self.assertEqual(effect["message_tasks"], ["ATK"])
        self.assertEqual(effect["nested_effects"], ["H_TY01_2.1"])
        self.assertEqual(len(effect["textures"]), 7)
        self.assertEqual(len(effect["unique_texture_files"]), 6)
        self.assertEqual(len(set(row["asset"] for row in effect["textures"])), 7)
        for row in effect["textures"]:
            self.assertTrue(row["resolved"].lower().endswith(".dds"), row)
            source = EFFECT_ROOT / row["resolved"]
            self.assertTrue(source.is_file(), source)
            self.assertTrue((SAMPLE / row["asset"]).is_file(), row["asset"])
        self.assertEqual(len(effect["sounds"]), 1)
        sound = effect["sounds"][0]
        self.assertEqual(sound["requested"], "WE100.wav")
        self.assertTrue(sound["exists_in_installed_gamedata"])
        self.assertEqual(sound["bytes"], 19_424)
        self.assertTrue((SAMPLE / "assets" / "WE100.wav").is_file())
        for row in effect["textures"]:
            with Image.open(SAMPLE / row["asset"]) as image:
                self.assertEqual(image.size, (row["width"], row["height"]))
        self.assertTrue((SAMPLE / "assets" / "effect_tex_01.png").is_file())
        self.assertIn("原始贴图", (SAMPLE / "index.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
