"""Read RST-format CPK archives from the original *Chinese Paladin 4* data.

This is a small, read-only port of OpenPAL4's portable package reader:

* ``game/core/resources/package.cpp`` (index, member ranges, codecs)
* ``game/core/resources/package_tea.cpp`` (table and member decryption)
* ``game/core/resources/package_archive_index.cpp`` (hash lookup helpers)
* ``game/third_party/minilzo-2.09/minilzo.c`` (LZO1X decompression)

The input is never modified.  Only standard-library modules are required;
the optional ``python-lzo`` package accelerates LZO1X decompression.
"""

from __future__ import annotations

import struct
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO, Iterator

try:  # optional accelerator; the pure-Python decoder below is the fallback
    import lzo as _lzo_accelerator  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - depends on the local environment
    _lzo_accelerator = None


class CpkError(ValueError):
    """Raised when an archive or member breaks the reader's format rules."""


_MASK = 0xFFFFFFFF
_DELTA = 0x9E3779B9
_TEA_KEY = struct.unpack("<4I", b"Vampire.C.J at S")
_TABLE_BYTES = 0x100000
_TEA_BLOCK_BYTES = 4096
_TABLE_START = 128
_TABLE_CAPACITY_LIMIT = 32768
_NAME_LIMIT = 324
_MAGIC = 0x1A545352  # b"RST\\x1a" read as a little-endian uint32


@dataclass(frozen=True)
class CpkEntry:
    """One active file or directory in an RST package."""

    index: int
    archive: str
    directory: bool
    hash: int
    parent_hash: int
    flags: int
    offset: int
    packed_bytes: int
    decoded_bytes: int
    encryption: int
    codec: int
    component_bytes: tuple[bytes, ...]
    component_names: tuple[str, ...]
    member_bytes: bytes
    output_path: str
    member: str


def _mix(previous: int, following: int, summary: int, index: int, selector: int) -> int:
    """OpenPAL4 PackageTea::Mix, with uint32 wraparound at every step."""
    left = (((previous >> 5) ^ ((following << 2) & _MASK)) + (
        (following >> 3) ^ ((previous << 4) & _MASK)
    )) & _MASK
    right = ((summary ^ following) + (_TEA_KEY[(index & 3) ^ selector] ^ previous)) & _MASK
    return left ^ right


def _decrypt_words(words: list[int]) -> None:
    """In-place corrected block TEA decryption, matching PackageTea::DecryptWords."""
    count = len(words)
    if count < 2:
        raise CpkError("encrypted member has fewer than two 32-bit words")
    rounds = 6 + 52 // count
    summary = (rounds * _DELTA) & _MASK
    following = words[0]
    while rounds:
        selector = (summary >> 2) & 3
        for index in range(count - 1, 0, -1):
            following = (words[index] - _mix(words[index - 1], following, summary, index, selector)) & _MASK
            words[index] = following
        following = (words[0] - _mix(words[count - 1], following, summary, 0, selector)) & _MASK
        words[0] = following
        summary = (summary - _DELTA) & _MASK
        rounds -= 1


def decrypt_bytes(data: bytes) -> bytes:
    """Decrypt a member body after LZO decoding. Trailing <4 bytes stay unchanged."""
    count = len(data) // 4
    if count < 2:
        raise CpkError("encrypted member has fewer than two 32-bit words")
    words = list(struct.unpack_from(f"<{count}I", data, 0))
    _decrypt_words(words)
    return struct.pack(f"<{count}I", *words) + data[count * 4 :]


def _decrypt_archive_table(table: bytearray) -> None:
    """Decrypt the first and last 4096-byte regions of the 1 MiB index buffer."""
    if len(table) != _TABLE_BYTES:
        raise CpkError("archive index buffer must be exactly 1 MiB")
    for offset in (0, _TABLE_BYTES - _TEA_BLOCK_BYTES - 1):
        words = list(struct.unpack_from("<1024I", table, offset))
        _decrypt_words(words)
        struct.pack_into("<1024I", table, offset, *words)


def _lzo1x_decompress(data: bytes, output_size: int) -> bytes:
    """LZO1X safe-decompression port of miniLZO 2.09's loop (no dict variant).

    The bounds checks mirror the safe decoder's intent: never write beyond the
    declared decoded size and never read beyond the packed bytes.
    """
    view = memoryview(data)
    input_size = len(view)
    if input_size == 0:
        raise CpkError("empty LZO member")
    if output_size < 0:
        raise CpkError("negative LZO output size")
    output = bytearray(output_size)
    ip = 0
    op = 0

    def copy_literals(length: int) -> None:
        nonlocal ip, op
        if length < 0 or ip + length > input_size or op + length > output_size:
            raise CpkError("LZO literal overrun")
        output[op : op + length] = view[ip : ip + length]
        ip += length
        op += length

    def copy_match(distance: int, length: int) -> None:
        nonlocal op
        start = op - distance
        if distance <= 0 or start < 0 or op + length > output_size:
            raise CpkError("LZO match overrun")
        if distance >= length:
            output[op : op + length] = output[start : start + length]
        else:
            block = bytes(output[start:op])
            repetitions = (length + distance - 1) // distance
            output[op : op + length] = (block * repetitions)[:length]
        op += length

    def next_control() -> int:
        nonlocal ip
        if ip >= input_size:
            raise CpkError("LZO input overrun")
        value = view[ip]
        ip += 1
        return value

    control: int | None
    first = view[0]
    if first > 17:
        control = first - 17
        ip = 1
        copy_literals(control)
        if control < 4:
            # The first 1-3 bytes are a literal run attached to a match.
            control = next_control()
        else:
            # first_literal_run
            control = next_control()
            if control < 16:
                distance = 0x801 + (control >> 2) + (view[ip] << 2)
                ip += 1
                copy_match(distance, 3)
                literals = view[ip - 2] & 3
                if literals:
                    copy_literals(literals)
                    control = next_control()
                else:
                    control = None
    else:
        control = None

    while True:
        if control is None:
            control = next_control()
            if control < 16:
                length = control
                if length == 0:
                    while view[ip] == 0:
                        length += 255
                        ip += 1
                    length += 15 + view[ip]
                    ip += 1
                copy_literals(length + 3)
                control = next_control()
                if control < 16:
                    # first_literal_run
                    distance = 0x801 + (control >> 2) + (view[ip] << 2)
                    ip += 1
                    copy_match(distance, 3)
                    literals = view[ip - 2] & 3
                    if literals == 0:
                        control = None
                        continue
                    copy_literals(literals)
                    control = next_control()

        # match / copy_match
        assert control is not None
        while True:
            if control < 16:
                distance = 0x801 + (control >> 2) + (view[ip] << 2)
                ip += 1
                copy_match(distance, 2)
            elif control < 32:
                base = (control & 8) << 11
                length = control & 7
                if length == 0:
                    while view[ip] == 0:
                        length += 255
                        ip += 1
                    length += 7 + view[ip]
                    ip += 1
                low = (view[ip] >> 2) + (view[ip + 1] << 6)
                ip += 2
                if base == 0 and low == 0:
                    if ip != input_size or op != output_size:
                        raise CpkError(
                            f"LZO EOF mismatch: input {ip}/{input_size}, output {op}/{output_size}"
                        )
                    return bytes(output)
                copy_match(base + low + 0x4000, length + 2)
            elif control < 64:
                length = control & 31
                if length == 0:
                    while view[ip] == 0:
                        length += 255
                        ip += 1
                    length += 31 + view[ip]
                    ip += 1
                distance = 1 + (view[ip] >> 2) + (view[ip + 1] << 6)
                ip += 2
                copy_match(distance, length + 2)
            else:
                distance = 1 + ((control >> 2) & 7) + (view[ip] << 3)
                ip += 1
                copy_match(distance, (control >> 5) + 1)

            literals = view[ip - 2] & 3
            if literals == 0:
                control = None
                break
            copy_literals(literals)
            control = next_control()


def lzo1x_decompress(data: bytes, expected_size: int) -> bytes:
    """Decode one CPK codec-2 member and verify the declared decoded size."""
    if _lzo_accelerator is not None:
        try:
            decoded = _lzo_accelerator.decompress(data, False, expected_size, algorithm="LZO1X")
        except Exception as error:  # python-lzo raises its own error type
            raise CpkError(f"LZO1X decompression failed: {error}") from error
        decoded = bytes(decoded)
    else:
        decoded = _lzo1x_decompress(data, expected_size)
    if len(decoded) != expected_size:
        raise CpkError(
            f"LZO1X decoded {len(decoded)} bytes, expected {expected_size}"
        )
    return decoded


_CRC_TABLE: list[int] = []


def _make_crc_table() -> list[int]:
    table: list[int] = []
    for index in range(256):
        value = (index << 24) & _MASK
        for _ in range(8):
            value = ((value << 1) & _MASK) ^ (0x04C11DB7 if value & 0x80000000 else 0)
        table.append(value)
    return table


def _name_crc(name: bytes) -> int:
    """PackageNameCrc::Compute. Names must already be lowercase ASCII."""
    if not name:
        return 0
    global _CRC_TABLE
    if not _CRC_TABLE:
        _CRC_TABLE = _make_crc_table()
    prefix = 0
    cursor = 0
    for index in range(4):
        if cursor >= len(name) or name[cursor] == 0:
            break
        prefix |= name[cursor] << (24 - index * 8)
        cursor += 1
    value = (~prefix) & _MASK
    while cursor < len(name) and name[cursor] != 0:
        value = _CRC_TABLE[value >> 24] ^ ((((value << 8) & _MASK) | name[cursor]) & _MASK)
        cursor += 1
    return (~value) & _MASK


def _decode_name(raw: bytes) -> str:
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        try:
            return raw.decode("gb18030")
        except UnicodeDecodeError as error:
            raise CpkError(f"cannot decode archive name: {raw!r}") from error


_INVALID_WINDOWS_CHARS = set('<>:"/\\|?*')


def _check_component(name: str) -> None:
    if not name or name in {".", ".."}:
        raise CpkError(f"unsafe archive path component: {name!r}")
    if any(ord(char) < 32 or char in _INVALID_WINDOWS_CHARS for char in name):
        raise CpkError(f"unsupported archive path component: {name!r}")
    if name.rstrip(" .") != name:
        raise CpkError(f"archive path component ends with dot or space: {name!r}")


class CpkArchive:
    """Read-only view over one original RST CPK archive."""

    def __init__(self, path: str | Path) -> None:
        self.path = Path(path)
        if not self.path.is_file():
            raise FileNotFoundError(self.path)
        self.size = self.path.stat().st_size
        with self.path.open("rb") as stream:
            header = stream.read(128)
            if len(header) != 128:
                raise CpkError("truncated archive header")
            (magic,) = struct.unpack_from("<I", header, 0)
            if magic != _MAGIC:
                raise CpkError(f"not an RST CPK archive: {self.path}")
            self.capacity, self.count = struct.unpack_from("<II", header, 16)
            # OpenPAL4 reads the 32-bit count at header offset 32.  The copy at
            # offset 16 is the declared capacity/table size in the retail files.
            if self.capacity > _TABLE_CAPACITY_LIMIT or self.count > self.capacity:
                raise CpkError("invalid archive index capacity/count")
            table_bytes = self.capacity * 32
            if table_bytes > _TABLE_BYTES:
                raise CpkError("archive index exceeds 1 MiB")
            if _TABLE_START + table_bytes > self.size:
                raise CpkError("truncated archive index")
            stream.seek(_TABLE_START)
            raw_table = stream.read(table_bytes)
            if len(raw_table) != table_bytes:
                raise CpkError("truncated archive index")
        self._table = bytearray(_TABLE_BYTES)
        self._table[:table_bytes] = raw_table
        _decrypt_archive_table(self._table)
        self._parse_entries()

    def _parse_entries(self) -> None:
        self._records: list[tuple[int, int, int, int, int, int, int, int, bytes]] = []
        previous = 0
        with self.path.open("rb") as stream:
            for index in range(self.count):
                record = struct.unpack_from("<8I", self._table, index * 32)
                hash_value, flags, parent, offset, packed, decoded, name_size, encryption = record
                if index and hash_value < previous:
                    raise CpkError("archive index is not sorted by hash")
                previous = hash_value
                if not (flags & 1) or (flags & 0x10):
                    continue
                if name_size == 0 or name_size >= _NAME_LIMIT:
                    raise CpkError("invalid archive name length")
                name_start = offset + packed
                if name_start + name_size > self.size:
                    raise CpkError("archive name outside file")
                stream.seek(name_start)
                raw_name = stream.read(name_size)
                if len(raw_name) != name_size:
                    raise CpkError("truncated archive name")
                raw_name = raw_name.split(b"\0", 1)[0]
                if not raw_name:
                    raise CpkError("empty active archive entry name")
                self._records.append(record + (raw_name,))

        # Directory records first: resolve the nested directory path by parent hash.
        raw_directories: dict[int, tuple[int, int, bytes]] = {}
        for hash_value, flags, parent, _offset, _packed, _decoded, _name_size, _encryption, raw_name in self._records:
            if flags & 2:
                raw_directories[hash_value] = (parent, flags, raw_name)

        directory_cache: dict[int, tuple[bytes, ...]] = {}

        def directory_components(directory_hash: int, trail: tuple[int, ...] = ()) -> tuple[bytes, ...]:
            if directory_hash == 0:
                return ()
            cached = directory_cache.get(directory_hash)
            if cached is not None:
                return cached
            found = raw_directories.get(directory_hash)
            if found is None:
                raise CpkError(f"directory hash {directory_hash:#x} is not in the index")
            if directory_hash in trail:
                raise CpkError("cycle in archive directory parents")
            parent, _flags, raw_name = found
            if not raw_name or b"/" in raw_name or b"\\" in raw_name:
                raise CpkError("directory component contains a path separator")
            result = directory_components(parent, trail + (directory_hash,)) + (raw_name,)
            directory_cache[directory_hash] = result
            return result

        for directory_hash in raw_directories:
            directory_components(directory_hash)

        files: list[CpkEntry] = []
        directories: list[CpkEntry] = []
        archive_stem = self.path.stem
        for index, (hash_value, flags, parent, offset, packed, decoded, _name_size, encryption, raw_name) in enumerate(self._records):
            directory = bool(flags & 2)
            codec = (flags >> 16) & 0xFFFF
            if not directory:
                if codec not in (1, 2):
                    raise CpkError(f"unsupported archive codec {codec}")
                if codec == 1 and decoded > packed:
                    raise CpkError("invalid raw archive member sizes")
                if offset < _TABLE_START + self.capacity * 32:
                    raise CpkError("invalid archive member sizes/offset")
                if offset + packed > self.size:
                    raise CpkError("archive member outside file")
            if b"/" in raw_name or b"\\" in raw_name:
                raise CpkError("file component contains a path separator")
            components = directory_components(parent) if parent else ()
            components = components + (raw_name,)
            names = tuple(_decode_name(component) for component in components)
            for name in names:
                _check_component(name)
            member_bytes = b"\\".join(components)
            member = "\\".join(names)
            output_path = "/".join((archive_stem, *names))
            entry = CpkEntry(
                index=index,
                archive=self.path.name,
                directory=directory,
                hash=hash_value,
                parent_hash=parent,
                flags=flags,
                offset=offset,
                packed_bytes=packed,
                decoded_bytes=decoded,
                encryption=encryption,
                codec=codec,
                component_bytes=components,
                component_names=names,
                member_bytes=member_bytes,
                output_path=output_path,
                member=member,
            )
            (directories if directory else files).append(entry)

        # Windows extraction is case-insensitive. Never silently merge two members.
        seen: dict[str, str] = {}
        for entry in files:
            folded = entry.output_path.casefold()
            if folded in seen:
                raise CpkError(
                    f"case-insensitive output collision: {seen[folded]} and {entry.output_path}"
                )
            seen[folded] = entry.output_path

        self.directories = tuple(directories)
        self.files = tuple(sorted(files, key=lambda entry: entry.output_path))
        self._file_by_member = {entry.member_bytes.lower(): entry for entry in files}
        self._entries = tuple(self._records)

    def find(self, member: str) -> CpkEntry | None:
        """Case-insensitive member lookup using OpenPAL4's package name CRC."""
        raw = member.encode("gbk")
        raw = raw.lower()
        wanted = _name_crc(raw)
        low, high = 0, self.count
        while high != low:
            middle = low + (high - low) // 2
            hash_value, flags, *_rest = struct.unpack_from("<8I", self._table, middle * 32)
            if hash_value == wanted and (flags & 1) and not (flags & 0x10):
                for entry in self.files:
                    if entry.member_bytes.lower() == raw:
                        return entry
                # The hash matched a directory or an extended-name entry not in
                # the regular file list; none of those are useful to the caller.
                return None
            if high == low + 1:
                return None
            if wanted < hash_value:
                high = middle
            else:
                low = middle
        return None

    def __enter__(self) -> "CpkArchive":
        self._stream: BinaryIO = self.path.open("rb")
        return self

    def __exit__(self, exc_type, exc, traceback) -> None:
        stream = getattr(self, "_stream", None)
        if stream is not None:
            stream.close()
            del self._stream

    def _read_at(self, offset: int, size: int) -> bytes:
        stream = getattr(self, "_stream", None)
        owns_stream = stream is None
        if owns_stream:
            stream = self.path.open("rb")
        try:
            stream.seek(offset)
            data = stream.read(size)
            if len(data) != size:
                raise CpkError(f"truncated archive read at {offset:#x} ({size} bytes wanted)")
            return data
        finally:
            if owns_stream:
                stream.close()

    def read(self, entry: CpkEntry) -> bytes:
        """Decode and decrypt one member, verifying its declared byte length."""
        if entry.directory:
            raise CpkError("directories have no payload")
        raw_length = entry.packed_bytes if entry.codec == 2 else entry.decoded_bytes
        raw = self._read_at(entry.offset, raw_length)
        if entry.codec == 1:
            data = raw
        else:
            data = lzo1x_decompress(raw, entry.decoded_bytes)
        if len(data) != entry.decoded_bytes:
            raise CpkError("decoded member length mismatch")
        if entry.encryption:
            data = decrypt_bytes(data)
        return data

    def iter_files(self) -> Iterator[CpkEntry]:
        return iter(self.files)


__all__ = [
    "CpkArchive",
    "CpkEntry",
    "CpkError",
    "decrypt_bytes",
    "lzo1x_decompress",
]
