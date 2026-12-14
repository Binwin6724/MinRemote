<div align="center">

<img src="docs/images/icon.png" width="128" alt="MinRemote icon">

# MinRemote

**Your phone is the remote for your computer.**

A trackpad, keyboard and media remote for your Windows PC, on your iPhone or Android phone.<br>
Move the mouse, type, switch apps, control music and the browser, sync the clipboard and put the PC to sleep, all over your Wi-Fi.<br>
Everything runs locally. No accounts, no cloud, no ads, no subscription.

[![Download](https://img.shields.io/badge/Download-MinRemote-8cc63f?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Binwin6724/MinRemote/releases/latest)

![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows)
![iOS & Android](https://img.shields.io/badge/phones-iOS%20%7C%20Android-14d3a0)
![App: Expo + React Native](https://img.shields.io/badge/app-Expo%20%2B%20React%20Native-000020?logo=expo&logoColor=white)
![Desktop: Python](https://img.shields.io/badge/desktop-Python-3776AB?logo=python&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

<img src="docs/images/overview.png" alt="MinRemote on a phone and the Windows pairing window" width="900">

</div>

---

## Why MinRemote?

Remote apps like Unified Remote show how handy it is to control a computer from the couch. MinRemote is an open-source take on that idea, with no ads, no account and nothing leaving your home network:

- 🖱️ **A real trackpad.** Move with acceleration, tap to click, two-finger tap to right-click, two-finger drag to scroll, long-press to drag and drop. Plus a scroll strip and left / middle / right buttons.
- ⌨️ **Type with your phone's keyboard.** Any language and emoji, with what you type shown big on the trackpad so you can see it from across the room. Shortcuts like **Ctrl+C** or **Alt+Tab** with sticky Shift / Ctrl / Win / Alt.
- 🎵 **Media and apps.** Volume, play/pause and track controls; a live list of open windows with their icons to switch or close; browser controls with your own bookmarks.
- 🔢 **Every key a laptop has.** Esc, Tab, Insert, Home, End, Page Up/Down, arrows, F1–F12 and a number pad.
- ⏻ **Power and clipboard.** Shutdown, sleep, restart, log off and lock. Copy text from the phone to the PC or back.
- 📷 **Pair in seconds.** Scan the QR code the PC shows, or let the app find the PC on your Wi-Fi and enter its PIN.
- 🔒 **Private.** Phone and PC talk directly over your Wi-Fi. No account, no telemetry, no servers. A 6-digit PIN keeps other phones out.

## Features

| | |
|---|---|
| **Trackpad** | One-finger move with acceleration, tap = left click, two-finger tap = right click, two-finger drag = scroll (natural or classic), long-press then drag = drag and drop. Scroll strip on the right (▲▼ = one notch). Left / middle / right buttons you can hold to drag. Header shows the computer and the app in front, with its icon. |
| **Keyboard** | The phone's own keyboard types on the PC as Unicode, so any language and emoji work whatever the PC's keyboard layout. Backspace and Enter. Typed text is echoed on the trackpad and fades out. |
| **Modifier keys** | Shift, Ctrl, Win, Alt latch for the next key or click (Ctrl then `c` = Ctrl+C). Task View, Show Desktop, Minimize. Long-press Win opens Start. |
| **Function keys** | Esc, Tab, Insert, Home, PgUp, Delete, End, PgDn, arrows, F1–F12, and an **FN / NUM** switch that turns the right block into a number pad. |
| **Media** | Volume up / down, mute, play / pause, previous / next, stop, and close the active window (Alt+F4, with confirmation). |
| **Apps** | Live list of open windows with their real icons. Tap to switch to one, long-press to close it. |
| **Browser** | Back, forward, new tab, full screen, close tab, zoom out / in, reload, home, new window. Bookmarks (YouTube, Netflix, Facebook to start) open in the PC's default browser; add, edit and delete your own. |
| **Power** | Shutdown, sleep, restart, log off, lock. Shutdown, restart and log off ask first. |
| **Clipboard** | Copy to computer / copy from computer. |
| **Settings** | Pointer speed, scroll speed, natural scrolling, vibration, keep the phone screen on, switch computer. |
| **Windows app** | Lives in the system tray. Pairing window with QR code, address and PIN. Start with Windows, New PIN, Rename, Allow through firewall. Notification when a phone connects or a wrong PIN is entered. One instance at a time. |

## Screenshots

<table>
<tr>
<td><img src="docs/images/phone-trackpad.png" alt="Trackpad" width="250"><br><sub><b>Trackpad</b>: typed text echoed</sub></td>
<td><img src="docs/images/phone-media.png" alt="Media" width="250"><br><sub><b>Media</b>: volume and playback</sub></td>
<td><img src="docs/images/phone-apps.png" alt="Apps" width="250"><br><sub><b>Apps</b>: switch or close windows</sub></td>
</tr>
<tr>
<td><img src="docs/images/phone-browser.png" alt="Browser" width="250"><br><sub><b>Browser</b>: controls and bookmarks</sub></td>
<td><img src="docs/images/phone-fn.png" alt="Function keys" width="250"><br><sub><b>Fn</b>: function keys and number pad</sub></td>
<td><img src="docs/images/phone-power.png" alt="Power" width="250"><br><sub><b>Power</b>: with the modifier row</sub></td>
</tr>
<tr>
<td><img src="docs/images/phone-computers.png" alt="Computers" width="250"><br><sub><b>Computers</b>: saved and found on Wi-Fi</sub></td>
<td><img src="docs/images/phone-settings.png" alt="Settings" width="250"><br><sub><b>Settings</b>: speed, scrolling, vibration</sub></td>
<td><img src="docs/images/windows-pairing.png" alt="Windows pairing window" width="250"><br><sub><b>Windows</b>: pairing window</sub></td>
</tr>
</table>

<sub>Phone screenshots are captured from the app's web build in demo mode with sample data (<code>app/scripts/screenshots.py</code>); the pairing window uses a sample PIN and address.</sub>

## Download & install

### 1. The Windows app

Get it from the **[latest release](https://github.com/Binwin6724/MinRemote/releases/latest)**:

| File | What it is |
|---|---|
| `MinRemote-Setup.exe` | Installer: Start menu shortcut, optional start with Windows, firewall rule, uninstaller. |
| `MinRemote-portable.exe` | Single file, nothing to install. |
| `MinRemote.apk` | The Android phone app (see step 2). |

1. Run it. The installer isn't code-signed yet, so SmartScreen may warn: *More info ▸ Run anyway*.
2. MinRemote opens its **pairing window** and then lives in the **system tray** (next to the clock). Double-click the tray icon to show the pairing window again.
3. If Windows asks whether MinRemote may use the network, allow **Private networks**. (The installer can add this rule for you.) Your Wi-Fi should be set to *Private* in Windows settings.

### 2. The phone app

**Android:** download `MinRemote.apk` from the **[latest release](https://github.com/Binwin6724/MinRemote/releases/latest)** on your phone and open it.
Android asks to allow installing apps from your browser or Files app the first time: *Settings ▸ Allow from this source*, then **Install**.
If Play Protect warns about an unknown app, tap *More details ▸ Install anyway* (the APK is built and signed on Expo's build service but isn't on Google Play yet).

**iPhone:** iOS only installs apps from the App Store, TestFlight, or builds signed with a paid Apple Developer account, so for now run MinRemote with the free **Expo Go** app:

1. Install **Expo Go** from the App Store.
2. On a computer with Node.js 20+:
   ```bash
   git clone https://github.com/Binwin6724/MinRemote.git
   cd MinRemote/app
   npm install
   npx expo start
   ```
3. Scan the QR code it prints with the iPhone **Camera** app.

### 3. Pair

In MinRemote on the phone, tap the **QR icon** and scan the code in the Windows pairing window. Or tap the computer under **On this Wi-Fi** and enter its PIN, or tap **+** to type the address and PIN. Phone and PC must be on the same Wi-Fi. On iPhone, allow **Local Network** access when asked.

## How it works

```
 ┌──────────── Phone: MinRemote app ────────────┐                ┌────────── Windows: MinRemote.exe (tray) ──────────┐
 │ Expo / React Native, one codebase            │   Wi-Fi (LAN)  │ Python · websockets                               │
 │ Trackpad (PanResponder) · keyboard · panels  │ ─────────────► │ Win32 SendInput: mouse, keys, Unicode text, media │
 │ Discovery: probes GET /info on the subnet    │  ws://pc:8765  │ EnumWindows + icons · clipboard · power           │
 │ Pairing: QR (minremote://connect…) or PIN    │ ◄───────────── │ Active app, window list, clipboard                │
 └──────────────────────────────────────────────┘   JSON frames  └───────────────────────────────────────────────────┘
```

- **Direct, local connection.** The phone opens a WebSocket straight to the PC on port 8765. Nothing goes through the internet.
- **PIN first.** The PC accepts nothing until the phone sends the right PIN; five wrong tries close the connection. Change the PIN any time with **New PIN**.
- **Typing is layout-independent.** Text is sent as Unicode and typed with `KEYEVENTF_UNICODE`, so what you type on the phone is what appears, whatever keyboard layout the PC uses.
- **Smooth pointer.** Moves are batched once per frame on the phone and sub-pixel remainders are kept on the PC.
- **Safe disconnects.** If the phone drops mid-drag, every button and key it was holding is released.
- **No extra drivers.** Windows input, window list, icons, clipboard and power all use built-in Windows APIs.

Message format: [docs/PROTOCOL.md](docs/PROTOCOL.md)

## Build from source

Requirements: Python 3.10+ (Windows app), Node.js 20+ (phone app).

**Windows app**

```bash
cd server
pip install -r requirements.txt pyinstaller pystray pillow
python run_tray.py          # run the tray app from source
python run_server.py        # or: console server with a QR code in the terminal (also macOS / Linux)
python build.py             # → dist/MinRemote/, dist/MinRemote-portable.exe
```

With [Inno Setup 6](https://jrsoftware.org/isinfo.php) installed, `build.py` also builds `dist/MinRemote-Setup.exe` from `installer/MinRemote.iss`.

**Phone app**

```bash
cd app
npm install
npx expo start              # run in Expo Go
npx tsc --noEmit            # type-check
```

Installable builds use Expo's cloud build service (EAS), so no Android Studio or Xcode is needed. Profiles are in `app/eas.json`:

```bash
npx eas-cli@latest build --platform android --profile preview        # → APK to install directly
npx eas-cli@latest build --platform android --profile production     # → .aab for Google Play
npx eas-cli@latest build --platform ios --profile preview            # → .ipa (needs an Apple Developer account)
npx eas-cli@latest build --platform ios --profile ios-simulator      # → .app for the iOS Simulator (no account)
```

**Screenshots**

```bash
cd app && npx expo export --platform web --output-dir dist
python -m http.server 8090 --bind 127.0.0.1 --directory dist    # in another terminal
python scripts/screenshots.py && python ../docs/make_overview.py
```

## Project layout

```
server/minremote/   server.py   WebSocket server, PIN auth, discovery endpoint, pairing link
                    win.py      Windows backend: SendInput, windows & icons, media, power, clipboard
                    tray.py     Tray app: pairing window, autostart, notifications
                    other.py    Basic macOS / Linux backend (pynput)
server/installer/   Inno Setup script
server/build.py     PyInstaller build (+ installer when Inno Setup is present)
app/src/            React Native app: connection.ts, discovery.ts, screens/, components/ (Trackpad, Panels)
app/scripts/        Screenshot capture (web demo mode)
docs/               Protocol, images
```

## Honest notes

- **Not in the app stores yet.** Android installs from the APK; iPhone runs through Expo Go until there's an App Store / TestFlight build (that needs a paid Apple Developer account).
- **Windows is the main target.** On macOS and Linux the console server (`run_server.py`) handles mouse, keyboard, text and media keys, but not the app list, the active-app header or the tray app.
- **LAN only, not encrypted.** Traffic stays on your Wi-Fi but isn't encrypted. Keep the PIN private and don't forward port 8765 to the internet.
- **Unsigned installer.** Windows SmartScreen warns until the exe is code-signed.
- **Some screens can't be controlled.** Windows blocks simulated input to the lock screen, UAC prompts and apps running as administrator (unless MinRemote also runs as administrator).
- **Wi-Fi must allow devices to see each other.** Guest networks and some public Wi-Fi isolate devices, so the phone can't reach the PC there.

## Contributing

Issues and pull requests are welcome. Bug reports with your phone, Windows version and steps help a lot.

## License

[MIT](LICENSE). Not affiliated with Microsoft, Apple or Google.
