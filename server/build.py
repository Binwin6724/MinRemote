"""Builds MinRemote for Windows.

    python build.py            -> dist/MinRemote/MinRemote.exe (folder, used by the installer)
                                  dist/MinRemote-portable.exe   (single file, no install needed)
    then (optional) compile installer/MinRemote.iss with Inno Setup -> dist/MinRemote-Setup.exe
"""
import shutil
import subprocess
import sys
from pathlib import Path

import PyInstaller.__main__

from minremote.server import VERSION

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / "build"
v = tuple(int(x) for x in VERSION.split(".")) + (0,)

VERSION_FILE = f"""
VSVersionInfo(
  ffi=FixedFileInfo(filevers={v}, prodvers={v}, mask=0x3f, flags=0x0, OS=0x40004, fileType=0x1, subtype=0x0),
  kids=[
    StringFileInfo([StringTable('040904B0', [
      StringStruct('CompanyName', 'MinRemote'),
      StringStruct('FileDescription', 'MinRemote'),
      StringStruct('FileVersion', '{VERSION}'),
      StringStruct('InternalName', 'MinRemote'),
      StringStruct('OriginalFilename', 'MinRemote.exe'),
      StringStruct('ProductName', 'MinRemote'),
      StringStruct('ProductVersion', '{VERSION}')])]),
    VarFileInfo([VarStruct('Translation', [1033, 1200])])
  ]
)
"""


def pyinstaller(name: str, onefile: bool) -> None:
    BUILD.mkdir(exist_ok=True)
    (BUILD / "version.txt").write_text(VERSION_FILE, "utf-8")
    PyInstaller.__main__.run([
        str(ROOT / "run_tray.py"),
        "--name", name,
        "--onefile" if onefile else "--onedir",
        "--windowed",
        "--noconfirm",
        "--clean",
        "--icon", str(ROOT / "assets" / "minremote.ico"),
        "--add-data", f"{ROOT / 'assets'};assets",
        "--hidden-import", "pystray._win32",
        "--version-file", str(BUILD / "version.txt"),
        "--distpath", str(ROOT / "dist"),
        "--workpath", str(BUILD / name),
        "--specpath", str(BUILD),
        "--exclude-module", "pynput",
        "--exclude-module", "numpy",
    ])


if __name__ == "__main__":
    subprocess.run([sys.executable, str(ROOT / "tools" / "make_icon.py")], check=True)
    pyinstaller("MinRemote", onefile=False)
    pyinstaller("MinRemote-portable", onefile=True)
    iscc = shutil.which("iscc") or next((str(p) for p in (
        Path(r"C:\Program Files (x86)\Inno Setup 6\ISCC.exe"),
        Path(r"C:\Program Files\Inno Setup 6\ISCC.exe"),
        Path.home() / r"AppData\Local\Programs\Inno Setup 6\ISCC.exe") if p.exists()), None)
    if iscc:
        subprocess.run([iscc, f"/DAppVersion={VERSION}", str(ROOT / "installer" / "MinRemote.iss")], check=True)
    else:
        print("\nInno Setup not found: skipped dist/MinRemote-Setup.exe (the exe files above still work).")
