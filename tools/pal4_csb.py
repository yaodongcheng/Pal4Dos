"""Pal4 CSB 2.2 module reader and diagnostic disassembler.

The container is the original compact CSB read by OpenPAL4
``ReadCsb`` / AngelScript 2.2. The opcode width table is the expanded VM
size table from ``OpenPAL4/game/core/scripting/csb.cpp``. A compact
instruction is one opcode byte followed by ``size - 4`` operand bytes.
Bytecode offsets below always name the compact on-disk byte offset; the
expanded VM offset is the running sum of the widths.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SCRIPT = ROOT / "input" / "story" / "script"

# Expanded instruction widths (bytes) indexed by opcode, AngelScript 2.2.
OPCODE_SIZES = (
    6, 6, 8, 4, 6, 4, 4, 6, 6, 4, 4, 4, 8, 6, 8, 8,
    8, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
    4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
    4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
    6, 8, 12, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
    4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 6, 8, 8, 8, 8, 8,
    8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 4, 12, 8, 6,
    6, 6, 8, 4, 4, 4, 6, 6, 4, 4, 8,
)
assert len(OPCODE_SIZES) == 123

OPCODE_NAMES = (
    "POP", "PUSH", "SET4", "RD4", "RDSF4", "WRT4", "MOV4", "PSF",
    "MOVSF4", "SWAP4", "STORE4", "RECALL4", "CALL", "RET", "JMP", "JZ",
    "JNZ", "TZ", "TNZ", "TS", "TNS", "TP", "TNP", "ADDi", "SUBi",
    "MULi", "DIVi", "MODi", "NEGi", "CMPi", "INCi", "DECi", "I2F",
    "ADDf", "SUBf", "MULf", "DIVf", "MODf", "NEGf", "CMPf", "INCf",
    "DECf", "F2I", "BNOT", "BAND", "BOR", "BXOR", "BSLL", "BSRL",
    "BSRA", "UI2F", "F2UI", "CMPui", "SB", "SW", "UB", "UW", "WRT1",
    "WRT2", "INCi16", "INCi8", "DECi16", "DECi8", "PUSHZERO", "COPY",
    "PGA", "SET8", "WRT8", "RD8", "NEGd", "INCd", "DECd", "ADDd",
    "SUBd", "MULd", "DIVd", "MODd", "SWAP8", "CMPd", "dTOi", "dTOui",
    "dTOf", "iTOd", "uiTOd", "fTOd", "JMPP", "SRET4", "SRET8", "RRET4",
    "RRET8", "STR", "JS", "JNS", "JP", "JNP", "CMPIi", "CMPIui",
    "CALLSYS", "CALLBND", "RDGA4", "MOVGA4", "ADDIi", "SUBIi", "CMPIf",
    "ADDIf", "SUBIf", "MULIi", "MULIf", "SUSPEND", "ALLOC", "FREE",
    "LOADOBJ", "STOREOBJ", "GETOBJ", "REFCPY", "CHKREF", "RD1", "RD2",
    "GETOBJREF", "GETREF", "SWAP48", "SWAP84", "OBJTYPE",
)
assert len(OPCODE_NAMES) == 123

# Local service signatures observed in the original game function catalog.
# Kept in the parser so diagnostics can name a call without the reference tree.
SERVICES = {
    55: "giIMMBegin", 56: "giIMMEnd", 57: "giNewGame", 58: "giCameraCtrlYPR",
    59: "giCameraCtrlDist", 60: "giCameraCtrlYPRD", 61: "giCameraGetDist",
    62: "giCameraGetYaw", 63: "giCameraGetPitch", 64: "giCameraGetRoll",
    65: "giArenaLoad", 66: "giArenaReady", 67: "giArenaReadyRestore",
    68: "giArenaHint", 69: "giArenaComeFromHere", 70: "giPlayerSetLeader",
    71: "giPlayerSetVisible", 72: "giPlayerAttachCollision",
    73: "giPlayerDetachCollision", 74: "giPlayerLock", 75: "giPlayerUnLock",
    76: "giSetNpcVisible", 77: "giNpcCreate", 78: "giNpcDelete",
    79: "giSystemExchange", 80: "giMonsterStopPursuit", 81: "giCameraSetMode",
    82: "giGetGoodsOpenCondition", 83: "giSetGoodsOpenCondition",
    84: "giNpcPauseBeh", 85: "giNpcResumeBeh", 86: "giOpenWeather",
    87: "giCloseWeather", 88: "giSetMinimapExpmode", 89: "giGetRandnum",
    90: "giSetTempGameState", 91: "giFlushTailYAngle", 92: "giAddCombatMonster",
    93: "giConfigCombatParam", 94: "giConfigCombatBgm", 95: "giConfigCombatCamera",
    96: "giStartCombat", 97: "giSetObjectVisible", 98: "giAddProperty",
    99: "giDelProperty", 100: "giPlayerInTeam", 101: "giPlayerOutTeam",
    102: "giGOMTouch", 103: "giCameraSetCollide", 104: "giCameraSeekToPlayer",
    105: "giCameraAutoSeek", 106: "giPlayerSetAttr", 107: "giPlayerGetLeader",
    108: "giSetPlayerLevel", 109: "giAddPlayerEquip", 110: "giOpenMovieFlag",
    111: "giAddQuestComplatePercentage", 112: "giAddEquipment",
    113: "giPlayerCurrentSetVisible", 114: "giSetFullHP", 115: "giSetFullMP",
    116: "giGetPlayerLevel", 117: "giGotoLogo", 118: "giPlayerUnHoldAct",
    119: "giNpcUnHoldAct", 120: "giCameraSetDistOptEnable", 121: "giMonsterSetHide",
    122: "giGameObjectSetResearch", 123: "giSetPortrait",
    124: "giBGMConfigSetMusic", 125: "giBGMConfigIsInArea", 126: "giScriptMusicMute",
    127: "giScriptMusicPlay", 128: "giScriptMusicStop", 129: "giArenaMusicStop",
    130: "giWorldMapSetState", 131: "giGetPuzzleGameResult", 132: "giAlwaysJump",
    133: "gi2DSoundPlay", 134: "gi2DSoundStop", 135: "gi2DSoundStopID",
    136: "giCGEffPlay", 137: "giCGEffStop", 138: "giEffectPlay",
    139: "giEffectPlayWithPlayer", 140: "giEffectPlayWithCurrentPlayer",
    141: "giEffectPlayWithNPC", 142: "giEffectPlayWithOBJ",
    143: "giEffectStopWithOBJ", 144: "giShowHint", 145: "giPlayerAddSkill",
    146: "giMonsterSetVisible", 147: "giPlayerRandomPosition",
    148: "giPlayerCurrentRandomPosition", 149: "giEventVolumeVisible",
    150: "giAllPlayerGarb2", 151: "giPlayerGarb2", 152: "giAllPlayerGarb1",
    153: "giPlayerGarb1", 154: "giGetVisibleObject", 155: "giGetVisibleMonster",
    156: "giCheckPackProperty", 157: "giGrantSystemUi", 158: "giOpenSystemUi",
    159: "giGrantSmithSystem", 160: "giGrantMagicSystem", 161: "giCheckMagicMastered",
    162: "giSelectDialogAddItem", 163: "giSelectDialogGetLastSelect",
    164: "giGOBAttachToPlayer", 165: "giGOBAttachToCurrentPlayer",
    166: "giGOBDetachFromPlayer", 167: "giGOBDetachFromCurrentPlayer",
    168: "giEffectAttachToPlayer", 169: "giEffectAttachToCurrentPlayer",
    170: "giEffectDetachFromPlayer", 171: "giEffectDetachFromCurrentPlayer",
    172: "giEffectAttachToNpc", 173: "giEffectDetachFromNpc", 174: "giGOBAttachToNpc",
    175: "giGOBDetachFromNPC", 176: "giGOBSetPosition",
    177: "giScriptClearCTXButCurrent", 178: "giAddMoney", 179: "giPayMoney",
    180: "giHideGASkillObject", 181: "giShowSignpost", 182: "giPlayerSetEmotion",
    183: "giPlayerResetEmotion", 184: "giPlayerCurrentSetEmotion",
    185: "giPlayerCurrentResetEmotion", 186: "giLINGSHALegsInjured",
    187: "giLINGSHALegsHealing", 188: "giNpcSetEmotion", 189: "giNpcResetEmotion",
    190: "giGetPropertyNumb", 191: "giPlayerCurrentGetPosX",
    192: "giPlayerCurrentGetPosY", 193: "giPlayerCurrentGetPosZ",
    194: "giArenaGetName", 195: "giArenaGetArea", 196: "giArenaSkillEnable",
    197: "giShowInnDialog", 198: "giGetInnDialogResult", 199: "giPlayerTakeARest",
    200: "giIsNightTime", 201: "giPlayerSetPosRot", 202: "giPlayerSetPosRot",
    203: "giStartUiTimer", 204: "giPlayerForbidenSkill", 205: "giGetMoney",
    206: "giSelectDialogSetDefaultSelect", 207: "giShowQuestDialog",
    208: "giGetQuestDialogResult", 209: "giResetPlayerToJumpStart",
    210: "giGOBReset", 211: "giCheckEquipInInventory", 212: "giRemoveEquipment",
    213: "giAddPrescription", 214: "giEnableShadow", 215: "giAddRoundTimes",
    216: "giTimeScript", 217: "giTimeScriptTerminate", 218: "giConfigCombatGroundCamera",
    219: "giAddPlayerFavor", 220: "giGetPalTestResult", 221: "giSetMinimapLevel",
    222: "giPetShow", 223: "giNpcAttachEffect", 224: "giNpcDetachEffect",
    225: "giMstAttachEffect", 226: "giMstDetachEffect", 227: "giPlayerHookEffect",
    228: "giPlayerDetachEffect", 229: "giCommonDialogGetLastSelect",
    230: "giConfigCombatVipMonster", 231: "giEnableSTS", 232: "giClearUiTimer",
    233: "giPauseUiTimer", 234: "giResumeUiTimer", 235: "giSetFullRage",
    236: "giUiTimerGetSaveData", 237: "giScriptMusicPause", 238: "giScriptMusicResume",
    239: "giWait", 240: "giTalk", 241: "giRandTalkPush", 242: "giRandTalk",
    243: "giRandTalkRelease", 244: "giTalkWait", 245: "giPlayerDoAction",
    246: "giPlayerEndAction", 247: "giPlayerCurrentDoAction",
    248: "giPlayerCurrentEndAction", 249: "giPlayerSetPos",
    250: "giPlayerCurrentSetPos", 251: "giPlayerSetRot", 252: "giPlayerSetAng",
    253: "giPlayerCurrentSetAng", 254: "giPlayerFaceToPlayer",
    255: "giPlayerSetDir", 256: "giPlayerFaceToNpc", 257: "giPlayerWalkTo",
    258: "giPlayerRunTo", 259: "giPlayerCurrentWalkTo", 260: "giPlayerBackTo",
    261: "giPlayerBlendOut", 262: "giPlayerBlendIn", 263: "giPlayerFaceToCurrentPlayer",
    264: "giCurrentPlayerFaceToNpc", 265: "giPlayerDoActionRepeat",
    266: "giPlayerEndActionRepeat", 267: "giPlayerEndMove",
    268: "giCurrentPlayerEndMove", 269: "giNpcWalkTo", 270: "giNpcRunTo",
    271: "giNpcBackTo", 272: "giNpcDoAction", 273: "giNpcEndAction",
    274: "giNpcSetPos", 275: "giNpcSetRot", 276: "giNpcSetDir",
    277: "giNpcFaceToNpc", 278: "giNpcFaceToPlayer", 279: "giNpcBlendOut",
    280: "giNpcBlendIn", 281: "giNpcFaceToCurrentPlayer", 282: "giNpcResetDir",
    283: "giNpcDoActionRepeat", 284: "giNpcEndActionRepeat", 285: "giNpcEndMove",
    286: "giNpcSetAng", 287: "giCameraPrepare", 288: "giCameraRunSingle",
    289: "giCameraRunCircle", 290: "giCameraWait", 291: "giFlashOutBlack",
    292: "giFlashInBlack", 293: "giFlashOutWhite", 294: "giFlashInWhite",
    295: "giFlashOutRed", 296: "giFlashInRed", 297: "giPlayMovie",
    298: "giObjectDoAction", 299: "giStartTradeSystem", 300: "giStartPuzzleGame",
    301: "giStartJigsawGame", 302: "giOBJBlendOut", 303: "giOBJBlendIn",
    304: "giMSTBlendOut", 305: "giMSTBlendIn", 306: "giShowCommonDialog",
    307: "giShowSelectDialog", 308: "giGOBMovment", 309: "giShowTutorial",
    310: "giShowWorldMap", 311: "giGOBScale", 312: "giPlayerCurrentFaceToGOB",
    313: "giPlayerCurrentMovment", 314: "giShowPoetry", 315: "giNPCFlyTo",
    316: "giGotoLogoWait", 317: "giShowCommonDialogInSelectMode",
    318: "giPlayMovieFinal",
}


class CsbError(ValueError):
    pass


class Reader:
    def __init__(self, data: bytes):
        self.data = data
        self.p = 0

    def take(self, n: int) -> bytes:
        if n < 0 or self.p + n > len(self.data):
            raise CsbError(f"truncated CSB field at {self.p} ({n} bytes)")
        value = self.data[self.p:self.p + n]
        self.p += n
        return value

    def number(self, n: int) -> int:
        return int.from_bytes(self.take(n), "little")

    def word(self) -> int:
        return self.number(4)

    def i32(self) -> int:
        return struct.unpack("<i", self.take(4))[0]

    def flag(self) -> bool:
        value = self.number(1)
        if value > 1:
            raise CsbError(f"invalid boolean {value} at {self.p - 1}")
        return bool(value)

    def text(self) -> str:
        n = self.word()
        raw = self.take(n)
        try:
            return raw.decode("gb18030")
        except UnicodeDecodeError as error:
            raise CsbError(f"invalid GB18030 text at {self.p - n}: {error}") from error

    def type(self, depth: int = 0) -> dict:
        if depth > 64:
            raise CsbError("type nesting limit")
        array = self.flag()
        token = None
        name = None
        if not array:
            token = self.word()
            name = self.text()
        flags = [self.flag() for _ in range(4)]
        element = self.type(depth + 1) if array else None
        return {"array": array, "token": token, "name": name, "flags": flags,
                "element": element}

    def property(self) -> dict:
        return {"name": self.text(), "type": self.type(), "index": self.i32()}

    def function(self) -> dict:
        name = self.text()
        result = self.type()
        params = [self.type() for _ in range(self.word())]
        func_id = self.i32()
        byte_length = self.word()
        if byte_length > 16 * 1024 * 1024:
            raise CsbError("bytecode size limit")
        instructions = []
        offset = 0
        while offset < byte_length:
            start = self.p
            opcode = self.number(1)
            if opcode >= len(OPCODE_SIZES):
                raise CsbError(f"unknown opcode {opcode} at file byte {start}")
            size = OPCODE_SIZES[opcode]
            operand = int.from_bytes(self.take(size - 4), "little")
            instructions.append({"op": opcode, "arg": operand, "offset": offset,
                                 "vm": offset, "file": start, "size": size})
            offset += size
        if offset != byte_length:
            raise CsbError("instruction crosses bytecode end")
        starts = {ins["offset"] for ins in instructions}
        for ins in instructions:
            if ins["op"] in (14, 15, 16, 91, 92, 93, 94):
                displacement = struct.unpack("<i", struct.pack("<I", ins["arg"] & 0xffffffff))[0]
                target = ins["offset"] + ins["size"] + displacement
                if target not in starts:
                    raise CsbError(f"jump target {target} is not an instruction boundary")
                ins["target"] = target
        object_variables = [{"type": self.text(), "position": self.i32()}
                            for _ in range(self.word())]
        stack_slots = self.word()
        if stack_slots > 65536:
            raise CsbError("stack slot limit")
        object_type = self.text()
        line_numbers = [self.word() for _ in range(self.word())]
        return {"name": name, "id": func_id, "result": result, "params": params,
                "bytecode_bytes": byte_length, "instructions": instructions,
                "object_variables": object_variables, "stack_slots": stack_slots,
                "object_type": object_type, "lines": line_numbers}


def read_csb(data: bytes) -> dict:
    """Read one original CSB container and validate its structure."""
    r = Reader(data)
    if r.word() != len(data) - 4:
        raise CsbError("outer length mismatch")
    structures = []
    for _ in range(r.word()):
        sn = r.text()
        size = r.word()
        structures.append({"name": sn, "bytes": size,
                           "properties": [r.property() for _ in range(r.word())]})
    used_types = [r.text() for _ in range(r.word())]
    globals_ = [r.property() for _ in range(r.word())]
    global_slots = r.word()
    initialize = r.function()
    finalize = r.function()
    functions = [r.function() for _ in range(r.word())]
    strings = [r.text() for _ in range(r.word())]
    imports = [{"function": r.function(), "from": r.i32()} for _ in range(r.word())]
    if r.p != len(data):
        raise CsbError(f"trailing CSB bytes: {r.p} / {len(data)}")
    ids = [f["id"] for f in functions]
    if len(ids) != len(set(ids)):
        raise CsbError("duplicate function ID")
    return {"size": len(data), "structures": structures, "used_types": used_types,
            "globals": globals_, "global_slots": global_slots,
            "initialize": initialize, "finalize": finalize, "functions": functions,
            "strings": strings, "imports": imports}


def load_csb(path: str | Path) -> dict:
    return read_csb(Path(path).read_bytes())


def signed32(value: int) -> int:
    return struct.unpack("<i", struct.pack("<I", value & 0xffffffff))[0]


def float32(value: int) -> float:
    return struct.unpack("<f", struct.pack("<I", value & 0xffffffff))[0]


def double64(value: int) -> float:
    return struct.unpack("<d", struct.pack("<Q", value & 0xffffffffffffffff))[0]


def service_id(operand: int) -> int:
    """CALLSYS stores a negative signed 32-bit service number."""
    return (-signed32(operand)) if signed32(operand) < 0 else signed32(operand)


def instruction_text(ins: dict, strings=None, functions=None) -> str:
    """Compact human-readable annotation for diagnostics and story proofs."""
    op, arg = ins["op"], ins["arg"]
    text = ""
    if op == 2:
        text = str(signed32(arg))
    elif op == 66:
        text = repr(double64(arg))
    elif op == 90:
        text = f"str[{arg}]"
        if strings is not None and arg < len(strings):
            text += "=" + repr(strings[arg])
    elif op == 97:
        sid = service_id(arg)
        text = f"service {sid} {SERVICES.get(sid, '?')}"
    elif op == 12:
        index = arg & 0xffff
        text = f"func[{index}]"
        if functions is not None and index < len(functions):
            text += " " + functions[index]["name"]
    elif op in (14, 15, 16, 91, 92, 93, 94):
        text = f"-> {ins['target']}"
    elif op in (95, 96, 101, 102, 106) and arg & 0x80000000:
        text = f"{signed32(arg)} / {float32(arg):g}"
    elif op in (103, 104, 105, 107) and arg:
        text = f"{float32(arg):g}"
    elif op == 65:
        text = str(signed32(arg))
    return text


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if len(argv) < 2:
        print("usage: pal4_csb.py SCRIPT.csb FUNCTION [--calls]")
        return 2
    module = load_csb(argv[0])
    function = next(f for f in module["functions"] if f["name"] == argv[1])
    for ins in function["instructions"]:
        if ins["op"] == 97:
            sid = service_id(ins["arg"])
            print(f"{ins['offset']:5} CALLSYS {SERVICES.get(sid, sid)}")
        elif "--calls" in argv and ins["op"] == 90:
            print(f"{ins['offset']:5} STR {module['strings'][ins['arg']]!r}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
