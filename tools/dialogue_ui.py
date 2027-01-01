"""Shared style for the local dialogue button in the battle and story packages."""
from base64 import b64encode
from pathlib import Path
from shutil import which
from subprocess import run


def dialogue_sheet():
    sprite = Path(__file__).resolve().parents[1] / "assets/battle/dialogue-inventory.png"
    if not sprite.is_file():
        shell = which("pwsh") or which("powershell.exe")
        if not shell:
            raise FileNotFoundError("Build the local UI sprite with tools/pack_dialogue.ps1")
        run([shell, "-NoProfile", "-NonInteractive", "-File",
             str(Path(__file__).with_name("pack_dialogue.ps1"))], check=True)
    encoded = b64encode(sprite.read_bytes()).decode("ascii")
    return ':root{--dialogue-sheet:url("data:image/png;base64,' + encoded + '")}\n'
