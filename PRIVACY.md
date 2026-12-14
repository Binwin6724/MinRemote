# MinRemote privacy policy

_Last updated: 14 December 2026_

MinRemote is a phone app (Android and iPhone) and a Windows app that let you control your own computer from your phone over your local Wi-Fi network. It is made by Binwin Viju (MinLabz). This policy covers both apps.

**In short: MinRemote does not collect, sell or share any personal data. It has no accounts, no analytics, no ads and no servers.**

## What stays on your phone

The phone app saves these on the phone only:

- the computers you paired (name, local network address, port and pairing PIN);
- your settings (pointer speed, scroll speed, natural scrolling, vibration, keep screen on);
- your browser bookmarks in the Browser tab.

Uninstalling the app deletes them.

## What is sent, and where

When you use MinRemote, the phone sends your commands (pointer movement, clicks, keys, the text you type, media and power commands, clipboard text when you tap *Copy to computer*) **directly to your computer over your local network**. The computer sends back the name of the app in front, the list of open windows with their icons, and clipboard text when you tap *Copy from computer*.

This traffic never goes through MinLabz or any other server, and it is not stored by MinRemote. It is not encrypted, so use MinRemote on networks you trust, such as your home Wi-Fi.

To find computers, the phone app checks addresses on your Wi-Fi network for a MinRemote computer. Nothing about your network is stored or sent elsewhere.

## Permissions

- **Camera:** used only to scan the pairing QR code shown by the Windows app. Images are processed on the phone, never saved and never sent anywhere. You can pair without the camera by typing the address and PIN.
- **Network / Wi-Fi state (Android) and Local Network (iPhone):** used to connect to your computer and find it on your Wi-Fi.
- **Vibration (Android):** for touch feedback, which you can turn off in Settings.

## The Windows app

The Windows app stores its name, port and pairing PIN in `%USERPROFILE%\.minremote\` on your computer, plus a local log of when phones connect. It does not send anything to the internet.

## Children

MinRemote is a general utility and is not directed at children. It collects no personal data from anyone.

## Changes

If this policy changes, the new version will be published at this address with a new date.

## Contact

Questions: open an issue at https://github.com/Binwin6724/MinRemote/issues
