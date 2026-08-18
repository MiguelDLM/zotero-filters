# Column Filters for Zotero

[![GitHub Release](https://img.shields.io/github/v/release/MiguelDLM/zotero-filters?style=flat-square&logo=github&color=blue)](https://github.com/MiguelDLM/zotero-filters/releases/latest) [![GitHub Downloads](https://img.shields.io/github/downloads/MiguelDLM/zotero-filters/total?style=flat-square&logo=github&color=green)](https://github.com/MiguelDLM/zotero-filters/releases) [![Release date](https://img.shields.io/github/release-date/MiguelDLM/zotero-filters?style=flat-square)](https://github.com/MiguelDLM/zotero-filters/releases/latest) [![Last commit](https://img.shields.io/github/last-commit/MiguelDLM/zotero-filters?style=flat-square)](https://github.com/MiguelDLM/zotero-filters/commits/main)
[![Zotero Compatibility](https://img.shields.io/badge/Zotero-7%20%7C%208%20%7C%209%20%7C%2010-red?style=flat-square)](https://www.zotero.org) [![License](https://img.shields.io/github/license/MiguelDLM/zotero-filters?style=flat-square&color=orange)](https://github.com/MiguelDLM/zotero-filters/blob/main/LICENSE) [![Author](https://img.shields.io/badge/author-MiguelDLM-blueviolet?style=flat-square)](https://github.com/MiguelDLM)


Excel-style column header filters for the Zotero **7 / 8 / 9 / 10** item tree. Filter your library instantly by typing queries directly inside each column header.

🇪🇸 [Versión en español](./README.es.md)

---

## Screenshot

![Column Filters interface in Zotero](./example.png)

## Status

🚧 **Version 0.1.3.** The core functionality is ready. Search boxes are integrated into the column headers and queries filter results instantly as you type. Now compatible with Zotero 10.

## Features

- **Excel-style search boxes**: Integrated directly into each column header.
- **Instant filtering**: Live filtering (debounced to 300ms) or press `Enter` to filter immediately.
- **Cumulative filters (AND)**: Apply queries across multiple columns to narrow down results.
- **Easy clear**: A noticeable red "×" button with smooth hover effects appears inside the search box when active, allowing you to instantly clear the column's filter.
- **Focus protection**: Keeps your keyboard cursor focused while typing, preventing Zotero's default item tree from jumping or stealing focus.
- **Safe unmounting**: Restores Zotero's default header height and styles when the plugin is disabled or uninstalled.

## How it works

Zotero builds the item tree from the active *collection tree row*'s search object. Instead of fighting the virtualized table DOM internals (which recycle rows on scroll), this plugin safely wraps [...]

For the full design details, check out [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Development

Requirements: Node ≥ 18, a Zotero 7/8/9 binary, and a **dedicated dev profile**.

```bash
npm install
cp .env.example .env      # then edit paths to your machine (.env is gitignored)
npm start                 # launches Zotero with the plugin loaded + live reload
npm run build             # produces the .xpi in .scaffold/build
```

> ⚠️ Always develop against a **separate Zotero profile**, never your main library. Create one with `zotero -P`.

## Installation (end users)

1. Download the `.xpi` file from the [Releases](https://github.com/MiguelDLM/zotero-filters/releases) page.
2. In Zotero, go to **Tools → Add-ons**.
3. Click the gear icon (⚙) at the top-right and select **Install Add-on From File…**.
4. Select the downloaded `.xpi` file and confirm the installation.

## License

[AGPL-3.0-or-later](./LICENSE).
