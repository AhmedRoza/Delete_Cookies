<p align="center">
  <img src="assets/banner.svg" alt="Delete cookies" width="100%">
</p>

<p align="center">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-d33?style=for-the-badge">
  <img alt="Builds" src="https://img.shields.io/badge/builds-5-d33?style=for-the-badge">
  <img alt="Firefox" src="https://img.shields.io/badge/Firefox-140%2B-ff7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white">
  <img alt="Firefox for Android" src="https://img.shields.io/badge/Firefox%20for%20Android-142%2B-ff7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white">
  <img alt="Chrome" src="https://img.shields.io/badge/Chrome-120%2B-4285f4?style=for-the-badge&logo=googlechrome&logoColor=white">
  <img alt="Interface" src="https://img.shields.io/badge/interface-Arabic-2a2f38?style=for-the-badge">
  <img alt="Data collected" src="https://img.shields.io/badge/data%20collected-none-2ea043?style=for-the-badge">
  <img alt="Release" src="https://img.shields.io/github/v/release/AhmedRoza/Delete_Cookies?style=for-the-badge&color=d33">
  <a href="https://addons.mozilla.org/en-US/firefox/addon/delete-cookies-full/"><img alt="Firefox Add-ons" src="https://img.shields.io/badge/Firefox%20Add--ons-install-d33?style=for-the-badge&logo=firefoxbrowser&logoColor=white"></a>
</p>

**Delete cookies** removes the cookies and site data of a website the moment you leave it or close its tab. You decide which sites: a list of chosen sites, or every site except the ones you protect. Everything runs locally in your browser. Nothing is sent anywhere, and nothing is collected.

It ships as five open-source builds, one per browser family. The complete source of every build is in this repository, in `src/`, one folder per build. The interface is in Arabic, right to left. Full also has an English interface, switched from its settings.

<p align="center">
  <a href="https://addons.mozilla.org/en-US/firefox/addon/delete-cookies-full/">
    <img src="assets/amo-button.svg" alt="Get the Add-on for Firefox" width="190">
  </a>
</p>

## Download

| Build | For | Manifest | Minimum | Package |
|---|---|---|---|---|
| **Firefox Full** | Firefox, LibreWolf, Floorp, Waterfox | V2 | Firefox 140 | [`delete-cookies-full-2026.1.2.xpi`](https://github.com/AhmedRoza/Delete_Cookies/releases/download/v2026.1.2/delete-cookies-full-2026.1.2.xpi) (298 KB) |
| **Firefox Lite** | same browsers, smaller | V2 | Firefox 140 | [`delete-cookies-lite-2026.1.1.xpi`](https://github.com/AhmedRoza/Delete_Cookies/releases/download/v2026.1.1/delete-cookies-lite-2026.1.1.xpi) (265 KB) |
| **Firefox for Android** | Firefox for Android | V2 | Firefox for Android 142 | [`delete-cookies-android-2026.1.0.0.xpi`](https://github.com/AhmedRoza/Delete_Cookies/releases/download/v2026.1.0.0/delete-cookies-android-2026.1.0.0.xpi) (153 KB) |
| **Chrome Full** | Chrome, Edge, Brave, Vivaldi, Opera | V3 | Chrome 120 | [`delete-cookies-chrome-full-2026.1.0.0.zip`](https://github.com/AhmedRoza/Delete_Cookies/releases/download/v2026.1.0.0/delete-cookies-chrome-full-2026.1.0.0.zip) (259 KB) |
| **Chrome Lite** | same browsers, smaller | V3 | Chrome 120 | [`delete-cookies-chrome-lite-2026.1.0.0.zip`](https://github.com/AhmedRoza/Delete_Cookies/releases/download/v2026.1.0.0/delete-cookies-chrome-lite-2026.1.0.0.zip) (252 KB) |

Each package is attached to the release it shipped in: Firefox Full in [v2026.1.2](https://github.com/AhmedRoza/Delete_Cookies/releases/tag/v2026.1.2), Firefox Lite in [v2026.1.1](https://github.com/AhmedRoza/Delete_Cookies/releases/tag/v2026.1.1), the Android and Chrome builds in [v2026.1.0.0](https://github.com/AhmedRoza/Delete_Cookies/releases/tag/v2026.1.0.0). Every release carries an MD5 file, and [`dist/checksums-md5.txt`](https://github.com/AhmedRoza/Delete_Cookies/blob/main/dist/checksums-md5.txt) lists the current five. The Android build carries both modes in one add-on: pick Lite or Full from its settings.

The Full and Lite builds can be installed side by side. Use one of them on the same site list.

## Links

- [Latest release](../../releases/latest)
- [All releases](../../releases)
- [Changelog](CHANGELOG.md)
- [Checksums](dist/checksums-md5.txt)
- [Source folders](#repository-layout)
- [Firefox Add-ons listing](https://addons.mozilla.org/en-US/firefox/addon/delete-cookies-full/)
- [License](LICENSE)

## What's new in 2026.1.2

Firefox Full 2026.1.2 fixes the popup with long cookie names and values: they end in an ellipsis now instead of running past the frame, and the what's-new page takes its version from the manifest, so it can never show an older one. The package is in the [2026.1.2 release](https://github.com/AhmedRoza/Delete_Cookies/releases/tag/v2026.1.2). Firefox Lite stays at 2026.1.1, and the Android and Chrome builds at 2026.1.0.0.

2026.1.1 was the Victorian rebuild: cream paper, ink, engraved rules, brass and oxblood on the popup and on every settings page, with search, one rules table, pause, presets, wildcards, statistics, idle cleanup, conflict warnings, a welcome page, a what's-new page, rules as plain text, light and dark themes, a reset that keeps your lists, an undo after a clear, and an English interface in Full.

Full notes in [CHANGELOG.md](CHANGELOG.md).

## What each build does

| | **Firefox Full** | **Firefox Lite** | **Firefox for Android** | **Chrome Full** | **Chrome Lite** |
|---|:--:|:--:|:--:|:--:|:--:|
| Clear the sites you list when you leave or close the tab | yes | yes | yes | yes | yes |
| HttpOnly cookies, subdomains, containers, partitioned third-party cookies | yes | yes | yes | yes | yes |
| localStorage, IndexedDB, service workers, cache | yes | yes | yes | yes | yes |
| Clear every other site too (all-sites mode) | yes | | yes | yes | |
| Whitelist: sites that are never cleared | yes | | yes | yes | |
| Greylist: kept until the browser closes | yes | | yes | yes | |
| Delay before clearing, cancelled if you come back | yes | | yes | yes | |
| Per-site level: cookies only, cookies and storage, or everything | yes | | yes | yes | |
| Cookie lock: protect a single cookie and still clear the rest | yes | | yes | yes | |
| Cookie inspector | popup | | settings page | popup | |
| Orphan cookie cleanup | yes | | | yes | |
| `cookies.txt` export for downloaders | yes | | yes | yes | |
| Backup and restore settings as JSON | yes | yes | yes | yes | yes |
| Log of the last 100 clears | yes | | yes | yes | |
| Summary notification after a clear | | | yes | | |
| One-time and skip-today lists | | | yes | | |
| Search over the site lists and the log | yes | | | | |
| Pause automatic clearing for an hour, until tomorrow, or until you turn it back on | yes | | | | |
| Cookie count badge on the toolbar | yes | | | | |
| Right-click menu: add to whitelist, clear now, lock site | yes | | | | |
| Presets: strict, balanced, relaxed | yes | | | | |
| Wildcards in the site field (`*.example.com`) | yes | | | | |
| Statistics: cookies cleared, space freed, top ten sites | yes | | | | |
| Clear when the computer is left idle | yes | | | | |
| Warning when a site sits on two lists | yes | | | | |
| Welcome page on first run | yes | | | | |
| What's new page after an update | yes | | | | |
| Rules as plain text, export and import | yes | | | | |
| Light, dark and automatic theme | yes | | | | |
| Reset to defaults that keeps your lists | yes | | | | |
| Undo a clear within 30 seconds | yes | | | | |
| English interface | yes | | | | |

## Screenshots

**Firefox Full**

<p align="center">
  <img src="screenshots/full-settings.png" alt="Firefox Full, settings page" width="62%">
  <img src="screenshots/full-popup.png" alt="Firefox Full, toolbar popup with the cookie inspector" width="30%">
</p>
<p align="center"><em>The settings page, and the toolbar popup with the cookie inspector.</em></p>

**Firefox Lite and Firefox for Android**

<p align="center">
  <img src="screenshots/lite-settings.png" alt="Firefox Lite, settings page" width="62%">
  <img src="screenshots/android-settings.png" alt="Firefox for Android, settings page" width="30%">
</p>
<p align="center"><em>Lite's settings page, and the Android settings page, which carries both modes in one add-on.</em></p>

<p align="center">
  <img src="assets/banner-c.svg" alt="Delete cookies, clearing the cookies of a site" width="100%">
</p>

## Features

- **Clears on leave.** When a tab navigates away from a listed site, or you close the last tab of it, its cookies and data are removed. Moving between pages or subdomains of the same site does nothing. If another tab of the site is still open, nothing is cleared.
- **Everything, not just cookies.** HttpOnly cookies, cookies of every subdomain, cookies in every container, third-party cookies stored under the site, plus localStorage, IndexedDB, service workers and cache. Pick per site: cookies only, cookies and storage, or everything.
- **All sites mode (Full and Android).** One switch to clear every site you leave. The whitelist is fully exempt and the greylist keeps its own rules.
- **Whitelist (Full and Android).** Sites that are never cleared, such as mail, study or work accounts. It wins over every other list, and it also protects whitelisted subdomains when their parent domain is cleared.
- **Greylist (Full and Android).** Cookies stay for the whole session and are cleared when the browser closes (or at next start if the browser was killed before it finished).
- **Delay (Full and Android).** Wait a number of seconds or minutes before clearing. Going back to the site cancels the clear.
- **Cookie lock (Full and Android).** Protect one cookie, for example your login, and still clear the trackers and ads of the same site.
- **Cookie inspector (Full).** See name, domain, path, size, expiry, flags (HttpOnly, Secure, SameSite, third-party) and value for the current site. Delete or lock single cookies. On Android the same review lives in the settings page, with select and delete.
- **Orphan cookies (Full).** Preview and remove cookies of domains you have not visited in the last N days, based on open tabs and history. Whitelisted and locked cookies are never touched.
- **`cookies.txt` export (Full and Android).** Save or copy a site's cookies in Netscape format for downloaders such as `yt-dlp --cookies cookies.txt`.
- **One-time and skip-today (Android).** Clear a site once, or leave it alone until the end of the day.
- **Backup and restore (all builds).** Export the settings to a JSON file, copy them to the clipboard, or paste them back on another machine. The Android file moves between the desktop and the phone.
- **Log (Full and Android).** The last 100 clears, with what was removed and when.
- **Shortcut.** `Ctrl+Shift+X` opens the popup (Full). In Lite it clears the current site right away.

## Install

### Firefox, LibreWolf, Floorp, Waterfox

The `.xpi` files are not signed, so release Firefox only loads them temporarily. Pick one:

1. **Temporary (any Firefox-based browser).** Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick the `.xpi` from [Releases](../../releases) (or `manifest.json` from `src/firefox-full` or `src/firefox-lite`). It stays until you restart the browser.
2. **Permanent, unsigned.** In Firefox Developer Edition, Nightly, ESR, LibreWolf or Floorp open `about:config`, set `xpinstall.signatures.required` to `false`, then drag the `.xpi` into the browser window.
3. **Permanent, signed.** Upload the `.xpi` as an unlisted add-on at [addons.mozilla.org](https://addons.mozilla.org/developers/) (free, takes minutes) and install the signed file you get back.

### Firefox for Android

Open Firefox for Android, go to Settings, About Firefox, and tap the logo five times to turn on the debug menu, then load the add-on from `about:debugging`. Or sign it through addons.mozilla.org like above.

### Chrome, Edge, Brave, Vivaldi, Opera

The Chrome builds are unpacked extensions. Unzip the build, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the unzipped folder. Edge, Brave and Vivaldi use the same page at their own `edge://` and `browser://` addresses. Unpacked extensions stay until you remove them.

After installing, open the extension's settings (right click the toolbar icon, Options), add a site such as `example.com` and you are done.

## How it works

- Cookies are removed with the `cookies` API, which also reaches HttpOnly cookies.
- Site storage is removed with `browsingData`, by hostname. The browser only matches the exact hostname, so the extension collects every host it has seen under the site (cookies, open tabs, history) and clears each of them.
- Tab tracking uses the `tabs` API: it remembers which site each tab is on, and clears when the tab leaves it or closes.
- Settings live in `storage.local` on your machine.

### Permissions

| Permission | Why | Builds |
|---|---|---|
| `cookies` | read and remove cookies | all |
| `browsingData` | remove localStorage, IndexedDB, service workers, cache | all |
| `tabs` | detect leaving a site and closing tabs | all |
| `storage` | keep your lists and settings | all |
| `history` | find subdomains for storage clearing; orphan cookie cleanup | Full and Lite, Firefox and Chrome |
| `downloads` | save `cookies.txt` and settings backups | Full (Firefox and Chrome), Android |
| `clipboardWrite` | the copy buttons | all |
| `alarms` | timers for the delay and the background sweep | Chrome Full, Android |
| `notifications` | the wipe summary | Android |
| `menus` | the right-click menu: add to whitelist, clear now, lock site | Full |
| `idle` | detect that the computer is left idle, for idle cleanup | Full |
| `<all_urls>` / host permission | work on any site you list | all |

## Limits

- The Firefox builds need Firefox 140 or newer and Firefox for Android 142 or newer. The Chrome builds need Chrome 120 or newer. Older versions are not supported: the add-ons declare how they handle data, which those versions cannot read.
- Unsigned Firefox builds need one of the install routes above.
- Clearing on browser close is best effort. The browser can end the extension before it finishes, so it repeats the clear at the next start.
- Local storage on non-standard ports (for example `localhost:3000`) is not cleared by hostname matching. Cookies are.
- If you clear your history, a subdomain that never set a cookie can be missed for localStorage. Its cookies are still cleared.
- Third-party cookies that your browser shares across all sites (not partitioned) cannot be tied to one site and are not removed by a per-site clear. Firefox and Chrome partition them by default.
- The Android build has no access to browsing history, so it finds a site's subdomains from cookies and open tabs only, and orphan cleanup is not in it.
- Clearing a site signs you out of it. That is the point; use the whitelist for the sites you want to stay signed in to.
- A `cookies.txt` file contains live login sessions. Keep it private.

## Build from source

No build step. The extensions are plain JavaScript.

```bash
# Firefox (an xpi is a zip)
cd src/firefox-full && zip -r ../../dist/delete-cookies-full.xpi .
cd ../firefox-lite && zip -r ../../dist/delete-cookies-lite.xpi .
cd ../firefox-android && zip -r ../../dist/delete-cookies-android.xpi .

# Chrome (a zip of the folder)
cd ../chrome-full && zip -r ../../dist/delete-cookies-chrome-full.zip .
cd ../chrome-lite && zip -r ../../dist/delete-cookies-chrome-lite.zip .
```

Each folder in `src/` is the exact content of the package with the same name in `dist/`. Check a download against `dist/checksums-md5.txt` before installing:

```bash
md5sum -c checksums-md5.txt
```

## Repository layout

- [`assets/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/assets) banner and icon (svg, png, ico)
- [`dist/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/dist) ready to install builds, current and previous
- [`screenshots/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/screenshots) screenshots used in this page
- [`src/firefox-full/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/src/firefox-full) Delete cookies Full, Firefox
- [`src/firefox-lite/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/src/firefox-lite) Delete cookies Lite, Firefox
- [`src/firefox-android/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/src/firefox-android) Delete cookies for Android, Lite and Full modes
- [`src/chrome-full/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/src/chrome-full) Delete cookies Full, Chrome
- [`src/chrome-lite/`](https://github.com/AhmedRoza/Delete_Cookies/tree/main/src/chrome-lite) Delete cookies Lite, Chrome

## Version

Current: **2026.1.2** for Firefox Full, **2026.1.1** for Firefox Lite, **2026.1.0.0** for the Android and Chrome builds. See [CHANGELOG.md](CHANGELOG.md) for what changed, and [Releases](../../releases) for the older builds, which stay available.

## License

[MIT](LICENSE) © Ahmed Roza
