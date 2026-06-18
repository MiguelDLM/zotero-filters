# Column Filters for Zotero

> Excel-style column header filters for the Zotero **7 / 8 / 9** item tree.
> Click the **Filters** button (next to the search box), pick a column, and
> filter your library by checking values or by conditions like *contains*,
> *is*, *greater than*, *between*…

🇪🇸 [Versión en español](./README.es.md)

---

## Status

🚧 **Early development (v0.1.0).** The project scaffold, UI, and the
search-engine integration layer are in place. The exact internal item-tree API
on Zotero 9 is still being verified against a live client — see
[`docs/ZOTERO9-NOTES.md`](./docs/ZOTERO9-NOTES.md).

## Features (planned / in progress)

- [x] Project scaffold (TypeScript + `zotero-plugin-scaffold`)
- [x] Toolbar button + per-column filter popup (column / operator / value)
- [x] "List of values" mode (Excel-like checklist of distinct values)
- [x] Filter → `Zotero.Search` condition translation, combined with AND
- [ ] Funnel icon injected into each column header (best-effort)
- [ ] Persisting filters per collection
- [ ] OR groups within a single column for arbitrary value sets
- [ ] Preferences pane

## How it works (short version)

Zotero builds the item tree from the active *collection tree row*'s search
object. Instead of fighting the virtualized table internals, this plugin wraps
that search object to **add conditions** derived from your column filters, then
refreshes the view. Clearing a filter restores the original search.

The full design rationale is in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Development

Requirements: Node ≥ 18, a Zotero 7/8/9 binary, and a **dedicated dev profile**.

```bash
npm install
cp .env.example .env      # then edit paths to your machine (.env is gitignored)
npm start                 # launches Zotero with the plugin loaded + live reload
npm run build             # produces the .xpi in .scaffold/build
```

> ⚠️ Always develop against a **separate Zotero profile**, never your main
> library. Create one with `zotero -P`.

## Installation (end users)

Once a release exists: download the `.xpi` from the
[Releases](https://github.com/MiguelDLM/Zotero-filter/releases) page, then in
Zotero go to **Tools → Plugins → ⚙ → Install Plugin From File…**

## License

[AGPL-3.0-or-later](./LICENSE).
