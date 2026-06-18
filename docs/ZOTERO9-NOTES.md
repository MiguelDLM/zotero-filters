# Zotero 9 API notes (verified findings)

This file collects **confirmed** facts about the Zotero 9 internal APIs this
plugin depends on. Update it as things are verified against a live client.
(Free-form, machine-specific scratch notes go in the gitignored `.agent/`
folder instead — see `.agent/README.md`.)

> How to verify live: in Zotero open **Tools → Developer → Run JavaScript**, or
> use the dev profile launched by `npm start`, and inspect the objects below.

## Item tree / view

- `Zotero.getActiveZoteroPane().itemsView` → the active `ItemTree` instance.
- `itemsView.collectionTreeRow` → the active collection/library row.
- `itemsView.collectionTreeRow.getSearchObject()` → **TO VERIFY**: returns a
  `Zotero.Search` used to populate the tree. We wrap this to add conditions.
  - Zotero `main` refactored some of this into a `rowProvider`; confirm the
    method still exists on the collection tree row (or find the new owner).
- `itemsView.refresh()` and `itemsView.tree.invalidate()` → re-render after a
  search change. **TO VERIFY** exact names.
- Columns: `itemsView._getColumns()` or `itemsView.columns` → array with
  `{ dataKey, label, hidden }`. **TO VERIFY** shape on v9.
- `itemsView.getRowString(row, dataKey)` → displayed string for a cell (used to
  collect distinct values). **TO VERIFY**.

## Custom columns (context, not yet used)

- `Zotero.ItemTreeManager.registerColumn({ dataKey, label, pluginID,
  dataProvider, renderCell })` — singular form in Zotero 7.0.10-beta.2+
  (was `registerColumns`, plural, taking an array — now deprecated).
- `dataProvider(item, dataKey)` must return a **string**; use `renderCell` for
  custom DOM.
- Columns auto-unregister when the plugin is disabled if `pluginID` is set.

## Search engine

- `new Zotero.Search()` / `search.addCondition(condition, operator, value,
  required)`.
- `search.addCondition('joinMode', 'any'|'all', null)` toggles AND/OR.
- Operators seen in Zotero: `is`, `isNot`, `contains`, `doesNotContain`,
  `beginsWith`, `isBefore`, `isAfter`, `isInTheLast`, … **TO VERIFY** which
  apply to numeric fields (`isGreaterThan`/`isLessThan` may not exist for all).

## Toolbar anchors

- Quick search box id: `zotero-tb-search` (Zotero 6/7). **TO VERIFY** on 8/9.
- Items toolbar container: `zotero-items-toolbar`. **TO VERIFY**.

---

_Last verified against: (none yet — pending first live run)._
