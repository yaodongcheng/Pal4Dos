"""Read-only tests for the RenderWare DFF/ANM preview reader."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

from pal4_rw import load_actor_directory, parse_actor_dff, parse_original_anm  # noqa: E402


RAW_ACTOR_ROOT = ROOT / "input" / "original" / "PALActor"


@unittest.skipUnless((RAW_ACTOR_ROOT / "101" / "101.dff").is_file(), "extracted PALActor inputs unavailable")
class ActorReaderTests(unittest.TestCase):
    def test_101_matches_openpal4_geometry_totals(self) -> None:
        actor = parse_actor_dff((RAW_ACTOR_ROOT / "101" / "101.dff").read_bytes())
        self.assertEqual(len(actor.frame_parents), 134)
        self.assertEqual(len(actor.frame_locals), 134)
        self.assertEqual(len(actor.hierarchy), 133)
        self.assertEqual(len(actor.geometries), 131)
        self.assertEqual(len(actor.atomics), 131)
        self.assertEqual(len(actor.draws), 127)
        self.assertEqual(actor.visible_triangle_count(), 6944)
        self.assertEqual(sum(1 for geometry in actor.geometries if geometry.hidden_hook), 5)
        self.assertEqual(
            sorted({geometry.skin.bone_count for geometry in actor.geometries if geometry.skin}),
            [133],
        )

    def test_four_playable_models_have_expected_preview_totals(self) -> None:
        expected = {
            "101": (134, 133, 127, 6944),
            "103": (141, 140, 34, 7502),
            "105": (137, 136, 21, 5076),
            "106": (173, 172, 40, 6746),
        }
        for model, (frames, joints, draws, triangles) in expected.items():
            actor = parse_actor_dff((RAW_ACTOR_ROOT / model / f"{model}.dff").read_bytes())
            self.assertEqual(len(actor.frame_parents), frames, model)
            self.assertEqual(len(actor.hierarchy), joints, model)
            self.assertEqual(len(actor.draws), draws, model)
            self.assertEqual(actor.visible_triangle_count(), triangles, model)

    def test_101_bind_pose_reconstructs_identity_after_inverse_bind(self) -> None:
        actor = parse_actor_dff((RAW_ACTOR_ROOT / "101" / "101.dff").read_bytes())
        world: list[np.ndarray] = []
        for index, (parent, local_values) in enumerate(
            zip(actor.frame_parents, actor.frame_locals)
        ):
            local = np.asarray(local_values, dtype=np.float64).reshape((4, 4), order="F")
            world.append(local if parent < 0 else world[parent] @ local)
        skin = actor.geometries[0].skin
        self.assertIsNotNone(skin)
        assert skin is not None
        worst = 0.0
        for joint_index, frame_index in enumerate(actor.hierarchy):
            inverse = np.asarray(skin.inverse_bind[joint_index], dtype=np.float64).reshape((4, 4), order="F")
            residual = np.abs(world[frame_index] @ inverse - np.eye(4)).max()
            worst = max(worst, float(residual))
        self.assertLess(worst, 1e-3)

    def test_c01_animation_aligns_with_hanim_and_has_expected_duration(self) -> None:
        actor, clips = load_actor_directory(RAW_ACTOR_ROOT / "101", "101")
        self.assertEqual(len(clips), 56)
        self.assertTrue(all(len(clip.tracks) == len(actor.hierarchy) for clip in clips.values()))
        c01 = clips["C01"]
        self.assertEqual(len(c01.tracks), 133)
        self.assertAlmostEqual(c01.duration, 2.0, places=5)
        self.assertEqual(c01.key_count, 6515)
        self.assertEqual(c01.tracks[0][0].time, 0.0)
        self.assertAlmostEqual(c01.tracks[0][-1].time, 2.0, places=5)

    def test_sample_anm_data_is_not_mutated_by_sorting(self) -> None:
        clip = parse_original_anm((RAW_ACTOR_ROOT / "101" / "C01.anm").read_bytes(), "C01")
        self.assertTrue(all(track[0].time == 0 for track in clip.tracks))
        self.assertTrue(all(track[-1].time <= clip.duration + 0.001 for track in clip.tracks))
        for track in clip.tracks:
            for key in track:
                self.assertLess(abs(sum(value * value for value in key.rotation) - 1.0), 0.01)


if __name__ == "__main__":
    unittest.main()
