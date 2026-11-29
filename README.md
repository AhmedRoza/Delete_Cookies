<p align="center">
  <img src="assets/banner.svg" alt="Delete cookies" width="100%">
</p>

<p align="center">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-d33?style=for-the-badge">
  <img alt="Firefox" src="https://img.shields.io/badge/Firefox-113%2B-ff7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white">
  <img alt="Manifest" src="https://img.shields.io/badge/WebExtension-Manifest%20V2-2a2f38?style=for-the-badge">
  <img alt="Release" src="https://img.shields.io/github/v/release/AhmedRoza/Delete_Cookies?style=for-the-badge&color=d33">
</p>

**Delete cookies** removes the cookies and site data of a website the moment you leave it or close its tab. You decide which sites: a list of chosen sites, or every site except the ones you protect. Everything runs locally in your browser. Nothing is sent anywhere.

It ships as two editions that can be installed side by side.

| | **Delete cookies full** | **Delete cookies lite** |
|---|---|---|
| Clear chosen sites when you leave or close the tab | yes | yes |
| Clears HttpOnly cookies, subdomains, container tabs, partitioned third-party cookies | yes | yes |
| Clears localStorage, IndexedDB, service workers, cache | yes, per-site choice | yes |
| "All sites" mode (everything except the whitelist) | yes | |
| Whitelist (never cleared) and greylist (kept until the browser closes) | yes | |
| Delay before clearing, in seconds or minutes | yes | |
| Lock a single cookie (for example only the login cookie) | yes | |
| Cookie inspector in the toolbar popup | yes | |
| Orphan cookie cleanup (sites you no longer visit) | yes | |
| Export or copy cookies as Netscape `cookies.txt` | yes | |
| Backup and restore settings (JSON file, copy to clipboard, paste to import) | yes | yes |
| Log of the last 100 clears | yes | |
| Size | 14 KB | 8 KB |

Use only one edition on the same site list.

## Screenshots

<p align="center">
  <img src="screenshots/options-full.png" alt="Delete cookies full, settings page" width="62%">
  <img src="screenshots/popup-full.png" alt="Delete cookies full, toolbar popup with cookie inspector" width="30%">
</p>
<p align="center">
  <img src="screenshots/options-lite.png" alt="Delete cookies lite, settings page" width="62%">
</p>

The interface is in Arabic (right to left).

## Features

- **Clears on leave.** When a tab navigates away from a listed site, or you close the last tab of it, its cookies and data are removed. Moving between pages or subdomains of the same site does nothing. If another tab of the site is still open, nothing is cleared.
- **Everything, not just cookies.** HttpOnly cookies, cookies of every subdomain, cookies in every container, third-party cookies stored under the site, plus localStorage, IndexedDB, service workers and cache. Pick per site: cookies only, cookies and storage, or everything.
- **All sites mode (full).** One switch to clear every site you leave. The whitelist is fully exempt and the greylist keeps its own rules.
- **Whitelist (full).** Sites that are never cleared, such as mail, study or work accounts. It wins over every other list, and it also protects whitelisted subdomains when their parent domain is cleared.
- **Greylist (full).** Cookies stay for the whole session and are cleared when the browser closes (or at next start if the browser was killed before it finished).
- **Delay (full).** Wait a number of seconds or minutes before clearing. Going back to the site cancels the clear.
- **Cookie lock (full).** Protect one cookie, for example your login, and still clear the trackers and ads of the same site.
- **Cookie inspector (full).** See name, domain, path, size, expiry, flags (HttpOnly, Secure, SameSite, third-party) and value for the current site. Delete or lock single cookies.
- **Orphan cookies (full).** Preview and remove cookies of domains you have not visited in the last N days, based on open tabs and history. Whitelisted and locked cookies are never touched.
- **cookies.txt export (full).** Save or copy a site's cookies in Netscape format for downloaders such as `yt-dlp --cookies cookies.txt`.
- **Shortcut.** `Ctrl+Shift+X` opens the popup (full). In lite it clears the current site right away.

## Install

The add-ons are not signed by Mozilla, so release Firefox only loads them temporarily. Pick one:

1. **Temporary (any Firefox-based browser).** Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick the `.xpi` from [Releases](../../releases) (or `manifest.json` from `src/full` or `src/lite`). It stays until you restart the browser.
2. **Permanent, unsigned.** In Firefox Developer Edition, Nightly, ESR, LibreWolf or Floorp open `about:config`, set `xpinstall.signatures.required` to `false`, then drag the `.xpi` into the browser window.
3. **Permanent, signed.** Upload the `.xpi` as an unlisted add-on at [addons.mozilla.org](https://addons.mozilla.org/developers/) (free, takes minutes) and install the signed file you get back.

After installing, open the add-on's preferences (right click the toolbar icon, Manage Extension, Preferences), add a site such as `example.com` and you are done.

## How it works

- Cookies are removed with the `cookies` API, which also reaches HttpOnly cookies.
- Site storage is removed with `browsingData`, by hostname. Firefox only matches the exact hostname, so the add-on collects every host it has seen under the site (cookies, open tabs, history) and clears each of them.
- Tab tracking uses the `tabs` API: it remembers which site each tab is on, and clears when the tab leaves it or closes.
- Settings live in `storage.local` on your machine.

### Permissions

| Permission | Why |
|---|---|
| `cookies` | read and remove cookies |
| `browsingData` | remove localStorage, IndexedDB, service workers, cache |
| `tabs` | detect leaving a site and closing tabs |
| `storage` | keep your lists and settings |
| `history` | find subdomains for storage clearing; orphan cookie cleanup |
| `downloads` (full) | save `cookies.txt` and settings backups |
| `clipboardWrite` | the copy buttons |
| `<all_urls>` | work on any site you list |

## Limits

- Firefox-based browsers only (Firefox 113+ for full, 79+ for lite). Chromium browsers (Chrome, Edge, Brave, Vivaldi) are not supported.
- Unsigned builds need one of the install routes above.
- Developed and tested on Firefox 161. LibreWolf, Floorp and other forks use the same APIs but have not each been tested. A fork that blocks `history` or `browsingData` by its own privacy settings will limit those features.
- Clearing on browser close is best effort. Firefox can end the add-on before it finishes, so the add-on repeats the clear at the next start.
- Local storage on non-standard ports (for example `localhost:3000`) is not cleared by Firefox's hostname matching. Cookies are.
- If you clear your history, a subdomain that never set a cookie can be missed for localStorage. Its cookies are still cleared.
- Third-party cookies that your browser shares across all sites (not partitioned) cannot be tied to one site and are not removed by a per-site clear. Firefox partitions them by default.
- Clearing a site signs you out of it. That is the point; use the whitelist for the sites you want to stay signed in to.
- A `cookies.txt` file contains live login sessions. Keep it private.

## Build from source

No build step. The add-ons are plain JavaScript.

```bash
cd src/full && zip -r ../../dist/delete-cookies-full.xpi .
cd ../lite  && zip -r ../../dist/delete-cookies-lite.xpi .
```

## Repository layout

```
assets/        banner, icon (png, ico)
dist/          ready to install .xpi files
screenshots/   screenshots used in this page
src/full/      Delete cookies full
src/lite/      Delete cookies lite
```

## License

[MIT](LICENSE) © Ahmed Roza
