"""Checks for the original-asset reader and the extracted raw inputs.

The archive tests use the local legally supplied game installation and skip
when that directory is unavailable.  No original asset bytes are committed to
the repository.
"""

from __future__ import annotations

import hashlib
import os
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import extract_pal4_assets as extractor  # noqa: E402
import pal4_cpk  # noqa: E402
from pal4_cpk import CpkArchive, CpkError  # noqa: E402


GAMEDATA = Path(
    os.environ.get(
        "PAL4_GAMEDATA",
        r"E:\SteamLibrary\steamapps\common\Chinese Paladin 4\gamedata",
    )
)
HAS_GAMEDATA = (GAMEDATA / "PALActor.cpk").is_file()


class LzoDecoderTests(unittest.TestCase):
    def test_pure_python_decoder_matches_fixed_lzo1x_vector(self) -> None:
        packed = bytes.fromhex(
            "001e50616c34446f73206163746f722065787472616374696f6e20746573743a20"
            "303132333435363738396162636465663020fb3c000001646566303132333435363738"
            "39616263646566110000"
        )
        expected = b"Pal4Dos actor extraction test: " + b"0123456789abcdef" * 20
        decoder = getattr(pal4_cpk, "_lzo1x_decompress")
        self.assertEqual(decoder(packed, len(expected)), expected)

    def test_pure_python_decoder_rejects_short_output(self) -> None:
        packed = bytes.fromhex("001e50616c34")
        with self.assertRaises(CpkError):
            pal4_cpk._lzo1x_decompress(packed, 100)


@unittest.skipUnless(HAS_GAMEDATA, "PAL4 gamedata is not available on this machine")
class ArchiveReaderTests(unittest.TestCase):
    def test_selected_archive_counts(self) -> None:
        expected = {
            "PALActor.cpk": (302, 4157),
            "palweapon.cpk": (70, 291),
            "MatFX.cpk": (4, 25),
            "database.cpk": (0, 3),
            "Effect.cpk": (60, 1098),
        }
        for name, (directories, files) in expected.items():
            archive = CpkArchive(GAMEDATA / name)
            self.assertEqual((len(archive.directories), len(archive.files)), (directories, files), name)

    def test_find_and_read_original_101_model(self) -> None:
        archive = CpkArchive(GAMEDATA / "PALActor.cpk")
        entry = archive.find(r"101\101.dff")
        self.assertIsNotNone(entry)
        assert entry is not None
        self.assertEqual(entry.codec, 2)
        self.assertEqual(entry.decoded_bytes, 1_639_965)
        data = archive.read(entry)
        self.assertEqual(len(data), entry.decoded_bytes)
        self.assertEqual(
            hashlib.sha256(data).hexdigest(),
            "37e1f12207419c063ba48a779c54caaafdbff5a402e80603bbed32ab54f55dc6",
        )
        # RenderWare clump chunk: type 0x10, payload size + 12-byte header == file size.
        self.assertEqual(int.from_bytes(data[0:4], "little"), 0x10)
        self.assertEqual(int.from_bytes(data[4:8], "little") + 12, len(data))

    def test_raw_and_compressed_codecs(self) -> None:
        archive = CpkArchive(GAMEDATA / "PALActor.cpk")
        raw_entry = archive.find(r"102T06\102T06.dff")
        compressed_entry = archive.find(r"101\101.dff")
        self.assertIsNotNone(raw_entry)
        self.assertIsNotNone(compressed_entry)
        assert raw_entry is not None and compressed_entry is not None
        self.assertEqual(raw_entry.codec, 1)
        self.assertEqual(compressed_entry.codec, 2)
        raw_data = archive.read(raw_entry)
        self.assertEqual(len(raw_data), raw_entry.decoded_bytes)
        self.assertEqual(int.from_bytes(raw_data[0:4], "little"), 0x10)
        self.assertEqual(len(archive.read(compressed_entry)), compressed_entry.decoded_bytes)

    def test_unsupported_hash_lookup_returns_none(self) -> None:
        archive = CpkArchive(GAMEDATA / "PALActor.cpk")
        self.assertIsNone(archive.find(r"101\not-a-real-member.dff"))


@unittest.skipUnless(HAS_GAMEDATA, "PAL4 gamedata is not available on this machine")
class ExtractedInputTests(unittest.TestCase):
    def test_manifest_matches_extracted_files(self) -> None:
        manifest = extractor.DEFAULT_OUTPUT / "manifest.json"
        if not manifest.is_file():
            self.skipTest("run tools/extract_pal4_assets.py first")
        self.assertEqual(extractor.check(extractor.DEFAULT_OUTPUT, GAMEDATA), 0)


if __name__ == "__main__":
    unittest.main()
