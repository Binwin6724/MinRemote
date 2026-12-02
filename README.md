# MinRemote

Control your laptop from your phone over Wi‑Fi: trackpad, keyboard, media keys, app switcher,
browser controls, function keys/numpad, power and clipboard.

```
 ┌──────────────────────┐   WebSocket (JSON) on port 8765   ┌──────────────────────────┐
 │ MinRemote app        │ ────────────────────────────────▶ │ MinRemote server (Python)│
 │ iOS + Android (Expo) │ ◀──── active window, apps, clip ─ │ Win32 SendInput / ctypes │
 └──────────────────────┘                                   └──────────────────────────┘
```

| Folder    | What it is |
|-----------|------------|
| `server/` | Desktop server. Full support on Windows (no extra native packages). Basic mouse/keyboard/media on macOS & Linux via `pynput`. |
| `app/`    | React Native / Expo app (one codebase for iOS and Android). |

## 1. Windows app (recommended)

`server\dist\MinRemote\MinRemote.exe` (or the single-file `server\dist\MinRemote-portable.exe`)
needs no Python. It runs in the **system tray** (next to the clock):

- First launch opens the **pairing window**: QR code, address and PIN. Closing it keeps MinRemote running.
- Tray menu: *Show pairing code* (also double-click the icon), *Start with Windows*, *New PIN*,
  *Rename computer*, *Allow through firewall* (asks for admin), *Open log folder*, *Quit*.
- A notification appears when a phone connects or a wrong PIN is entered.
- When Windows asks about network access the first time, click **Allow**.
- Logs and config: `%USERPROFILE%\.minremote\`.

Build it yourself (Python 3.10+):

```powershell
cd D:\MinRemote\server
python -m pip install -r requirements.txt pyinstaller pystray pillow
python build.py
```

If [Inno Setup 6](https://jrsoftware.org/isinfo.php) is installed, `build.py` also produces
`dist\MinRemote-Setup.exe` (Start menu shortcut, optional autostart, firewall rule, uninstaller) from
`installer\MinRemote.iss`. The exe isn't code-signed, so SmartScreen shows "Windows protected your PC" →
*More info* → *Run anyway*.

## 1b. Run the server as a script (any OS)

Needs Python 3.10+.

```powershell
cd D:\MinRemote\server
python -m pip install -r requirements.txt
python run_server.py
```

(or double‑click `server\start.bat`). It prints the computer's address, a 6‑digit **PIN** and a
**QR code**. The PIN is saved in `%USERPROFILE%\.minremote\config.json`.

Options: `--port 8765`, `--name "Living room PC"`, `--new-pin`, `-v`.

**Firewall:** the first time, Windows asks whether to allow Python on networks — allow **Private
networks**. If you missed it, run this once in an *administrator* PowerShell:

```powershell
New-NetFirewallRule -DisplayName "MinRemote" -Direction Inbound -Protocol TCP -LocalPort 8765 -Action Allow -Profile Private
```

Make sure your Wi‑Fi is set to a *Private* network in Windows settings.

## 2. Run the app on your phone

```powershell
cd D:\MinRemote\app
npm install
npx expo start
```

Scan the Expo QR code with **Expo Go** (Android) or the iPhone Camera app. Every module the app
uses (camera, network, haptics, clipboard) is bundled in Expo Go, so no native build is needed
for development.

### Pairing
- **Scan QR**: tap the QR icon in the app and scan the code in the server window. Scanning it with the
  phone's own camera also works once the real app is installed (it opens `minremote://connect…`).
- **Auto‑discover**: the app scans your Wi‑Fi subnet and lists servers it finds; tap one and enter the PIN.
- **Manual**: tap **+** and enter the IP, port and PIN.

## 3. Build installable apps (iOS & Android)

Uses Expo Application Services (cloud builds, no Android Studio/Xcode needed):

```powershell
cd D:\MinRemote\app
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios
```

- Android `preview` gives an `.apk` you can install directly. Use the `production` profile for a Play Store `.aab`.
- iOS requires an Apple Developer account ($99/yr) for device installs and the App Store.
- Bundle ID / package name: `com.minremote.app` — change it in `app/app.json` before publishing.
- `app.json` already allows plain `ws://` LAN traffic (Android `usesCleartextTraffic`, iOS
  `NSAllowsLocalNetworking`) and declares the iOS Local Network and Camera permission texts.

## Features (mapping to the screens)

| Tab | What it does |
|-----|--------------|
| Header | Computer name · active app (with icon). Tap to switch computer. |
| Trackpad | Drag = move (with acceleration) · tap = left click · two‑finger tap = right click · two‑finger drag = scroll · long‑press then drag = drag & drop. Right strip = scroll wheel (▲▼ = one notch). Bottom bar = left / middle / right buttons (hold to drag). |
| ☰ Settings | Pointer speed, scroll speed, natural scrolling, haptics, keep screen on, switch computer. |
| ▶ Media | Volume ±, previous/next, play/pause, mute, stop, close active window (Alt+F4). |
| ▭ Apps | Open windows with their icons. Tap = switch to it. Long‑press = close. |
| 🌐 Browser | Back, forward, new tab, full screen, close tab, zoom −/+, reload, home, new window, bookmarks (✎ to add/edit; opens in the PC's default browser). |
| ⌨ Keyboard | Phone keyboard types on the PC (Unicode/emoji, backspace, enter). |
| Fn | Esc, Tab, Insert/Home/PgUp/Delete/End/PgDn, arrows, F1–F12, and a **FN/NUM** toggle to turn the right block into a numpad. |
| Ctrl | Toggles the modifier row: Shift, Ctrl, Win, Alt (tap to latch for the next key/click, e.g. Ctrl then `c`), Task View, Show Desktop, Minimize. Long‑press Win opens Start. |
| ⏻ Power | Shutdown, Sleep, Restart, Logoff, Lock (destructive ones ask first). |
| 📋 Clipboard | Copy to computer / Copy from computer. |

## Protocol

JSON text frames over `ws://<pc>:8765`. `GET /info` on the same port returns
`{"app":"minremote","name":…}` (used for discovery).

| Phone → PC | |
|---|---|
| `{t:"auth", pin, device}` | must be first; 5 wrong PINs closes the connection |
| `{t:"move", dx, dy}` / `{t:"scroll", dy, dx}` | relative pixels / wheel units (120 = one notch) |
| `{t:"click", b, n}` / `{t:"down"\|"up", b}` | `b` = left/right/middle |
| `{t:"text", s}` / `{t:"key", k, mods}` / `{t:"keydown"\|"keyup", k}` | key names in `server/minremote/win.py` (`VK`) |
| `{t:"media", a}` | vol_up, vol_down, mute, play_pause, next, prev, stop |
| `{t:"apps"}` / `{t:"focus", id}` / `{t:"close_win", id}` | window list / switch / close |
| `{t:"open", url}` | http(s) only |
| `{t:"power", a}` | shutdown, restart, sleep, logoff, lock |
| `{t:"clip_set", s}` / `{t:"clip_get"}` | clipboard |

PC → phone: `hello`, `auth_ok`, `auth_fail`, `active {app,title,icon}`, `apps {list}`, `icons {exe: base64png}`, `clip {s}`, `error {msg}`.

## Security notes
- Anyone on the same network who knows the PIN can control the PC. Keep the PIN private; rotate it with `--new-pin`.
- Traffic is not encrypted (LAN only). Don't expose port 8765 to the internet.
- Keys/buttons held by a phone are released automatically when it disconnects.
