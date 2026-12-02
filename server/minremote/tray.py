"""MinRemote for Windows: system-tray app that runs the server in the background.

- Tray icon with: Show pairing code, Start with Windows, New PIN, Rename, Allow through firewall, Quit
- Pairing window with QR code, address and PIN
- Notification when a phone connects
"""
from __future__ import annotations

import ctypes
import logging
import os
import queue
import secrets
import sys
import tkinter as tk
import winreg
from pathlib import Path
from tkinter import messagebox, simpledialog

import pystray
import qrcode
from PIL import Image, ImageTk

from . import server as core

APP = "MinRemote"
RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
BG, SURFACE, TEXT, DIM, ACCENT = "#16181b", "#22252a", "#f2f3f5", "#9aa0a6", "#8cc63f"


def resource(name: str) -> Path:
    base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
    return base / "assets" / name


# ---------------------------------------------------------------- autostart
def launch_command() -> str:
    if getattr(sys, "frozen", False):
        return f'"{sys.executable}" --minimized'
    pyw = Path(sys.executable).with_name("pythonw.exe")
    script = Path(__file__).resolve().parent.parent / "run_tray.py"
    return f'"{pyw if pyw.exists() else sys.executable}" "{script}" --minimized'


def autostart_enabled() -> bool:
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY) as k:
            winreg.QueryValueEx(k, APP)
            return True
    except OSError:
        return False


def set_autostart(on: bool) -> None:
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as k:
        if on:
            winreg.SetValueEx(k, APP, 0, winreg.REG_SZ, launch_command())
        else:
            try:
                winreg.DeleteValue(k, APP)
            except FileNotFoundError:
                pass


def allow_firewall(port: int) -> None:
    """Adds an inbound rule for private networks. Windows shows a UAC prompt for the user to approve."""
    args = (f'advfirewall firewall add rule name="{APP}" dir=in action=allow protocol=TCP '
            f'localport={port} profile=private')
    ctypes.windll.shell32.ShellExecuteW(None, "runas", "netsh", args, None, 0)


# ---------------------------------------------------------------- app
class TrayApp:
    def __init__(self, start_hidden: bool):
        self.cfg = core.load_config()
        self.port = int(self.cfg.get("port", 8765))
        self.phones: dict[str, str] = {}  # peer ip -> device
        self.events: queue.Queue = queue.Queue()
        self.win: tk.Toplevel | None = None

        self.root = tk.Tk()
        self.root.withdraw()
        self.root.title(APP)
        self.icon_img = Image.open(resource("minremote.ico"))
        try:
            self.root.iconbitmap(default=str(resource("minremote.ico")))
        except tk.TclError:
            pass

        self.server = core.BackgroundServer(self.cfg, self.port, notify=self._on_server_event)
        if not self.server.start():
            messagebox.showerror(APP, f"MinRemote could not start.\n\n{self.server.error}")
            raise SystemExit(1)
        logging.info("Server listening on port %d", self.port)

        self.tray = pystray.Icon(APP, self.icon_img, self._tooltip(), menu=self._menu())
        self.tray.run_detached()
        self.root.after(100, self._pump)
        first_run = not self.cfg.get("seen_window")
        if not start_hidden or first_run:
            self.root.after(300, self.show_window)

    # -- thread-safe bridge: tray/server threads put callables, Tk thread runs them
    def call(self, fn, *a) -> None:
        self.events.put((fn, a))

    def _pump(self) -> None:
        try:
            while True:
                fn, a = self.events.get_nowait()
                fn(*a)
        except queue.Empty:
            pass
        self.root.after(100, self._pump)

    def _on_server_event(self, kind: str, device: str, peer: str) -> None:
        self.call(self._handle_event, kind, device, peer)

    def _handle_event(self, kind: str, device: str, peer: str) -> None:
        if kind == "paired":
            self.phones[peer] = device
            self.tray.notify(f"{device} ({peer}) is now controlling this PC.", "Phone connected")
        elif kind == "disconnected":
            self.phones.pop(peer, None)
        elif kind == "bad_pin":
            self.tray.notify(f"A phone at {peer} entered the wrong PIN.", "MinRemote")
        self.tray.title = self._tooltip()
        self._refresh_window()

    def _tooltip(self) -> str:
        n = len(self.phones)
        return f"{APP} – " + (f"{n} phone{'s' if n > 1 else ''} connected" if n else "waiting for phone")

    def _menu(self) -> pystray.Menu:
        I = pystray.MenuItem
        return pystray.Menu(
            I("Show pairing code", lambda: self.call(self.show_window), default=True),
            pystray.Menu.SEPARATOR,
            I("Start with Windows", lambda: self.call(self.toggle_autostart), checked=lambda _: autostart_enabled()),
            I("New PIN", lambda: self.call(self.new_pin)),
            I("Rename computer…", lambda: self.call(self.rename)),
            I("Allow through firewall…", lambda: self.call(allow_firewall, self.port)),
            I("Open log folder", lambda: self.call(os.startfile, str(core.CONFIG_PATH.parent))),
            pystray.Menu.SEPARATOR,
            I("Quit MinRemote", lambda: self.call(self.quit)),
        )

    # -- actions
    def toggle_autostart(self) -> None:
        set_autostart(not autostart_enabled())
        self.tray.update_menu()
        self._refresh_window()

    def new_pin(self) -> None:
        if not messagebox.askyesno(APP, "Create a new PIN?\n\nPhones paired with the old PIN must pair again."):
            return
        self.cfg["pin"] = f"{secrets.randbelow(1_000_000):06d}"  # sessions read cfg live
        core.save_config(self.cfg)
        self._refresh_window()

    def rename(self) -> None:
        name = simpledialog.askstring(APP, "Name shown on the phone:", initialvalue=self.cfg["name"], parent=self.win or self.root)
        if name and name.strip():
            self.cfg["name"] = name.strip()[:40]
            core.save_config(self.cfg)
            self._refresh_window()

    def quit(self) -> None:
        self.tray.stop()
        self.server.stop()
        self.root.destroy()

    # -- pairing window
    def show_window(self) -> None:
        if not self.cfg.get("seen_window"):
            self.cfg["seen_window"] = True
            core.save_config(self.cfg)
        if self.win and self.win.winfo_exists():
            self.win.deiconify()
            self.win.lift()
            self.win.focus_force()
            return
        w = tk.Toplevel(self.root, bg=BG)
        w.title(f"{APP} – pair your phone")
        w.resizable(False, False)
        w.protocol("WM_DELETE_WINDOW", w.withdraw)  # closing hides; MinRemote keeps running in the tray
        self.win = w
        self.body = tk.Frame(w, bg=BG, padx=28, pady=22)
        self.body.pack()
        self._refresh_window()
        w.update_idletasks()
        x = (w.winfo_screenwidth() - w.winfo_width()) // 2
        y = (w.winfo_screenheight() - w.winfo_height()) // 3
        w.geometry(f"+{x}+{y}")
        w.lift()
        w.focus_force()

    def _refresh_window(self) -> None:
        if not (self.win and self.win.winfo_exists()):
            return
        for c in self.body.winfo_children():
            c.destroy()
        ips = core.advertised_ips(self.cfg)
        b = self.body
        tk.Label(b, text="Pair your phone", bg=BG, fg=TEXT, font=("Segoe UI Semibold", 17)).pack(anchor="w")
        tk.Label(b, text="In the MinRemote app, tap the QR icon and scan this code.", bg=BG, fg=DIM,
                 font=("Segoe UI", 10)).pack(anchor="w", pady=(2, 14))

        qr = qrcode.QRCode(border=2, box_size=7)
        qr.add_data(core.pairing_link(self.cfg, self.port, ips[0]))
        qr.make(fit=True)
        self._qr_photo = ImageTk.PhotoImage(qr.make_image(fill_color="black", back_color="white").get_image())
        tk.Label(b, image=self._qr_photo, bg="white", bd=0).pack()

        info = tk.Frame(b, bg=SURFACE, padx=16, pady=12)
        info.pack(fill="x", pady=(16, 10))
        rows = [("Computer", self.cfg["name"]), ("Address", ", ".join(f"{ip}:{self.port}" for ip in ips[:2]))]
        for label, val in rows:
            r = tk.Frame(info, bg=SURFACE)
            r.pack(fill="x", pady=2)
            tk.Label(r, text=label, width=10, anchor="w", bg=SURFACE, fg=DIM, font=("Segoe UI", 10)).pack(side="left")
            tk.Label(r, text=val, anchor="w", bg=SURFACE, fg=TEXT, font=("Segoe UI", 10)).pack(side="left")
        r = tk.Frame(info, bg=SURFACE)
        r.pack(fill="x", pady=(6, 0))
        tk.Label(r, text="PIN", width=10, anchor="w", bg=SURFACE, fg=DIM, font=("Segoe UI", 10)).pack(side="left")
        tk.Label(r, text=" ".join(self.cfg["pin"]), bg=SURFACE, fg=ACCENT, font=("Consolas", 22, "bold")).pack(side="left")

        status = (", ".join(f"{d} ({ip})" for ip, d in self.phones.items()) if self.phones else "No phone connected")
        tk.Label(b, text=("● " if self.phones else "○ ") + status, bg=BG, fg=ACCENT if self.phones else DIM,
                 font=("Segoe UI", 10), wraplength=320, justify="left").pack(anchor="w")

        self._auto_var = tk.BooleanVar(value=autostart_enabled())
        tk.Checkbutton(b, text="Start MinRemote with Windows", variable=self._auto_var, command=self.toggle_autostart,
                       bg=BG, fg=TEXT, selectcolor=SURFACE, activebackground=BG, activeforeground=TEXT,
                       font=("Segoe UI", 10), bd=0, highlightthickness=0).pack(anchor="w", pady=(10, 4))

        btns = tk.Frame(b, bg=BG)
        btns.pack(fill="x", pady=(8, 0))
        for text, cmd in (("New PIN", self.new_pin), ("Rename", self.rename), ("Hide", self.win.withdraw)):
            tk.Button(btns, text=text, command=cmd, bg=SURFACE, fg=TEXT, activebackground="#3b3f45",
                      activeforeground=TEXT, relief="flat", padx=14, pady=6, font=("Segoe UI", 10),
                      cursor="hand2").pack(side="left", padx=(0, 8))
        tk.Label(b, text="Closing this window keeps MinRemote running in the tray.", bg=BG, fg=DIM,
                 font=("Segoe UI", 9)).pack(anchor="w", pady=(12, 0))

    def run(self) -> None:
        self.root.mainloop()


def single_instance() -> bool:
    # one instance per config file (MINREMOTE_CONFIG lets a second profile run side by side)
    import hashlib

    tag = hashlib.sha1(str(core.CONFIG_PATH).lower().encode()).hexdigest()[:12]
    ctypes.windll.kernel32.CreateMutexW(None, False, f"Local\\MinRemoteTray-{tag}")
    return ctypes.windll.kernel32.GetLastError() != 183  # ERROR_ALREADY_EXISTS


def main() -> None:
    core.CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(filename=core.CONFIG_PATH.parent / "minremote.log", level=logging.INFO,
                        format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("websockets").setLevel(logging.WARNING)
    if "--autostart" in sys.argv:  # used by the installer / uninstaller: set and exit
        i = sys.argv.index("--autostart")
        set_autostart(len(sys.argv) > i + 1 and sys.argv[i + 1] == "on")
        return
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)  # crisp text on high-DPI laptop screens
    except Exception:
        pass
    if not single_instance():
        ctypes.windll.user32.MessageBoxW(None, "MinRemote is already running.\nLook for its icon in the system tray "
                                         "(next to the clock).", APP, 0x40)
        return
    try:
        TrayApp(start_hidden="--minimized" in sys.argv).run()
    except SystemExit:
        raise
    except Exception:
        logging.exception("MinRemote crashed")
        raise


if __name__ == "__main__":
    main()
