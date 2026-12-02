"""MinRemote desktop server.

Run it on the laptop, then connect from the MinRemote phone app on the same Wi-Fi.
Protocol: JSON messages over a WebSocket on port 8765 (see README.md).
"""
from __future__ import annotations

import argparse
import asyncio
import json
import logging
import os
import platform
import secrets
import socket
import sys
import urllib.parse
from http import HTTPStatus
from pathlib import Path

from websockets.asyncio.server import ServerConnection, serve
from websockets.exceptions import ConnectionClosed

if sys.platform == "win32":
    from . import win as backend
else:
    from . import other as backend

VERSION = "1.0.0"
log = logging.getLogger("minremote")
CONFIG_PATH = Path(os.environ.get("MINREMOTE_CONFIG", Path.home() / ".minremote" / "config.json"))
MAX_TEXT = 10_000
MAX_FAILED_AUTH = 5


# ---------------------------------------------------------------- config
def load_config() -> dict:
    try:
        cfg = json.loads(CONFIG_PATH.read_text("utf-8"))
    except (OSError, ValueError):
        cfg = {}
    changed = False
    if not cfg.get("pin"):
        cfg["pin"] = f"{secrets.randbelow(1_000_000):06d}"
        changed = True
    if not cfg.get("name"):
        cfg["name"] = platform.node() or "My Computer"
        changed = True
    if changed:
        CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
        CONFIG_PATH.write_text(json.dumps(cfg, indent=2), "utf-8")
    return cfg


def local_ips() -> list[str]:
    ips: list[str] = []
    try:  # the interface used for the default route is the one the phone can reach
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip not in ips and not ip.startswith("127.") and not ip.startswith("169.254."):
                ips.append(ip)
    except OSError:
        pass
    return ips or ["127.0.0.1"]


# ---------------------------------------------------------------- session
class Session:
    """One connected phone. Every input call runs in a worker thread so the event loop never blocks."""

    def __init__(self, ws: ServerConnection, cfg: dict, notify=None):
        self.ws, self.cfg = ws, cfg
        self.notify = notify or (lambda *a: None)
        self.authed = False
        self.failed = 0
        self.fx = self.fy = 0.0  # sub-pixel remainders
        self.sx = self.sy = 0.0
        self.held: set[str] = set()  # mouse buttons / keys currently held down by this phone

    async def send(self, msg: dict) -> None:
        try:
            await self.ws.send(json.dumps(msg))
        except ConnectionClosed:
            pass

    async def run(self) -> None:
        peer = self.ws.remote_address[0] if self.ws.remote_address else "?"
        await self.send({"t": "hello", "name": self.cfg["name"], "version": VERSION, "os": sys.platform})
        pusher = None
        try:
            async for raw in self.ws:
                if isinstance(raw, bytes) or len(raw) > MAX_TEXT * 4:
                    continue
                try:
                    msg = json.loads(raw)
                    if not isinstance(msg, dict):
                        continue
                except ValueError:
                    continue
                if not self.authed:
                    if msg.get("t") != "auth":
                        continue
                    if secrets.compare_digest(str(msg.get("pin", "")), self.cfg["pin"]):
                        self.authed = True
                        log.info("Paired with %s (%s)", msg.get("device", "phone"), peer)
                        self.notify("paired", str(msg.get("device", "phone"))[:60], peer)
                        await self.send({"t": "auth_ok", "name": self.cfg["name"]})
                        pusher = asyncio.create_task(self.push_active())
                    else:
                        self.failed += 1
                        log.warning("Wrong PIN from %s (%d/%d)", peer, self.failed, MAX_FAILED_AUTH)
                        self.notify("bad_pin", "", peer)
                        await self.send({"t": "auth_fail"})
                        if self.failed >= MAX_FAILED_AUTH:
                            await self.ws.close(4003, "too many attempts")
                            return
                    continue
                try:
                    await self.handle(msg)
                except Exception as e:  # one bad message must not kill the session
                    log.debug("error handling %s: %s", msg.get("t"), e)
                    await self.send({"t": "error", "msg": str(e)})
        except ConnectionClosed:
            pass
        finally:
            if pusher:
                pusher.cancel()
            await self.release_all()
            if self.authed:
                log.info("Disconnected %s", peer)
                self.notify("disconnected", "", peer)

    async def release_all(self) -> None:
        for item in list(self.held):
            kind, name = item.split(":", 1)
            try:
                if kind == "btn":
                    await asyncio.to_thread(backend.mouse_button, name, False)
                else:
                    await asyncio.to_thread(backend.key_up, name)
            except Exception:
                pass
        self.held.clear()

    async def push_active(self) -> None:
        last = None
        while True:
            try:
                info = await asyncio.to_thread(backend.active_window)
                key = (info.get("app"), info.get("title"))
                if key != last:
                    last = key
                    exe = info.get("exe", "")
                    icon = (await asyncio.to_thread(backend.icons_for, [exe])).get(exe, "") if exe else ""
                    await self.send({"t": "active", "app": info.get("app", ""), "title": info.get("title", ""),
                                     "icon": icon})
            except Exception:
                pass
            await asyncio.sleep(1.0)

    async def handle(self, m: dict) -> None:
        t = m.get("t")
        call = asyncio.to_thread
        if t == "move":
            self.fx += float(m.get("dx", 0))
            self.fy += float(m.get("dy", 0))
            dx, dy = int(self.fx), int(self.fy)
            self.fx -= dx
            self.fy -= dy
            backend.mouse_move(dx, dy)  # tiny + hot path: call directly for lowest latency
        elif t == "scroll":
            self.sy += float(m.get("dy", 0))
            self.sx += float(m.get("dx", 0))
            dy, dx = int(self.sy), int(self.sx)
            self.sy -= dy
            self.sx -= dx
            backend.mouse_scroll(dy, dx)
        elif t == "click":
            await call(backend.mouse_click, str(m.get("b", "left")), int(m.get("n", 1)))
        elif t in ("down", "up"):
            b = str(m.get("b", "left"))
            await call(backend.mouse_button, b, t == "down")
            (self.held.add if t == "down" else self.held.discard)(f"btn:{b}")
        elif t == "text":
            await call(backend.type_text, str(m.get("s", ""))[:MAX_TEXT])
        elif t == "key":
            mods = m.get("mods") or []
            await call(backend.key_press, str(m["k"]), [str(x) for x in mods][:4])
        elif t in ("keydown", "keyup"):
            k = str(m["k"])
            await call(backend.key_down if t == "keydown" else backend.key_up, k)
            (self.held.add if t == "keydown" else self.held.discard)(f"key:{k}")
        elif t == "media":
            await call(backend.key_press, {
                "vol_up": "volume_up", "vol_down": "volume_down", "mute": "volume_mute",
                "play_pause": "media_play_pause", "next": "media_next", "prev": "media_prev",
                "stop": "media_stop",
            }[m["a"]])
        elif t == "apps":
            wins = await call(backend.list_windows)
            await self.send({"t": "apps", "list": [{k: w[k] for k in ("id", "title", "app", "exe")} for w in wins]})
            icons = await call(backend.icons_for, [w["exe"] for w in wins])
            if icons:
                await self.send({"t": "icons", "icons": icons})
        elif t == "focus":
            await call(backend.focus_window, int(m["id"]))
        elif t == "close_win":
            await call(backend.close_window, int(m["id"]))
        elif t == "open":
            url = str(m.get("url", ""))
            if urllib.parse.urlparse(url).scheme not in ("http", "https"):
                raise ValueError("only http(s) links can be opened")
            await call(backend.open_url, url)
        elif t == "power":
            log.info("Power action: %s", m.get("a"))
            await call(backend.power, str(m["a"]))
        elif t == "clip_set":
            await call(backend.set_clipboard, str(m.get("s", ""))[:1_000_000])
            await self.send({"t": "clip_set_ok"})
        elif t == "clip_get":
            await self.send({"t": "clip", "s": await call(backend.get_clipboard)})
        elif t == "ping":
            await self.send({"t": "pong", "ts": m.get("ts")})


# ---------------------------------------------------------------- server
def make_process_request(cfg: dict):
    def process_request(connection, request):
        # Plain HTTP GET /info lets the phone find this PC by scanning the local network.
        if request.path.startswith("/info"):
            body = json.dumps({"app": "minremote", "name": cfg["name"], "version": VERSION, "os": sys.platform})
            resp = connection.respond(HTTPStatus.OK, body)
            resp.headers["Content-Type"] = "application/json"
            return resp
        return None
    return process_request


def save_config(cfg: dict) -> None:
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2), "utf-8")


def advertised_ips(cfg: dict) -> list[str]:
    """Addresses to show / put in the QR code. Set "host" in config.json to pick one
    (useful when VPN or virtual adapters make auto-detection choose the wrong one)."""
    host = str(cfg.get("host") or "").strip()
    return [host] if host else local_ips()


def pairing_link(cfg: dict, port: int, ip: str | None = None) -> str:
    ip = ip or advertised_ips(cfg)[0]
    return f"minremote://connect?host={ip}&port={port}&pin={cfg['pin']}&name={urllib.parse.quote(cfg['name'])}"


class BackgroundServer:
    """Runs the WebSocket server on its own thread (used by the tray app)."""

    def __init__(self, cfg: dict, port: int, notify=None, host: str = "0.0.0.0"):
        import threading

        self.cfg, self.port, self.host, self.notify = cfg, port, host, notify
        self.error: str | None = None
        self.ready = threading.Event()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._stop: asyncio.Event | None = None
        self._thread = threading.Thread(target=self._run, name="minremote-server", daemon=True)

    def start(self, timeout: float = 5.0) -> bool:
        self._thread.start()
        self.ready.wait(timeout)
        return self.error is None

    def _run(self) -> None:
        self._loop = asyncio.new_event_loop()
        asyncio.set_event_loop(self._loop)
        try:
            self._loop.run_until_complete(self._serve())
        except OSError as e:
            self.error = (f"Port {self.port} is already in use. Is MinRemote already running?"
                          if getattr(e, "winerror", None) == 10048 or e.errno in (98, 10048) else str(e))
        except Exception as e:  # surface any startup failure to the UI
            self.error = str(e)
        finally:
            self.ready.set()

    async def _serve(self) -> None:
        self._stop = asyncio.Event()

        async def handler(ws: ServerConnection):
            await Session(ws, self.cfg, self.notify).run()

        async with serve(handler, self.host, self.port, process_request=make_process_request(self.cfg),
                         max_size=2 * 1024 * 1024, ping_interval=20, ping_timeout=20, compression=None):
            self.ready.set()
            await self._stop.wait()

    def stop(self) -> None:
        if self._loop and self._stop:
            self._loop.call_soon_threadsafe(self._stop.set)
        self._thread.join(timeout=3)


def print_banner(cfg: dict, port: int) -> None:
    ips = advertised_ips(cfg)
    link = pairing_link(cfg, port, ips[0])
    print()
    print("  MinRemote server", VERSION)
    print("  ---------------------------------------------")
    print(f"  Computer name : {cfg['name']}")
    for ip in ips:
        print(f"  Address       : {ip}:{port}")
    print(f"  PIN           : {cfg['pin']}")
    print("  ---------------------------------------------")
    try:
        import qrcode

        qr = qrcode.QRCode(border=1)
        qr.add_data(link)
        qr.make(fit=True)
        print("  Scan this with the MinRemote app (Add computer > Scan QR):\n")
        qr.print_ascii(invert=True)
    except ImportError:
        print("  (pip install qrcode to show a QR code here)")
    print(f"  Config file: {CONFIG_PATH}")
    print("  Phone and computer must be on the same Wi-Fi. Press Ctrl+C to stop.\n")


async def main_async(host: str, port: int) -> None:
    cfg = load_config()
    print_banner(cfg, port)

    async def handler(ws: ServerConnection):
        await Session(ws, cfg).run()

    async with serve(handler, host, port, process_request=make_process_request(cfg),
                     max_size=2 * 1024 * 1024, ping_interval=20, ping_timeout=20, compression=None) as srv:
        await srv.serve_forever()


def main() -> None:
    ap = argparse.ArgumentParser(description="MinRemote desktop server")
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--port", type=int, default=int(os.environ.get("MINREMOTE_PORT", 8765)))
    ap.add_argument("--new-pin", action="store_true", help="generate a new pairing PIN")
    ap.add_argument("--name", help="computer name shown in the app")
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO,
                        format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    logging.getLogger("websockets").setLevel(logging.WARNING)
    if args.new_pin or args.name:
        cfg = load_config()
        if args.new_pin:
            cfg["pin"] = f"{secrets.randbelow(1_000_000):06d}"
        if args.name:
            cfg["name"] = args.name
        save_config(cfg)
    try:
        asyncio.run(main_async(args.host, args.port))
    except KeyboardInterrupt:
        print("Stopped.")


if __name__ == "__main__":
    main()
