# Google Play listing: MinRemote

Everything to paste into Play Console. Graphics are in [`store/play/`](play/).

| | |
|---|---|
| Package name | `com.minlabz.minremote` |
| App bundle | `MinRemote.aab` (built by `eas build -p android --profile production`) |
| Category | **Tools** |
| Tags | Remote control, Productivity, Tools |
| Contact email | your developer email (shown publicly) |
| Website | https://github.com/Binwin6724/MinRemote |
| Privacy policy URL | https://github.com/Binwin6724/MinRemote/blob/main/PRIVACY.md |

## Store listing

**App name** (30 max)

```
MinRemote: PC Remote & Mouse
```

**Short description** (80 max)

```
Use your phone as a trackpad, keyboard and media remote for your Windows PC.
```

**Full description** (4000 max)

```
MinRemote turns your phone into a wireless trackpad, keyboard and remote for your Windows computer. Sit back on the couch and control movies, music, slides and the web over your Wi-Fi.

Everything runs locally. No account, no cloud, no ads, no subscription.

HOW IT WORKS
1. Install the free MinRemote app for Windows on your computer (github.com/Binwin6724/MinRemote).
2. Open MinRemote on your phone and scan the QR code your computer shows, or pick your computer from the list.
3. That's it: your phone is now the remote.

TRACKPAD
• Move the pointer with one finger, with smooth acceleration
• Tap to click, two-finger tap to right-click
• Two-finger drag to scroll, or use the scroll strip
• Long-press and drag to drag and drop
• Left, middle and right mouse buttons

KEYBOARD
• Type on your computer with your phone's keyboard, in any language, emoji included
• What you type is shown large on the trackpad so you can read it from across the room
• Shift, Ctrl, Win and Alt for shortcuts like Ctrl+C or Alt+Tab
• Esc, Tab, Home, End, Page Up/Down, arrows, F1 to F12 and a number pad

MEDIA
• Volume up, down and mute
• Play, pause, next, previous and stop

APPS
• See every open window with its icon
• Tap to switch to it, long-press to close it

BROWSER
• Back, forward, new tab, close tab, full screen, zoom, reload
• Your own bookmarks, opened on the computer with one tap

POWER AND CLIPBOARD
• Sleep, shut down, restart, log off or lock the computer
• Copy text from your phone to the computer, or the other way

PRIVATE BY DESIGN
• Your phone talks directly to your computer over your Wi-Fi
• Nothing goes through the internet or any server
• A pairing PIN keeps other phones out
• No account, no tracking, no ads

Not sure yet? Tap "Try the demo" to look around without a computer.

MinRemote is open source (MIT license). Works with Windows 10 and 11. Your phone and computer need to be on the same Wi-Fi network.
```

## App content (Policy ▸ App content)

| Section | Answer |
|---|---|
| **Privacy policy** | https://github.com/Binwin6724/MinRemote/blob/main/PRIVACY.md |
| **App access** | *All or some functionality is restricted* ▸ add instructions: "MinRemote controls a Windows PC running the free MinRemote desktop app (github.com/Binwin6724/MinRemote/releases). To review without a PC, tap **Try the demo** on the first screen: it opens the full remote with sample data. No login is needed." |
| **Ads** | No, my app does not contain ads. |
| **Content rating** | Start questionnaire ▸ email ▸ category **All other app types** ▸ answer **No** to every question (violence, sexuality, language, drugs, gambling, user interaction/sharing, location sharing, digital purchases, unrestricted internet). Expected rating: Everyone / PEGI 3. |
| **Target audience** | 18 and over (simplest; the app is a general utility, not designed for children). Not appealing to children: **No**. |
| **News app** | No. |
| **Data safety** | See below. |
| **Government app** | No. |
| **Financial features** | My app doesn't provide any financial features. |
| **Health** | My app does not have any health features. |

## Data safety form

The app sends data only to the user's own computer on their local network, never to the developer or any third party, and keeps nothing off the phone. Under Google's definitions that is not "collected" or "shared" by the developer.

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | (not asked when the answer above is No) |
| Do you provide a way for users to request that their data is deleted? | (not asked when nothing is collected) |

If you prefer to be conservative, declare instead: *Collected: App activity ▸ Other user-generated content (typed text), processed ephemerally, not shared, required for app functionality, not encrypted in transit*. Both are defensible; "No data collected" matches the privacy policy.

## Graphics (store/play/)

| Asset | File | Play requirement |
|---|---|---|
| App icon | `icon-512.png` | 512 × 512 PNG |
| Feature graphic | `feature-graphic.png` | 1024 × 500 |
| Phone screenshots | `screenshot-1.png` … `screenshot-7.png` | 2–8, 9:16, 1080 × 1920 |

## Release

1. **Testing ▸ Internal testing** (or Closed testing) ▸ Create release ▸ upload `MinRemote.aab`.
   Release name: `1.0.0`. Release notes:
   ```
   First release: trackpad, keyboard, media, apps, browser, function keys, power and clipboard for your Windows PC.
   ```
2. Play App Signing: accept the default (Google manages the app signing key; the Expo build key becomes the upload key).
3. **Personal developer accounts created after 13 November 2023** must run a **closed test with at least 12 testers for 14 continuous days** before *Production* unlocks. Organization accounts and older personal accounts can go straight to Production.
4. **Production** ▸ Create release ▸ promote the tested release ▸ countries ▸ *Send for review*. First reviews usually take a few days.

## Later uploads

Bump `android.versionCode` in `app/app.json` (2, 3, …) and `version`, build with the production profile, then either upload the `.aab` in Play Console or use `eas submit -p android` with a Google service account key.
