"""Sanity checks for the generated local HTML preview metadata."""

from __future__ import annotations

import json
import unittest
from pathlib import Path
from urllib.parse import unquote


ROOT = Path(__file__).resolve().parent.parent
PREVIEW = ROOT / "dist" / "preview"


@unittest.skipUnless((PREVIEW / "preview-data.json").is_file(), "HTML preview has not been built")
class PreviewBundleTests(unittest.TestCase):
    def test_built_bundle_contains_heroes_bosses_and_stunt_rigs(self) -> None:
        data = json.loads((PREVIEW / "preview-data.json").read_text(encoding="utf-8"))
        self.assertEqual(
            data["characterOrder"],
            ["101", "103", "106", "105", "B20", "B21", "B19", "B18", "B15", "B14"],
        )
        self.assertEqual(set(data["characters"]), set(data["characterOrder"]))
        groups = {group["id"]: group["members"] for group in data["characterGroups"]}
        self.assertEqual(groups["heroes"], ["101", "103", "106", "105"])
        self.assertEqual(groups["bosses"], ["B20", "B21", "B19", "B18", "B15", "B14"])
        expected_stats = {
            "101": (6944, 133, 127, 61),
            "103": (7502, 140, 34, 52),
            "106": (6746, 172, 40, 43),
            "105": (5076, 136, 21, 42),
            "B20": (5174, 152, 27, 8),
            "B21": (5174, 152, 27, 15),
            "B19": (4626, 128, 13, 14),
            "B18": (5934, 145, 21, 10),
            "B15": (5360, 150, 81, 7),
            "B14": (8084, 234, 191, 6),
        }
        for model, (triangles, joints, draws, animations) in expected_stats.items():
            character = data["characters"][model]
            self.assertEqual(character["stats"]["triangles"], triangles)
            self.assertEqual(character["stats"]["joints"], joints)
            self.assertEqual(character["stats"]["draws"], draws)
            self.assertEqual(len(character["animations"]), animations)
            self.assertEqual(character["stats"]["animations"], animations)
            self.assertGreaterEqual(len(character["textures"]), len(character["mainTextures"]))
            self.assertTrue(character["mainTextures"])
            self.assertTrue((PREVIEW / character["glb"]).is_file())
            assets = {model, *character.get("variants", {})}
            for variant_id, variant in character.get("variants", {}).items():
                self.assertTrue((PREVIEW / variant["glb"]).is_file(), variant_id)
                self.assertIn(variant_id, assets)
                self.assertEqual(variant["stats"]["animations"], 1)
            for animation in character["animations"]:
                self.assertIn(animation["asset"], assets, animation)
            for texture in character["textures"]:
                self.assertTrue((PREVIEW / unquote(texture["url"])).is_file(), texture["url"])

        cloud = data["characters"]["101"]
        self.assertEqual(
            set(cloud["variants"]), {"101T01", "101T02", "101T03", "101T04", "101T06"}
        )
        self.assertEqual(
            {animation["name"] for animation in cloud["animations"] if animation["asset"] != "101"},
            {"T01", "T02", "T03", "T04", "T06"},
        )
        self.assertEqual(len(cloud["stunts"]), 7)
        self.assertIsNone(cloud["stunts"][0]["animation"])
        self.assertEqual(
            [stunt["asset"] for stunt in cloud["stunts"] if stunt["animation"]],
            ["101T01", "101T02", "101T03", "101T04", "101", "101T06"],
        )
        self.assertIn("JQB1", cloud["mainTextures"])
        self.assertEqual(cloud["stats"]["keyframes"], 633516)
        self.assertEqual(data["characters"]["103"]["stunts"][0]["name"], "搜囊探宝")
        self.assertEqual(data["characters"]["106"]["stunts"][0]["name"], "沉水润心")
        self.assertEqual(data["characters"]["105"]["stunts"][0]["name"], "三才朝元")
        hero_stunts = [
            stunt
            for model in ("101", "103", "106", "105")
            for stunt in data["characters"][model]["stunts"]
        ]
        self.assertEqual(len(hero_stunts), 25)
        self.assertEqual(sum(bool(stunt["animation"]) for stunt in hero_stunts), 24)
        self.assertEqual(
            [(stunt["animation"], stunt["name"]) for stunt in data["characters"]["105"]["stunts"]],
            [
                ("T01", "三才朝元"),
                ("T03", "四方肃敛"),
                ("T06", "化相真如剑"),
                ("T05", "五灵归宗"),
                ("T04", "千方残光剑"),
                ("T02", "上清破云剑"),
            ],
        )
        for stunt in hero_stunts:
            if stunt["animation"]:
                owner = next(
                    model
                    for model in ("101", "103", "106", "105")
                    if stunt in data["characters"][model]["stunts"]
                )
                self.assertIn(stunt["asset"], {owner, *data["characters"][owner].get("variants", {})})
        self.assertEqual(data["characters"]["B15"]["defaultAnimation"], "Z01")

    def test_vendor_three_and_preview_entry_exist(self) -> None:
        required = [
            "index.html",
            "viewer.js",
            "viewer.css",
            "favicon.svg",
            "vendor/three/build/three.module.js",
            "vendor/three/build/three.core.js",
            "vendor/three/examples/jsm/loaders/GLTFLoader.js",
            "vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
            "vendor/three/examples/jsm/utils/SkeletonUtils.js",
            "vendor/three/examples/jsm/controls/OrbitControls.js",
        ]
        for name in required:
            self.assertTrue((PREVIEW / name).is_file(), name)


if __name__ == "__main__":
    unittest.main()
