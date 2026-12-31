"""Compile bounded PAL4 paths from real CSB frames. No implied quest order."""
from functools import lru_cache
from pathlib import Path
import re
import struct

from inventory_scene_events import Reader, SCENES, optional_clump
import pal4_csb as csb
from pal4_csb_trace import Trace, TraceError, SIGNATURES


@lru_cache(maxsize=4)
def module(group):
    if not re.fullmatch(r'[A-Za-z0-9_]+', group):
        raise TraceError(f"invalid module {group!r}")
    return csb.load_csb(csb.DEFAULT_SCRIPT / (group + ".csb"))


def triggers(folder: Path):
    """EVF points and GOB research targets. Keep records separate even for shared handlers."""
    for file in sorted(folder.glob("*.evf")):
        r = Reader(file.read_bytes())
        for _ in range(r.u32()):
            offset = r.p
            name, shape, kind, effect = r.text(), r.u32(), r.u32(), r.text()
            r.take(8)
            group, scene, fn = r.text(), r.text(), r.text()
            points = []
            for _ in range(r.u32()):
                points.append(r.point())
                r.take(68)
            enabled = r.u32()
            r.u32()
            optional_clump(r)
            if fn:
                yield dict(kind='evf', name=name, function=fn, file=file.name, fileOffset=offset,
                           points=points, enabled=bool(enabled), type=kind, shape=shape)
        if r.p != len(r.data):
            raise ValueError(f"trailing bytes in {file}")
    path = folder / "GameObjs.gob"
    if not path.is_file():
        return
    r = Reader(path.read_bytes())
    for kind in [r.u32() for _ in range(r.u32())]:
        offset = r.p
        name, _, model, variant = [r.text() for _ in range(4)]
        pos, rot, fn = r.point(), r.point(), r.text()
        flags = [r.u32() for _ in range(4)]
        r.xml_root()
        if fn:
            yield dict(kind='gob', name=name, function=fn, file=path.name, fileOffset=offset,
                       points=[pos], enabled=bool(flags[0]), type=kind, model=model, variant=variant)
    if r.p != len(r.data):
        raise ValueError(f"trailing bytes in {path}")


class Program:
    """Execute script-specific control flow at build time, emit ordered PAL service commands.

    Only deterministic paths for a given set of flags and explicit query results can be
    packaged. Refuse unresolved runtime inputs instead of defaulting a branch to false.
    """
    def __init__(self, flags=None, queries=None, limit=200000, loader=module):
        self.flags = {int(k): v for k, v in (flags or {}).items()}
        self.queries = queries or {}
        self.remaining = limit
        self.loader = loader
        self.steps = []
        self.entries = []
        self.writes = []
        self.scene = None
        self.combat = []
        self.pending = None

    def service(self, frame, op, source):
        call = frame.calls[-1]
        step = dict(name=call.name, service=call.service, args=call.args, pc=call.pc,
                    offset=op['vm'], file=op['file'], source=source, storyAfter=call.story)
        self.steps.append(step)
        if call.name.startswith(('giConfigCombat', 'giAddCombat')):
            self.combat.append(step)
        if call.name == 'giStartCombat':
            self.pending = dict(kind='battle', step=step, setup=self.combat, flags=dict(self.flags))
            response = yield self.pending
            if not isinstance(response, dict) or response.get('resume') is not True:
                raise TraceError('combat did not authorize continuation')
            self.pending = None
            self.combat = []
        result = SIGNATURES[call.service]['ret']
        if result != 'void':
            key = call.name + '(' + ','.join(map(str, call.args)) + ')'
            if key in self.queries:
                value = self.queries[key]
            elif call.name in ('giCameraPrepare', 'giCameraRunSingle', 'gi2DSoundPlay'):
                # Discarded handles may be popped, never consumed as numbers.
                frame.return_bits = 'unresolved handle ' + key
                return
            else:
                self.pending = dict(kind='query', key=key, result=result, step=step, flags=dict(self.flags))
                value = yield self.pending
                self.pending = None
            if result == 'float':
                frame.return_bits = struct.unpack('<I', struct.pack('<f', value))[0]
            else:
                if not isinstance(value, int) or result == 'bool' and value not in (0, 1):
                    raise TraceError('bad answer for ' + key)
                frame.return_bits = value & 0xffffffff
            step['query'] = value
        if call.name == 'giArenaLoad':
            world, zone = call.args[:2]
            self.scene = world + '/' + zone
            init = world + '_' + zone + '_init'
            if any(f['name'] == init for f in self.loader(world)['functions']):
                return world, init
            step['noInitializer'] = True

    def run(self, group, name):
        execution = self.execute(group, name)
        pending = next(execution, None)
        if pending:
            step = pending['step']
            reason = 'missing query ' + pending['key'] if pending['kind']=='query' else 'combat boundary'
            raise TraceError(f"{step['source']} vm={step['offset']} file={step['file']} {reason}")
        return self

    def execute(self, group, name, depth=0, args=()):
        """Yield host requests, retaining every suspended CSB frame until send()."""
        if depth >= 32:
            raise TraceError("CSB call depth exceeded")
        data = self.loader(group)
        source = group + '.csb/' + name
        frame = Trace(data, name, self.flags)
        params = frame.function['params']
        if len(args) != len(params) or any(p['token'] != 62 for p in params):
            raise TraceError(source + ' needs integer parameters')
        # PAL4 CSB integer arguments occupy frame offsets 0, -1, ... .
        for value in reversed(args):
            frame.push(frame.word(value))
        frame.fp = frame.sp
        frame.globals = self.flags
        self.entries.append(dict(source=source, story=self.flags.get(0, 0), depth=depth,
                                 step=len(self.steps)))
        while frame.pc < len(frame.instructions):
            op = frame.instructions[frame.pc]
            if not self.remaining:
                raise TraceError(f'{source} vm={op["vm"]} exceeded instruction budget')
            self.remaining -= 1
            try:
                if op['op'] in (65, 99, 100):
                    arg = csb.signed32(op['arg'])
                    if arg >= 0:
                        raise TraceError(f'module slot {arg} is not bound')
                    if op['op'] == 99 and -arg-1 not in self.flags:
                        raise TraceError(f'unbound flag {-arg-1}')
                before = len(frame.calls)
                action = frame.step(op)
                if op['op'] == 100:
                    self.writes.append(dict(source=source, offset=op['vm'], file=op['file'],
                                            flag=-arg-1, value=self.flags[-arg-1], step=len(self.steps)))
                if action == 'return':
                    if op['arg'] != len(args):
                        raise TraceError('RET argument count mismatch')
                    return self
                if action == 'call':
                    target = frame.script_calls[-1]['target']
                    child = next(f for f in data['functions'] if f['id'] == target)
                    frame.pc += 1
                    words = [frame.pop() for _ in child['params']]
                    yield from self.execute(group, child['name'], depth+1, words)
                elif len(frame.calls) != before:
                    nested = yield from self.service(frame, op, source)
                    if nested:
                        yield from self.execute(*nested, depth+1)
            except (ValueError, KeyError, TypeError, IndexError, StopIteration, OverflowError,
                    FileNotFoundError) as exc:
                raise TraceError(f'{source} vm={op["vm"]} file={op["file"]} {exc}') from exc
        raise TraceError(source + ' missing RET')
