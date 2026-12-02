# MinRemote protocol

The phone and the computer talk over a WebSocket on the local network: `ws://<computer>:8765`.
Every frame is one JSON object with a `t` (type) field.

## Discovery

`GET http://<computer>:8765/info` (plain HTTP on the same port) returns:

```json
{ "app": "minremote", "name": "My Laptop", "version": "1.0.0", "os": "win32" }
```

The phone app probes every address on its /24 Wi-Fi subnet with this request to list computers.

## Pairing link (QR code)

```
minremote://connect?host=192.168.1.20&port=8765&pin=123456&name=My%20Laptop
```

## Connection

1. Server → `{"t":"hello","name":…,"version":…,"os":…}`
2. Phone → `{"t":"auth","pin":"123456","device":"ios phone"}`. Nothing else is accepted before this.
3. Server → `{"t":"auth_ok","name":…}` or `{"t":"auth_fail"}`. After 5 wrong PINs the server closes the connection.

## Phone → computer

| Message | Meaning |
|---|---|
| `{t:"move", dx, dy}` | Relative pointer move in pixels (fractions are accumulated). |
| `{t:"scroll", dy, dx}` | Wheel, in wheel units (120 = one notch). Positive `dy` scrolls up. |
| `{t:"click", b, n}` | Click button `b` (`left` / `right` / `middle`) `n` times. |
| `{t:"down", b}` / `{t:"up", b}` | Press / release a button (drag). |
| `{t:"text", s}` | Type Unicode text (independent of the PC's keyboard layout). |
| `{t:"key", k, mods}` | Press key `k` with modifiers, e.g. `{"t":"key","k":"c","mods":["ctrl"]}`. |
| `{t:"keydown", k}` / `{t:"keyup", k}` | Hold / release a key. |
| `{t:"media", a}` | `vol_up`, `vol_down`, `mute`, `play_pause`, `next`, `prev`, `stop`. |
| `{t:"apps"}` | List open windows. |
| `{t:"focus", id}` / `{t:"close_win", id}` | Switch to / close a window. |
| `{t:"open", url}` | Open an `http(s)` link in the default browser. |
| `{t:"power", a}` | `shutdown`, `restart`, `sleep`, `logoff`, `lock`. |
| `{t:"clip_set", s}` / `{t:"clip_get"}` | Set / read the computer's clipboard text. |
| `{t:"ping", ts}` | Server answers `{t:"pong", ts}`. |

Key names: letters, digits, `f1`–`f24`, `enter`, `esc`, `tab`, `backspace`, `delete`, `insert`, `home`,
`end`, `pgup`, `pgdn`, arrows (`left` `right` `up` `down`), `shift`, `ctrl`, `alt`, `win`, numpad
(`num0`–`num9`, `add`, `subtract`, `multiply`, `divide`, `decimal`), punctuation (`minus`, `equals`,
`comma`, `period`, `slash`…). The full table is `VK` in [`server/minremote/win.py`](../server/minremote/win.py).

## Computer → phone

| Message | Meaning |
|---|---|
| `{t:"active", app, title, icon}` | The app in front changed (`icon` is a base64 PNG). Sent about once a second when it changes. |
| `{t:"apps", list:[{id, app, title, exe}]}` | Open windows. |
| `{t:"icons", icons:{exe: base64png}}` | Icons for the listed windows (sent after `apps`). |
| `{t:"clip", s}` / `{t:"clip_set_ok"}` | Clipboard text / clipboard was set. |
| `{t:"error", msg}` | A command failed (the connection stays open). |

Buttons and keys held down by a phone are released automatically when it disconnects.
