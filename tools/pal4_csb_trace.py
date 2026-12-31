"""Bounded static tracing of compact Pal4 CSB 2.2 functions.

This is build-time analysis, not a replacement VM. It follows the operand
stack for straight-line opening functions and the simple integer branches
used by the Q01 scene initializers. Calls to other script functions are not
expanded implicitly: the caller gets a CALL record so it can choose the right
entry and global story values explicitly.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import json
import math
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import pal4_csb as csb

SIGNATURES = {int(key): value for key, value in json.loads(
    (ROOT / "tools" / "pal4_services.json").read_text(encoding="utf-8")).items()}


class TraceError(ValueError):
    pass


@dataclass
class Ref:
    kind: str
    index: int


@dataclass
class TextValue:
    value: str
    length: int


@dataclass
class TraceCall:
    service: int
    name: str
    args: list
    pc: int
    offset: int
    story: int = 0


class Trace:
    """Track only the operations used by the NewGame and Q01 opening path."""

    def __init__(self, module: dict, function_name: str, globals_: dict | None = None):
        self.module = module
        self.function = next((f for f in module["functions"] if f["name"] == function_name), None)
        if self.function is None:
            raise TraceError("missing function " + function_name)
        self.instructions = self.function["instructions"]
        self.index_by_offset = {ins["offset"]: i for i, ins in enumerate(self.instructions)}
        self.fp = 65536
        self.sp = self.fp
        self.stack = [0] * 65536
        self.temp = 0
        self.object = None
        self.return_bits = 0
        self.globals = dict(globals_ or {})
        self.calls: list[TraceCall] = []
        self.script_calls: list[dict] = []
        self.returned = False
        self.pc = 0

    def push(self, value):
        if self.sp <= 0:
            raise TraceError("stack overflow")
        self.sp -= 1
        self.stack[self.sp] = value

    def pop(self):
        if self.sp >= 65536:
            raise TraceError("stack underflow")
        value = self.stack[self.sp]
        self.stack[self.sp] = 0
        self.sp += 1
        return value

    def top(self, n=0):
        if self.sp + n >= 65536:
            raise TraceError("stack underflow")
        return self.stack[self.sp + n]

    def local(self, offset: int):
        return self.stack[self.fp - offset]

    def set_local(self, offset: int, value):
        self.stack[self.fp - offset] = value

    def read(self, ref):
        if not isinstance(ref, Ref):
            raise TraceError("expected reference, got " + repr(ref))
        if ref.kind == "stack":
            return self.stack[ref.index]
        if ref.kind == "global":
            return self.globals.get(ref.index, 0)
        raise TraceError("unsupported reference kind " + ref.kind)

    def write(self, ref, value):
        if not isinstance(ref, Ref):
            raise TraceError("expected reference, got " + repr(ref))
        if ref.kind == "stack":
            self.stack[ref.index] = value
        elif ref.kind == "global":
            self.globals[ref.index] = value & 0xffffffff
        else:
            raise TraceError("unsupported reference kind " + ref.kind)

    @staticmethod
    def word(value):
        if not isinstance(value, int):
            raise TraceError("expected numeric word, got " + repr(value))
        return value & 0xffffffff

    @staticmethod
    def s32(value):
        return csb.signed32(value)

    def pop_argument(self, kind: str):
        if kind.startswith("out:"):
            raise TraceError("out parameter tracing is not supported")
        if kind in ("string", "string&"):
            value = self.pop()
            if isinstance(value, Ref):
                value = self.read(value)
            if isinstance(value, TextValue):
                return value.value
            if isinstance(value, str):
                return value
            raise TraceError("bad string argument " + repr(value))
        if kind == "double":
            low = self.word(self.pop())
            high = self.word(self.pop())
            return csb.double64(low | (high << 32))
        value = self.word(self.pop())
        if kind == "int":
            return self.s32(value)
        if kind == "bool":
            return bool(value & 255)
        if kind == "float":
            return csb.float32(value)
        raise TraceError("unsupported argument kind " + kind)

    def do_service(self, op: dict):
        sid = csb.service_id(op["arg"])
        if sid == 19:
            length = self.word(self.pop())
            text = self.pop()
            if not isinstance(text, TextValue):
                raise TraceError("string factory expected a string")
            if length != text.length:
                raise TraceError("string factory length mismatch")
            self.object = TextValue(text.value, text.length)
            return
        sig = SIGNATURES.get(sid)
        if sig is None:
            raise TraceError("service without signature " + str(sid))
        args = [self.pop_argument(kind) for kind in sig["params"]]
        self.calls.append(TraceCall(sid, sig["name"], args, self.pc, op["offset"],
                                    self.globals.get(0, 0)))
        result = sig["ret"]
        if result == "void":
            return
        if result in ("int", "bool", "float"):
            # Query services are replaced by explicit fixtures at the boundary
            # when a branch needs them. The opening linear path does not.
            self.return_bits = 0
            return
        raise TraceError("unsupported result kind " + result)

    def step(self, op):
        code, arg = op["op"], op["arg"]
        s = csb.signed32(arg)
        local = ((arg & 0xffff) ^ 0x8000) - 0x8000
        if code == 0:
            for _ in range(arg & 0xffff):
                self.pop()
        elif code == 1:
            for _ in range(arg & 0xffff):
                self.push(0)
        elif code == 2:
            self.push(arg)
        elif code == 3:
            self.stack[self.sp] = self.read(self.top())
        elif code == 4:
            self.push(self.local(local))
        elif code == 5:
            ref = self.pop()
            self.write(ref, self.top())
        elif code == 6:
            ref = self.pop()
            self.write(ref, self.pop())
        elif code == 7:
            self.push(Ref("stack", self.fp - local))
        elif code == 8:
            self.set_local(local, self.pop())
        elif code == 9:
            self.stack[self.sp], self.stack[self.sp + 1] = self.top(1), self.top(0)
        elif code == 10:
            self.temp = self.top()
        elif code == 11:
            self.push(self.temp)
        elif code == 12:
            self.script_calls.append({"target": arg & 0xffff, "pc": self.pc,
                                      "offset": op["offset"]})
            return "call"
        elif code == 13:
            self.returned = True
            return "return"
        elif code == 14:
            self.pc = self.index_by_offset[op["target"]]
            return
        elif code in (15, 16, 91, 92, 93, 94):
            value = self.s32(self.word(self.pop()))
            take = {15: value == 0, 16: value != 0, 91: value < 0,
                    92: value >= 0, 93: value > 0, 94: value <= 0}[code]
            if take:
                self.pc = self.index_by_offset[op["target"]]
                return
        elif 17 <= code <= 22:
            n = self.s32(self.word(self.top()))
            self.stack[self.sp] = int((n == 0, n != 0, n < 0, n >= 0, n > 0, n <= 0)[code - 17])
        elif code == 23:
            right = self.word(self.pop()); self.stack[self.sp] = (self.top() + right) & 0xffffffff
        elif code == 24:
            right = self.word(self.pop()); self.stack[self.sp] = (self.top() - right) & 0xffffffff
        elif code == 25:
            right = self.word(self.pop())
            self.stack[self.sp] = (self.word(self.top()) * right) & 0xffffffff
        elif code in (26, 27):
            right = self.s32(self.word(self.pop()))
            left = self.s32(self.word(self.top()))
            if right == 0:
                raise TraceError("integer division by zero")
            quotient = math.trunc(left / right)
            self.stack[self.sp] = (quotient if code == 26 else left - quotient * right) & 0xffffffff
        elif code == 29:
            right = self.word(self.pop()); d = self.s32((self.top() - right) & 0xffffffff)
            self.stack[self.sp] = (-1 & 0xffffffff) if d < 0 else (0 if d == 0 else 1)
        elif code == 30:
            ref = self.top(); self.write(ref, (self.word(self.read(ref)) + 1) & 0xffffffff)
        elif code == 31:
            ref = self.top(); self.write(ref, (self.word(self.read(ref)) - 1) & 0xffffffff)
        elif code == 32:
            value = csb.signed32(self.word(self.top()))
            self.stack[self.sp] = struct.unpack("<I", struct.pack("<f", value))[0]
        elif code in (33, 34, 35, 36):
            right_bits = self.word(self.pop()); left = csb.float32(self.top()); right = csb.float32(right_bits)
            if code == 36 and right == 0:
                raise TraceError("float division by zero")
            result = left + right if code == 33 else left - right if code == 34 else left * right if code == 35 else left / right
            self.stack[self.sp] = struct.unpack("<I", struct.pack("<f", result))[0]
        elif code == 42:
            value = csb.float32(self.word(self.top()))
            if not math.isfinite(value):
                raise TraceError("non-finite F2I")
            self.stack[self.sp] = csb.signed32(int(value)) & 0xffffffff
        elif code in (53, 55):
            value = self.word(self.top()) & 255
            self.stack[self.sp] = (value - 256 if code == 53 and value >= 128 else value) & 0xffffffff
        elif code == 57:
            ref = self.pop()
            self.write(ref, (self.read(ref) & ~255) | (self.word(self.top()) & 255))
        elif code == 116:
            self.stack[self.sp] = self.word(self.read(self.top())) & 255
        elif code == 63:
            self.push(0)
        elif code == 65:
            self.push(Ref("global", -s - 1) if s < 0 else Ref("module", s))
        elif code == 66:
            self.push((arg >> 32) & 0xffffffff)
            self.push(arg & 0xffffffff)
        elif code == 86:
            self.return_bits = self.word(self.pop())
        elif code == 88:
            self.push(self.return_bits)
        elif code == 90:
            value = self.module["strings"][arg]
            text = TextValue(value, len(value.encode("gb18030")))
            self.push(text); self.push(text.length)
        elif code == 95:
            left = self.s32(self.word(self.top())); self.stack[self.sp] = (-1 if left < s else 1 if left > s else 0) & 0xffffffff
        elif code == 97:
            self.do_service(op)
        elif code == 99:
            self.push(self.globals.get(-s - 1, 0) if s < 0 else 0)
        elif code == 100:
            value = self.word(self.pop())
            if s < 0:
                self.globals[-s - 1] = value
        elif code == 102:
            self.stack[self.sp] = (self.word(self.top()) - arg) & 0xffffffff
        elif code == 103:
            left = csb.float32(self.top()); right = csb.float32(arg)
            d = left - right
            self.stack[self.sp] = (-1 if d < 0 else 1 if d > 0 else 0) & 0xffffffff
        elif code == 105:
            left = csb.float32(self.top()); self.stack[self.sp] = struct.unpack("<I", struct.pack("<f", left - csb.float32(arg)))[0]
        elif code == 108:
            pass
        elif code == 110:
            self.write(self.pop(), 0)
        elif code == 111:
            self.object = self.local(local); self.set_local(local, 0)
        elif code == 112:
            self.set_local(local, self.object); self.object = None
        elif code == 115:
            pass
        elif code == 118:
            index = self.sp + (arg & 0xffff)
            offset = self.word(self.stack[index])
            self.stack[index] = self.local(offset)
        else:
            raise TraceError("unsupported opcode %d %s at %s" % (
                code, csb.OPCODE_NAMES[code], op["offset"]))
        self.pc += 1

    def run(self, limit=1_000_000):
        while self.pc < len(self.instructions):
            if limit <= 0:
                raise TraceError("instruction budget")
            limit -= 1
            result = self.step(self.instructions[self.pc])
            if result:
                return result
        return "end"


def linear_calls(module: dict, function_name: str, globals_: dict | None = None) -> Trace:
    trace = Trace(module, function_name, globals_)
    result = trace.run()
    if result not in ("return", "end"):
        raise TraceError("linear trace stopped at " + result)
    return trace
