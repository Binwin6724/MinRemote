"""Fallback backend for macOS / Linux using pynput (pip install pynput).

Mouse, keyboard, text, media keys, URLs and power are supported; the app switcher and
active-window title are Windows-only.
"""
from __future__ import annotations

import subprocess
import sys
import webbrowser

from pynput.keyboard import Controller as KB, Key
from pynput.mouse import Button, Controller as MS

_kb, _ms = KB(), MS()
_BTN = {"left": Button.left, "right": Button.right, "middle": Button.middle}
_SPECIAL = {
    "backspace": "backspace", "tab": "tab", "enter": "enter", "shift": "shift", "ctrl": "ctrl",
    "alt": "alt", "esc": "esc", "space": "space", "pgup": "page_up", "pgdn": "page_down",
    "end": "end", "home": "home", "left": "left", "up": "up", "right": "right", "down": "down",
    "delete": "delete", "insert": "insert", "win": "cmd", "capslock": "caps_lock",
    "volume_mute": "media_volume_mute", "volume_down": "media_volume_down",
    "volume_up": "media_volume_up", "media_next": "media_next", "media_prev": "media_previous",
    "media_play_pause": "media_play_pause", "printscreen": "print_screen", "menu": "menu",
}
_CHARS = {"semicolon": ";", "equals": "=", "comma": ",", "minus": "-", "period": ".", "slash": "/",
          "backquote": "`", "lbracket": "[", "backslash": "\\", "rbracket": "]", "quote": "'",
          "add": "+", "subtract": "-", "multiply": "*", "divide": "/", "decimal": "."}


def _k(name: str):
    name = name.lower()
    if sys.platform == "darwin" and name == "ctrl":
        name = "win"  # map Ctrl shortcuts (copy, new tab...) to Cmd on a Mac
    if name in _SPECIAL and hasattr(Key, _SPECIAL[name]):
        return getattr(Key, _SPECIAL[name])
    if name.startswith("f") and name[1:].isdigit():
        return getattr(Key, name)
    if name.startswith("num") and name[3:].isdigit():
        return name[3:]
    if name in _CHARS:
        return _CHARS[name]
    if len(name) == 1:
        return name
    raise ValueError(f"unknown key {name!r}")


def key_down(name): _kb.press(_k(name))
def key_up(name): _kb.release(_k(name))


def key_press(name, mods=None):
    mods = [m for m in (mods or []) if m]
    for m in mods:
        key_down(m)
    key_down(name)
    key_up(name)
    for m in reversed(mods):
        key_up(m)


def type_text(text):
    for ch in text:
        if ch == "\b":
            key_press("backspace")
        elif ch == "\n":
            key_press("enter")
        else:
            _kb.type(ch)


def mouse_move(dx, dy): _ms.move(dx, dy)
def mouse_button(button, down): (_ms.press if down else _ms.release)(_BTN.get(button, Button.left))
def mouse_click(button="left", count=1): _ms.click(_BTN.get(button, Button.left), count)
def mouse_scroll(dy, dx=0): _ms.scroll(dx / 120, dy / 120)


def list_windows(): return []
def active_window(): return {"id": 0, "title": "", "app": ""}
def focus_window(hwnd): pass
def close_window(hwnd): pass
def icons_for(paths): return {}
def open_url(url): webbrowser.open(url)


def power(action):
    mac = sys.platform == "darwin"
    cmds = {
        "shutdown": ["osascript", "-e", 'tell app "System Events" to shut down'] if mac else ["systemctl", "poweroff"],
        "restart": ["osascript", "-e", 'tell app "System Events" to restart'] if mac else ["systemctl", "reboot"],
        "sleep": ["pmset", "sleepnow"] if mac else ["systemctl", "suspend"],
        "logoff": ["osascript", "-e", 'tell app "System Events" to log out'] if mac else ["loginctl", "terminate-user", ""],
        "lock": ["pmset", "displaysleepnow"] if mac else ["loginctl", "lock-session"],
    }
    subprocess.Popen(cmds[action])


def get_clipboard():
    cmd = ["pbpaste"] if sys.platform == "darwin" else ["xclip", "-selection", "clipboard", "-o"]
    return subprocess.run(cmd, capture_output=True, text=True).stdout


def set_clipboard(text):
    cmd = ["pbcopy"] if sys.platform == "darwin" else ["xclip", "-selection", "clipboard"]
    subprocess.run(cmd, input=text, text=True)
