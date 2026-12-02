"""Windows backend: mouse, keyboard, windows, media, power and clipboard via Win32 (ctypes).

No third-party packages and no native compilation are needed.
"""
from __future__ import annotations

import base64
import ctypes
import json
import os
import subprocess
import threading
from ctypes import wintypes

user32 = ctypes.WinDLL("user32", use_last_error=True)
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
dwmapi = ctypes.WinDLL("dwmapi")
version = ctypes.WinDLL("version")
powrprof = ctypes.WinDLL("powrprof")

ULONG_PTR = ctypes.c_size_t

# ---------------------------------------------------------------- SendInput structs
INPUT_MOUSE, INPUT_KEYBOARD = 0, 1
MOUSEEVENTF_MOVE = 0x0001
MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP = 0x0002, 0x0004
MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP = 0x0008, 0x0010
MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP = 0x0020, 0x0040
MOUSEEVENTF_WHEEL, MOUSEEVENTF_HWHEEL = 0x0800, 0x01000
KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE = 0x0001, 0x0002, 0x0004
WHEEL_DELTA = 120


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("mouseData", wintypes.DWORD),
                ("dwFlags", wintypes.DWORD), ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [("wVk", wintypes.WORD), ("wScan", wintypes.WORD), ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]


class HARDWAREINPUT(ctypes.Structure):
    _fields_ = [("uMsg", wintypes.DWORD), ("wParamL", wintypes.WORD), ("wParamH", wintypes.WORD)]


class _INPUTUNION(ctypes.Union):
    _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT), ("hi", HARDWAREINPUT)]


class INPUT(ctypes.Structure):
    _fields_ = [("type", wintypes.DWORD), ("u", _INPUTUNION)]


user32.SendInput.argtypes = (wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int)
user32.SendInput.restype = wintypes.UINT


def _send(*inputs: INPUT) -> None:
    arr = (INPUT * len(inputs))(*inputs)
    user32.SendInput(len(inputs), arr, ctypes.sizeof(INPUT))


def _mouse(flags: int, dx: int = 0, dy: int = 0, data: int = 0) -> INPUT:
    i = INPUT(type=INPUT_MOUSE)
    i.u.mi = MOUSEINPUT(dx, dy, ctypes.c_uint32(data).value, flags, 0, 0)
    return i


def _key(vk: int = 0, scan: int = 0, flags: int = 0) -> INPUT:
    i = INPUT(type=INPUT_KEYBOARD)
    i.u.ki = KEYBDINPUT(vk, scan, flags, 0, 0)
    return i


# ---------------------------------------------------------------- key names
VK = {
    "backspace": 0x08, "tab": 0x09, "enter": 0x0D, "shift": 0x10, "ctrl": 0x11, "alt": 0x12,
    "pause": 0x13, "capslock": 0x14, "esc": 0x1B, "space": 0x20, "pgup": 0x21, "pgdn": 0x22,
    "end": 0x23, "home": 0x24, "left": 0x25, "up": 0x26, "right": 0x27, "down": 0x28,
    "printscreen": 0x2C, "insert": 0x2D, "delete": 0x2E, "win": 0x5B, "menu": 0x5D,
    "num0": 0x60, "num1": 0x61, "num2": 0x62, "num3": 0x63, "num4": 0x64, "num5": 0x65,
    "num6": 0x66, "num7": 0x67, "num8": 0x68, "num9": 0x69, "multiply": 0x6A, "add": 0x6B,
    "subtract": 0x6D, "decimal": 0x6E, "divide": 0x6F, "numlock": 0x90, "scrolllock": 0x91,
    "browser_back": 0xA6, "browser_forward": 0xA7, "browser_refresh": 0xA8,
    "browser_home": 0xAC, "volume_mute": 0xAD, "volume_down": 0xAE, "volume_up": 0xAF,
    "media_next": 0xB0, "media_prev": 0xB1, "media_stop": 0xB2, "media_play_pause": 0xB3,
    "semicolon": 0xBA, "equals": 0xBB, "comma": 0xBC, "minus": 0xBD, "period": 0xBE,
    "slash": 0xBF, "backquote": 0xC0, "lbracket": 0xDB, "backslash": 0xDC, "rbracket": 0xDD,
    "quote": 0xDE,
}
for _i in range(1, 25):
    VK[f"f{_i}"] = 0x6F + _i
for _c in "abcdefghijklmnopqrstuvwxyz0123456789":
    VK[_c] = ord(_c.upper())

EXTENDED = {0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2C, 0x2D, 0x2E, 0x5B, 0x5D, 0x6F,
            0x90, *range(0xA6, 0xB8)}


def _vk(name: str) -> int:
    name = name.lower()
    if name in VK:
        return VK[name]
    raise ValueError(f"unknown key {name!r}")


def key_down(name: str) -> None:
    vk = _vk(name)
    _send(_key(vk, flags=KEYEVENTF_EXTENDEDKEY if vk in EXTENDED else 0))


def key_up(name: str) -> None:
    vk = _vk(name)
    _send(_key(vk, flags=KEYEVENTF_KEYUP | (KEYEVENTF_EXTENDEDKEY if vk in EXTENDED else 0)))


def key_press(name: str, mods: list[str] | None = None) -> None:
    mods = [m for m in (mods or []) if m]
    for m in mods:
        key_down(m)
    key_down(name)
    key_up(name)
    for m in reversed(mods):
        key_up(m)


def type_text(text: str) -> None:
    """Types Unicode text, independent of the PC's keyboard layout."""
    events: list[INPUT] = []
    for ch in text:
        if ch == "\n":
            events += [_key(0x0D), _key(0x0D, flags=KEYEVENTF_KEYUP)]
            continue
        if ch == "\b":
            events += [_key(0x08), _key(0x08, flags=KEYEVENTF_KEYUP)]
            continue
        if ch == "\t":
            events += [_key(0x09), _key(0x09, flags=KEYEVENTF_KEYUP)]
            continue
        data = ch.encode("utf-16-le")
        for k in range(0, len(data), 2):  # handles surrogate pairs (emoji)
            unit = int.from_bytes(data[k:k + 2], "little")
            events += [_key(scan=unit, flags=KEYEVENTF_UNICODE),
                       _key(scan=unit, flags=KEYEVENTF_UNICODE | KEYEVENTF_KEYUP)]
    if events:
        _send(*events)


# ---------------------------------------------------------------- mouse
_BUTTONS = {
    "left": (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP),
    "right": (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP),
    "middle": (MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP),
}


def mouse_move(dx: int, dy: int) -> None:
    if dx or dy:
        _send(_mouse(MOUSEEVENTF_MOVE, dx, dy))


def mouse_button(button: str, down: bool) -> None:
    flags = _BUTTONS.get(button, _BUTTONS["left"])
    _send(_mouse(flags[0] if down else flags[1]))


def mouse_click(button: str = "left", count: int = 1) -> None:
    d, u = _BUTTONS.get(button, _BUTTONS["left"])
    _send(*[_mouse(f) for _ in range(max(1, min(count, 3))) for f in (d, u)])


def mouse_scroll(dy: int, dx: int = 0) -> None:
    """dy/dx in wheel units (120 = one notch). Positive dy scrolls up."""
    if dy:
        _send(_mouse(MOUSEEVENTF_WHEEL, data=dy))
    if dx:
        _send(_mouse(MOUSEEVENTF_HWHEEL, data=dx))


# ---------------------------------------------------------------- windows / apps
EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
user32.EnumWindows.argtypes = (EnumWindowsProc, wintypes.LPARAM)
user32.GetWindowTextLengthW.argtypes = (wintypes.HWND,)
user32.GetWindowTextW.argtypes = (wintypes.HWND, wintypes.LPWSTR, ctypes.c_int)
user32.IsWindowVisible.argtypes = (wintypes.HWND,)
user32.IsIconic.argtypes = (wintypes.HWND,)
user32.GetWindow.argtypes = (wintypes.HWND, wintypes.UINT)
user32.GetWindow.restype = wintypes.HWND
user32.GetWindowLongW.argtypes = (wintypes.HWND, ctypes.c_int)
user32.GetForegroundWindow.restype = wintypes.HWND
user32.GetWindowThreadProcessId.argtypes = (wintypes.HWND, ctypes.POINTER(wintypes.DWORD))
user32.SetForegroundWindow.argtypes = (wintypes.HWND,)
user32.ShowWindow.argtypes = (wintypes.HWND, ctypes.c_int)
user32.PostMessageW.argtypes = (wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)
user32.IsWindow.argtypes = (wintypes.HWND,)
user32.BringWindowToTop.argtypes = (wintypes.HWND,)
kernel32.OpenProcess.restype = wintypes.HANDLE
kernel32.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
kernel32.CloseHandle.argtypes = (wintypes.HANDLE,)
kernel32.QueryFullProcessImageNameW.argtypes = (wintypes.HANDLE, wintypes.DWORD, wintypes.LPWSTR,
                                                 ctypes.POINTER(wintypes.DWORD))
dwmapi.DwmGetWindowAttribute.argtypes = (wintypes.HWND, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD)

GW_OWNER = 4
GWL_EXSTYLE = -20
WS_EX_TOOLWINDOW = 0x00000080
DWMWA_CLOAKED = 14
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
SW_RESTORE = 9
WM_CLOSE = 0x0010
SKIP_EXES = {"textinputhost.exe", "applicationframehost.exe", "shellexperiencehost.exe",
             "searchhost.exe", "startmenuexperiencehost.exe", "systemsettingsbroker.exe"}


def _title(hwnd) -> str:
    n = user32.GetWindowTextLengthW(hwnd)
    buf = ctypes.create_unicode_buffer(n + 1)
    user32.GetWindowTextW(hwnd, buf, n + 1)
    return buf.value


def _exe_path(hwnd) -> str:
    pid = wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    h = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid.value)
    if not h:
        return ""
    try:
        size = wintypes.DWORD(1024)
        buf = ctypes.create_unicode_buffer(size.value)
        if kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(size)):
            return buf.value
        return ""
    finally:
        kernel32.CloseHandle(h)


_desc_cache: dict[str, str] = {}


def app_name(path: str) -> str:
    """Friendly app name from the exe's FileDescription (e.g. 'Windows Explorer')."""
    if not path:
        return ""
    if path in _desc_cache:
        return _desc_cache[path]
    name = os.path.splitext(os.path.basename(path))[0]
    try:
        size = version.GetFileVersionInfoSizeW(path, None)
        if size:
            data = ctypes.create_string_buffer(size)
            if version.GetFileVersionInfoW(path, 0, size, data):
                ptr, ln = ctypes.c_void_p(), wintypes.UINT()
                if version.VerQueryValueW(data, "\\VarFileInfo\\Translation", ctypes.byref(ptr), ctypes.byref(ln)) and ln.value:
                    lang, cp = ctypes.cast(ptr, ctypes.POINTER(wintypes.WORD * 2)).contents
                    key = f"\\StringFileInfo\\{lang:04x}{cp:04x}\\FileDescription"
                    sp = ctypes.c_wchar_p()
                    if version.VerQueryValueW(data, key, ctypes.byref(sp), ctypes.byref(ln)) and sp.value:
                        name = sp.value.strip() or name
    except Exception:
        pass
    _desc_cache[path] = name
    return name


def _is_cloaked(hwnd) -> bool:
    val = ctypes.c_int(0)
    dwmapi.DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, ctypes.byref(val), ctypes.sizeof(val))
    return bool(val.value)


def list_windows() -> list[dict]:
    out: list[dict] = []

    def cb(hwnd, _):
        if not user32.IsWindowVisible(hwnd) or user32.GetWindow(hwnd, GW_OWNER):
            return True
        if user32.GetWindowLongW(hwnd, GWL_EXSTYLE) & WS_EX_TOOLWINDOW or _is_cloaked(hwnd):
            return True
        title = _title(hwnd)
        if not title or title == "Program Manager":
            return True
        path = _exe_path(hwnd)
        if os.path.basename(path).lower() in SKIP_EXES:
            return True
        out.append({"id": int(hwnd), "title": title, "exe": path, "app": app_name(path),
                    "minimized": bool(user32.IsIconic(hwnd))})
        return True

    user32.EnumWindows(EnumWindowsProc(cb), 0)
    return out


def active_window() -> dict:
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return {"id": 0, "title": "", "app": "Desktop"}
    path = _exe_path(hwnd)
    app = app_name(path)
    if os.path.basename(path).lower() == "explorer.exe" and not _title(hwnd):
        app = "Desktop"
    return {"id": int(hwnd), "title": _title(hwnd), "app": app, "exe": path}


def focus_window(hwnd: int) -> None:
    if not user32.IsWindow(hwnd):
        return
    if user32.IsIconic(hwnd):
        user32.ShowWindow(hwnd, SW_RESTORE)
    # Windows only lets the foreground process change focus; a synthetic Alt tap unlocks it.
    key_down("alt")
    key_up("alt")
    user32.SetForegroundWindow(hwnd)
    user32.BringWindowToTop(hwnd)


def close_window(hwnd: int) -> None:
    if user32.IsWindow(hwnd):
        user32.PostMessageW(hwnd, WM_CLOSE, 0, 0)


# ---------------------------------------------------------------- icons (PowerShell, cached)
_icon_cache: dict[str, str] = {}
_icon_lock = threading.Lock()
_PS_ICON = r"""
Add-Type -AssemblyName System.Drawing
$out = @{}
foreach ($p in ($env:MR_PATHS | ConvertFrom-Json)) {
  try {
    $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($p)
    $bmp = $ico.ToBitmap(); $ms = New-Object IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $out[$p] = [Convert]::ToBase64String($ms.ToArray())
  } catch { $out[$p] = "" }
}
$out | ConvertTo-Json -Compress
"""


def icons_for(paths: list[str]) -> dict[str, str]:
    """Returns {exe_path: base64 png}. Extracts each exe's icon once and caches it."""
    with _icon_lock:
        missing = sorted({p for p in paths if p and p not in _icon_cache})
        if missing:
            try:
                env = dict(os.environ, MR_PATHS=json.dumps(missing))
                res = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", _PS_ICON],
                                     capture_output=True, text=True, timeout=20, env=env,
                                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                data = json.loads(res.stdout or "{}")
                if isinstance(data, dict):
                    _icon_cache.update({k: v or "" for k, v in data.items()})
            except Exception:
                pass
            for p in missing:
                _icon_cache.setdefault(p, "")
        return {p: _icon_cache.get(p, "") for p in paths if p}


# ---------------------------------------------------------------- power
powrprof.SetSuspendState.argtypes = (wintypes.BOOLEAN, wintypes.BOOLEAN, wintypes.BOOLEAN)


def power(action: str) -> None:
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    if action == "shutdown":
        subprocess.Popen(["shutdown", "/s", "/t", "0"], creationflags=flags)
    elif action == "restart":
        subprocess.Popen(["shutdown", "/r", "/t", "0"], creationflags=flags)
    elif action == "logoff":
        subprocess.Popen(["shutdown", "/l"], creationflags=flags)
    elif action == "lock":
        user32.LockWorkStation()
    elif action == "sleep":
        powrprof.SetSuspendState(False, False, False)
    else:
        raise ValueError(f"unknown power action {action!r}")


# ---------------------------------------------------------------- clipboard
CF_UNICODETEXT = 13
GMEM_MOVEABLE = 0x0002
user32.OpenClipboard.argtypes = (wintypes.HWND,)
user32.GetClipboardData.argtypes = (wintypes.UINT,)
user32.GetClipboardData.restype = wintypes.HANDLE
user32.SetClipboardData.argtypes = (wintypes.UINT, wintypes.HANDLE)
user32.SetClipboardData.restype = wintypes.HANDLE
kernel32.GlobalLock.argtypes = (wintypes.HGLOBAL,)
kernel32.GlobalLock.restype = wintypes.LPVOID
kernel32.GlobalUnlock.argtypes = (wintypes.HGLOBAL,)
kernel32.GlobalAlloc.argtypes = (wintypes.UINT, ctypes.c_size_t)
kernel32.GlobalAlloc.restype = wintypes.HGLOBAL


def _open_clipboard() -> bool:
    import time
    for _ in range(10):
        if user32.OpenClipboard(None):
            return True
        time.sleep(0.03)
    return False


def get_clipboard() -> str:
    if not _open_clipboard():
        return ""
    try:
        h = user32.GetClipboardData(CF_UNICODETEXT)
        if not h:
            return ""
        p = kernel32.GlobalLock(h)
        try:
            return ctypes.wstring_at(p) if p else ""
        finally:
            kernel32.GlobalUnlock(h)
    finally:
        user32.CloseClipboard()


def set_clipboard(text: str) -> None:
    data = text.encode("utf-16-le") + b"\x00\x00"
    if not _open_clipboard():
        raise RuntimeError("clipboard busy")
    try:
        user32.EmptyClipboard()
        h = kernel32.GlobalAlloc(GMEM_MOVEABLE, len(data))
        p = kernel32.GlobalLock(h)
        ctypes.memmove(p, data, len(data))
        kernel32.GlobalUnlock(h)
        user32.SetClipboardData(CF_UNICODETEXT, h)
    finally:
        user32.CloseClipboard()


def open_url(url: str) -> None:
    os.startfile(url)  # noqa: S606 - opens in the user's default browser
