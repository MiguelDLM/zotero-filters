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
- `itemsView.collectionTreeRow.getSearchObject()` → **CONFIRMED (live, 2026-06-18)**:
  it exists, is **async**, and returns a real `Zotero.Search` (has `addCondition`).
  Call chain feeding the tree: `getItems()` → `getSearchResults()` (caches in
  `_cachedResults`, calls `s.search()`) → `getSearchObject()`.
  - ⚠️ **Gotcha:** the promise it returns is NOT `instanceof Promise` in our
    bundle's realm (Zotero.Promise/bluebird). Always `await` the original; do
    not branch on `instanceof Promise` (that leaves you holding the unresolved
    promise → `search.addCondition is not a function`).
  - To force a fresh query after changing conditions, call
    `collectionTreeRow.clearCache()` (what `setSearch` uses), then
    `itemsView.refresh()`.
  - Quick-search is added internally as `addCondition('quicksearch-<mode>',
    'contains', searchText)` on the outer scoped search — our per-column
    `addCondition('title','contains',…)` etc. are added the same way.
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
- **`date` field (CONFIRMED 2026-06-18):** does **NOT** support `contains`.
  Operators: `is`, `isNot`, `isBefore`, `isAfter`, `isInTheLast`. `is`/`isNot`
  accept **partial** values via `LIKE`: "2001" → `2001-__-__` (matches the whole
  year), "2001-05" → that month. `isBefore`/`isAfter` need full dates. So for the
  header box (which sends `contains`) we translate `contains`→`is` for date
  fields. Applies to `date`, `dateAdded`, `dateModified`, `accessDate`.

## Toolbar anchors

- Quick search box id: `zotero-tb-search` (Zotero 6/7). **TO VERIFY** on 8/9.
- Items toolbar container: `zotero-items-toolbar`. **TO VERIFY**.

---

_Last verified against: (none yet — pending first live run)._
