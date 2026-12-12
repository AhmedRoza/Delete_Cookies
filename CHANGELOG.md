# Changelog

## 2026.1.2 — 12 December 2026

Firefox Full only. Firefox Lite stays at 2026.1.1, the Android and Chrome builds at 2026.1.0.0.

### Fixed

- **The popup with long cookie names and values.** A name or a value wider than its column ends in an ellipsis instead of running past the frame.
- **The what's-new page heading** reads its version from the manifest, so it can no longer show an older version than the build it is in.

### Package

- `delete-cookies-full-2026.1.2.xpi`, 298 KB, md5 8677f297d3deeec02fc34d6ee5f69524

## 2026.1.1 — 12 December 2026

Firefox Full and Firefox Lite only. The Android and Chrome builds stay at 2026.1.0.0.

### Changed

- **Rebuilt in a Victorian printed style.** Cream paper, ink, engraved rules, brass and oxblood, serif display type, across the popup and every settings page.
- **New icons.** Every shipped icon is rendered from the hand-drawn mark at 16, 32, 48, 96 and 128, and the toolbar wipe animation turns that same mark.
- **Popup corners and size.** The popup no longer draws its own border over the panel's rounded corner, the double frame sits inside the radius, and only the cookie list scrolls, with a fade at its edge. Full measures about 440 tall with a list and about 340 empty.
- **Lite's popup** takes Full's frame and metrics with its own three buttons.

### Added, Firefox Full

- Search over the site lists and the log.
- One rules table: site, level, type, per-site delay, lock.
- Pause automatic clearing for an hour, until tomorrow, or until you turn it back on.
- Cookie count badge on the toolbar.
- Right-click menu: add to whitelist, clear this site now, lock this site.
- Presets: strict, balanced, relaxed.
- Wildcards: `*.example.com` covers every subdomain.
- Statistics: cookies cleared, space freed, top ten sites.
- Clear when the computer is left idle.
- Warning when a site sits on two lists, with a one-click resolve.
- Welcome page on first run, and a what's-new page after an update.
- Rules as plain text: export, edit, apply.
- Light, dark and automatic theme.
- Reset to defaults that keeps your site lists and locked cookies.
- Undo a clear within 30 seconds. Cookies are restored; site storage and cache are not.
- English interface, with the direction switching with it.

### Package

- `delete-cookies-full-2026.1.1.xpi`, 297 KB, md5 c3c84a0ee858e78e2974fd18837fd132
- `delete-cookies-lite-2026.1.1.xpi`, 265 KB, md5 31b026b40efcf2d847a4e108e21ae32e

## 2026.1.0.0 — 30 November 2026

Five builds, one per browser family, all at 2026.1.0.0.

### Added

- **Firefox for Android.** Lite and Full modes in one add-on, with a per-site list, delay, whitelist and greylist, a cookie review page, `cookies.txt` export, settings backup and the clear log.
- **Chrome Full and Chrome Lite.** Manifest V3, for Chrome, Edge, Brave, Vivaldi and Opera.
- `dist/checksums-md5.txt`, MD5 for the five packages.

### Changed

- **Renamed the Firefox editions.** The old names carried the Firefox trademark, which addons.mozilla.org rejects. They are now Delete Cookies Full and Delete Cookies Lite.
- **Minimum versions raised.** Firefox 140, Firefox for Android 142, Chrome 120. The add-ons declare how they handle data, which older versions cannot read.
- **Repository layout.** One folder per build in `src/`, named after the package it produces, and all five current packages in `dist/`.
- **README rewritten.** Download table, a comparison of what each build does, install steps per browser, the permissions table and the limits.

### Unchanged

- The same features, the same Arabic interface, still fully local with nothing sent anywhere.
- The 2.2.0 and 1.2.0 Firefox builds stay in `dist/` and in the 1.0.0 release.

## 1.0.0 — 29 November 2026

- First release: Delete Cookies Full 2.2.0 and Delete Cookies Lite 1.2.0 for Firefox.
