"""Structure checks for the preview-only DFF/ANM to GLB converter."""

from __future__ import annotations

import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

from pal4_glb import decompose_frame_matrix, export_actor_glb, _quaternion_to_matrix  # noqa: E402
from pal4_rw import parse_actor_dff, parse_original_anm  # noqa: E402


RAW_ACTOR_ROOT = ROOT / "input" / "original" / "PALActor"


class TrsTests(unittest.TestCase):
    def test_identity_and_rotation_decompose_to_gltf_convention(self) -> None:
        translation, rotation, scale = decompose_frame_matrix(
            [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
        )
        self.assertEqual(translation, [0.0, 0.0, 0.0])
        self.assertEqual(rotation, [0.0, 0.0, 0.0, 1.0])
        self.assertEqual(scale, [1.0, 1.0, 1.0])


@unittest.skipUnless((RAW_ACTOR_ROOT / "101" / "101.dff").is_file(), "extracted PALActor inputs unavailable")
class GlbExportTests(unittest.TestCase):
    def test_sheared_rest_and_absolute_anm(self):
        for model, index, clip in [('310',27,'C01'),('324',43,'C01'),('413',26,'Z01')]:
            with self.subTest(model=model), tempfile.TemporaryDirectory() as directory:
                folder = RAW_ACTOR_ROOT / model
                actor = parse_actor_dff((folder / f'{model}.dff').read_bytes())
                anm = parse_original_anm((folder / f'{clip}.anm').read_bytes(), clip)
                output = Path(directory) / f'{model}.glb'
                export_actor_glb(model, folder, output, animation_names=[clip])
                raw = output.read_bytes()
                size, = struct.unpack_from('<I', raw, 12)
                doc = json.loads(raw[20:20+size])
                nodes = doc['nodes']
                helper, = [i for i,n in enumerate(nodes) if n.get('extras',{}).get('pal4AnmRest')]
                self.assertEqual(nodes[helper]['children'], [index])
                self.assertIn(helper, nodes[actor.frame_parents[index]]['children'])
                self.assertEqual(doc['skins'][0]['joints'], list(actor.hierarchy))

                def matrix(node):
                    m = np.eye(4)
                    m[:3,:3] = _quaternion_to_matrix(node['rotation']) * node.get('scale', [1,1,1])
                    m[:3,3] = node.get('translation', [0,0,0])
                    return m

                np.testing.assert_allclose(matrix(nodes[helper]) @ matrix(nodes[index]),
                    np.array(actor.frame_locals[index]).reshape(4,4).T, atol=1e-7, rtol=0)
                animation, = doc['animations']
                def channel(node, path):
                    record, = [c for c in animation['channels'] if c['target']==dict(node=node,path=path)]
                    sampler = animation['samplers'][record['sampler']]
                    accessor = doc['accessors'][sampler['output']]
                    view = doc['bufferViews'][accessor['bufferView']]
                    offset = 28 + size + view['byteOffset'] + accessor.get('byteOffset',0)
                    return np.frombuffer(raw, '<f4', view['byteLength']//4, offset).reshape(accessor['count'],-1)

                for path, expected in [('translation',[0,0,0]),('rotation',[0,0,0,1]),('scale',[1,1,1])]:
                    np.testing.assert_array_equal(channel(helper, path), [expected])
                keys = anm.tracks[actor.hierarchy.index(index)]
                np.testing.assert_allclose(channel(index,'translation'), [k.translation for k in keys], atol=1e-6)
                rotations = np.array([k.rotation for k in keys])
                rotations /= np.linalg.norm(rotations,axis=1,keepdims=True)
                np.testing.assert_allclose(channel(index,'rotation'), rotations, atol=1e-6)

    def test_export_101_glb_structure(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "101.glb"
            stats = export_actor_glb("101", RAW_ACTOR_ROOT / "101", output)
            data = output.read_bytes()
            magic, version, total_length = struct.unpack_from("<4sII", data, 0)
            self.assertEqual((magic, version, total_length), (b"glTF", 2, len(data)))
            json_length, json_type = struct.unpack_from("<II", data, 12)
            self.assertEqual(json_type, 0x4E4F534A)
            document = json.loads(data[20 : 20 + json_length])
            bin_header = 20 + json_length
            bin_length, bin_type = struct.unpack_from("<II", data, bin_header)
            self.assertEqual(bin_type, 0x004E4942)
            self.assertEqual(bin_header + 8 + bin_length, len(data))
            self.assertEqual(document["asset"]["version"], "2.0")

            self.assertEqual(stats.frame_count, 134)
            self.assertEqual(stats.joint_count, 133)
            self.assertEqual(stats.geometry_count, 126)
            self.assertEqual(stats.draw_group_count, 127)
            self.assertEqual(stats.triangle_count, 6944)
            self.assertEqual(stats.animation_count, 56)
            self.assertEqual(stats.keyframe_count, 502815)
            self.assertEqual(len(document["meshes"]), 126)
            self.assertEqual(len(document["skins"]), 1)
            self.assertEqual(len(document["skins"][0]["joints"]), 133)
            self.assertEqual(len(document["animations"]), 56)
            self.assertEqual(len(document["textures"]), 5)
            self.assertEqual(len(document["materials"]), 5)
            self.assertEqual(document["animations"][0]["name"], "C01")

            primitive_triangles = 0
            for mesh in document["meshes"]:
                for primitive in mesh["primitives"]:
                    accessor = document["accessors"][primitive["indices"]]
                    self.assertEqual(accessor["type"], "SCALAR")
                    primitive_triangles += accessor["count"] // 3
            self.assertEqual(primitive_triangles, 6944)

            positions = [
                accessor
                for accessor in document["accessors"]
                if "min" in accessor and accessor["type"] == "VEC3" and "max" in accessor
            ]
            self.assertTrue(any("min" in accessor for accessor in positions))
            # Every buffer view is in range of the decoded binary payload.
            for view in document["bufferViews"]:
                self.assertLessEqual(view["byteOffset"] + view["byteLength"], bin_length)

    def test_small_shear_rest_frames_are_declared_and_handled(self) -> None:
        for model in ("103", "B18"):
            actor = parse_actor_dff((RAW_ACTOR_ROOT / model / f"{model}.dff").read_bytes())
            for local_values in actor.frame_locals:
                translation, rotation, scale = decompose_frame_matrix(local_values)
                self.assertEqual(len(translation), 3)
                self.assertEqual(len(rotation), 4)
                self.assertEqual(len(scale), 3)
                self.assertLess(abs(float(np.linalg.norm(rotation)) - 1.0), 1e-5)


if __name__ == "__main__":
    unittest.main()
