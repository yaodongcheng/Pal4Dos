"""Validation of the round-two full BSP header and sector-count scan."""

from __future__ import annotations

import json
import struct
from collections import defaultdict
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pal4_bsp  # noqa: E402


@unittest.skipUnless(
    (ROOT / "input" / "scene-original" / "world" / "q01" / "Q01" / "Q01.bsp").is_file(),
    "scene archives have not been extracted",
)
class BspHeaderTests(unittest.TestCase):
    def test_m01_every_triangle_matches_its_source_sector(self) -> None:
        data = (pal4_bsp.SCENE_ROOT / "combatworld/m01/M01/M01.bsp").read_bytes()
        mesh = pal4_bsp.read_mesh(data)
        # Decode each corner directly, without the material remap used by read_mesh.
        expected = defaultdict(list)
        stack = [c for c in pal4_bsp._children(data, 12, len(data)) if c[0] in (9, 10)]
        while stack:
            kind, start, end = stack.pop()
            parts = pal4_bsp._children(data, start, end)
            if kind == 10:
                stack.extend(reversed([c for c in parts if c[0] in (9, 10)]))
                continue
            _, begin, stop = pal4_bsp._first(parts, 1)
            base, count, vertices = struct.unpack_from("<III", data, begin)
            for a, b, c, mat in struct.iter_unpack("<4H", data[stop-count*8:stop]):
                for idx in (a, b, c):
                    self.assertLess(idx, vertices)
                    expected[base + mat].append(struct.unpack_from("<3f", data, begin + 44 + idx*12))
        self.assertEqual(len(expected), len(mesh["materials"]))
        self.assertEqual(mesh["triangles"], 3041)
        for mat, group in zip(sorted(expected), mesh["materials"]):
            self.assertEqual([group["positions"][i] for i in group["indices"]], expected[mat])
            self.assertEqual(len(group["colors"]), len(group["positions"]))

    def test_q01_known_world_matches_openpal4_recorded_counts(self) -> None:
        data = pal4_bsp.summarize(
            (ROOT / "input" / "scene-original" / "world" / "q01" / "Q01" / "Q01.bsp").read_bytes()
        )
        self.assertEqual(data["planes"], 83)
        self.assertEqual(data["sectors"], 84)
        self.assertEqual(data["triangles"], 19_764)
        self.assertEqual(data["vertices"], 29_365)
        self.assertEqual(data["flags"], 1073873113)
        self.assertEqual(data["max_depth"], 16)
        self.assertEqual(data["uv_layers"], 2)
        self.assertEqual(data["fallback_layouts"], 0)
        self.assertEqual(data["validated_sector_bytes"], 1_218_948)
        self.assertEqual(len(data["material_texture_names"]), 33)
        self.assertIn("s01b", data["material_texture_names"])

    def test_all_bsp_counts_are_internally_consistent(self) -> None:
        data = json.loads((ROOT / "docs" / "BSP-INVENTORY.json").read_text(encoding="utf-8"))
        self.assertEqual(data["schema"], "pal4dos-bsp-inventory-v1")
        self.assertEqual(data["bsp_count"], 254)
        self.assertEqual(data["by_group"], {"world": 214, "combatworld": 40})
        self.assertEqual(data["totals"]["triangles"], 3_232_906)
        self.assertEqual(data["totals"]["vertices"], 5_139_949)
        self.assertEqual(data["totals"]["planes"], 9_090)
        self.assertEqual(data["totals"]["sectors"], 9_344)
        self.assertEqual(data["totals"]["materials"], 33_843)
        self.assertEqual(data["texture_layers"], {"2": 250, "1": 4})
        self.assertEqual(data["min_triangles"]["path"], "combatworld/m07d/M07D/M07D_floor.bsp")
        self.assertEqual(data["min_triangles"]["triangles"], 48)
        self.assertEqual(data["max_triangles"]["path"], "world/m19/1/1.bsp")
        self.assertEqual(data["max_triangles"]["triangles"], 128_233)
        self.assertEqual(sum(record["validated_sector_bytes"] for record in data["records"]), 210_020_208)
        self.assertTrue(all(record["fallback_layouts"] == 0 for record in data["records"]))
        self.assertEqual(sum(record["uv_layers"] == 2 for record in data["records"]), 250)
        self.assertEqual(data["unique_material_texture_names"], 2_980)
        self.assertTrue(all(record["material_texture_names"] for record in data["records"]))
        coverage = json.loads((ROOT / "docs" / "BSP-TEXTURE-COVERAGE.json").read_text(encoding="utf-8"))
        self.assertEqual((coverage["per_bsp_unique_name_entries"], coverage["resolved"], coverage["missing"]), (7113, 7098, 15))
        self.assertEqual(coverage["distinct_missing_names"], 13)
        self.assertEqual(len(coverage["missing_records"]), 11)
        geometry = json.loads((ROOT / "docs" / "BSP-GEOMETRY.json").read_text(encoding="utf-8"))
        self.assertEqual((geometry["bsp_count"], geometry["triangles"], geometry["grouped_vertices"], geometry["material_groups"]), (254, 3_232_906, data["totals"]["vertices"], 33_843))
        self.assertEqual(geometry["errors"], [])
        self.assertEqual(
            (geometry["uv0_group_arrays_checked"], geometry["uv0_length_mismatches"], geometry["uv0_nonfinite_groups"], geometry["uv0_all_zero_groups"]),
            (33_843, 0, 23, 123),
        )
        self.assertEqual(
            (geometry["uv1_group_arrays_checked"], geometry["uv1_length_mismatches"], geometry["uv1_nonfinite_groups"], geometry["uv1_all_zero_groups"]),
            (33_843, 0, 0, 3_343),
        )
        check = json.loads((ROOT / "docs" / "SCENE-BROWSER-CHECK.json").read_text(encoding="utf-8"))
        self.assertEqual((check["options"], check["loadedSequentially"], check["failed"], check["consoleErrors"]), (254, 254, 0, 0))
        self.assertEqual((check["textureMappedGroups"], check["textureUnmappedGroups"], check["textureFiles"]), (33554, 289, 7087))
        self.assertEqual((check["lightmapMappedGroups"], check["lightmapFiles"]), (29251, 883))
        lighting = json.loads((ROOT / "docs" / "BSP-LIGHTING.json").read_text(encoding="utf-8"))
        self.assertEqual((lighting["files"], lighting["world"], lighting["combatworld"], lighting["invalid"]), (249, 210, 39, 0))
        lightmaps = json.loads((ROOT / "docs" / "BSP-LIGHTMAPS.json").read_text(encoding="utf-8"))
        self.assertEqual((lightmaps["bps_with_lightmap_names"], lightmaps["per_bsp_name_entries"], lightmaps["resolved_same_directory"], lightmaps["distinct_missing_names"]), (250, 971, 883, 20))
        self.assertEqual(len(lightmaps["elsewhere_any_scene"]), 6)
        self.assertEqual(sum(bool(v) for v in coverage["elsewhere"].values()), 12)
        self.assertEqual([k for k, v in coverage["elsewhere"].items() if not v][:1], ["101_3"])
        self.assertEqual(len(coverage["actor_candidates"]["101_3"]), 13)
        self.assertTrue(all(record["triangles"] > 0 for record in data["records"]))
        self.assertTrue(all(record["sectors"] > 0 for record in data["records"]))

    def test_truncated_bsp_is_rejected(self) -> None:
        path = ROOT / "input" / "scene-original" / "world" / "q01" / "Q01" / "Q01.bsp"
        data = path.read_bytes()
        with self.assertRaises(pal4_bsp.BspError):
            pal4_bsp.summarize(data[:1000])

    def test_q01_mesh_groups_hold_real_vertices_and_indices(self) -> None:
        mesh = pal4_bsp.read_mesh(
            (ROOT / "input" / "scene-original" / "world" / "q01" / "Q01" / "Q01.bsp").read_bytes()
        )
        self.assertEqual(mesh["triangles"], 19_764)
        self.assertEqual(len(mesh["materials"]), 139)
        self.assertEqual(sum(len(group["indices"]) // 3 for group in mesh["materials"]), 19_764)
        self.assertEqual(sum(len(group["positions"]) for group in mesh["materials"]), 29_365)
        self.assertIn("s01b", {group["texture"] for group in mesh["materials"]})
        self.assertTrue(all(len(group["uvs"]) == len(group["positions"]) for group in mesh["materials"]))
        self.assertEqual(sum(any(u != 0 or v != 0 for u, v in group["uvs"]) for group in mesh["materials"]), 138)


if __name__ == "__main__":
    unittest.main()
