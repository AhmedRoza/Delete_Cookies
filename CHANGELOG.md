# Changelog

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
