"""Captures the README phone screenshots from the web build's demo mode.

    npx expo export --platform web --output-dir dist
    python -m http.server 8090 --bind 127.0.0.1 --directory dist      (in another terminal)
    python scripts/screenshots.py

Drives headless Chrome over the DevTools protocol so the page gets an exact phone viewport
(the --window-size flag can't go below ~500px on Windows). Needs: pip install websockets
"""
import asyncio
import base64
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from websockets.asyncio.client import connect

BASE = "http://127.0.0.1:8090/"
OUT = Path(__file__).resolve().parents[2] / "docs" / "images"
CHROME = os.environ.get("CHROME", r"C:\Program Files\Google\Chrome\Application\chrome.exe")
W, H, SCALE = 390, 844, 2

SHOTS = {
    "phone-trackpad": "demo&tab=none&echo=Hello%20from%20my%20phone",
    "phone-keyboard": "demo&tab=none&mods=1&echo=Ctrl%2BC",
    "phone-media": "demo&tab=media",
    "phone-apps": "demo&tab=apps",
    "phone-browser": "demo&tab=browser",
    "phone-fn": "demo&tab=fn",
    "phone-power": "demo&tab=power&mods=1",
    "phone-clipboard": "demo&tab=clipboard",
    "phone-settings": "demo&tab=menu",
    "phone-computers": "demo=list",
}


async def capture(ws_url: str) -> None:
    async with connect(ws_url, max_size=50_000_000) as ws:
        n = 0

        async def cmd(method, **params):
            nonlocal n
            n += 1
            my = n
            await ws.send(json.dumps({"id": my, "method": method, "params": params}))
            while True:
                m = json.loads(await ws.recv())
                if m.get("id") == my:
                    return m.get("result", {})

        await cmd("Emulation.setDeviceMetricsOverride", width=W, height=H, deviceScaleFactor=SCALE, mobile=True)
        await cmd("Emulation.setEmulatedMedia", features=[{"name": "prefers-color-scheme", "value": "dark"}])
        for name, query in SHOTS.items():
            await cmd("Page.navigate", url=BASE + "?" + query)
            await asyncio.sleep(3.5)  # bundle load + sample data + fonts
            shot = await cmd("Page.captureScreenshot", format="png")
            (OUT / f"{name}.png").write_bytes(base64.b64decode(shot["data"]))
            print("saved", name)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    prof = tempfile.mkdtemp(prefix="mr-chrome-")
    proc = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
                             "--remote-debugging-port=9333", f"--user-data-dir={prof}", "about:blank"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                tabs = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json"))
                page = next(t for t in tabs if t["type"] == "page")
                break
            except Exception:
                time.sleep(0.2)
        else:
            sys.exit("Chrome did not start")
        asyncio.run(capture(page["webSocketDebuggerUrl"]))
    finally:
        proc.terminate()


if __name__ == "__main__":
    main()
