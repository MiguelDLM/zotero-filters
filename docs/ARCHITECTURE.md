# Architecture & Plan — Column Filters

This document is the design plan for the plugin. It explains the chosen approach,
the alternatives considered, the module layout, and the open risks.

## 1. Goal

Add **Excel/web-style column filters** to the Zotero item tree: from each column
the user can restrict the visible items by:

- a **checklist of distinct values** (the headline "autofilter" feature), and/or
- a **condition**: contains / does not contain / is / is not / begins with /
  greater / less / between.

Filters from several columns combine with **AND** by default (optionally OR).

## 2. Why this is non-trivial in Zotero

The item tree (`itemTree.jsx`) is a **React virtualized table**: only visible
rows exist in the DOM, rows are recycled on scroll, and the data source is the
active *collection tree row*. There is **no public API** to "show only these
rows" or to inject a client-side row predicate. Therefore a naive DOM-based
row-hiding filter is fragile and breaks on scroll.

Two official building blocks DO exist:

1. `Zotero.ItemTreeManager.registerColumn({ dataKey, label, pluginID,
   dataProvider, renderCell })` — for adding **custom columns** (not directly
   what we need, but useful context).
2. The tree is fed by a **`Zotero.Search`** object obtained from the collection
   tree row. Zotero's own quick-search and saved searches go through this engine.

## 3. Chosen approach: wrap the collection tree row's search object

Primary mechanism (implemented in `src/modules/applyFilter.ts`):

1. Get the active view: `ZoteroPane.itemsView` and its `collectionTreeRow`.
2. Save and **wrap `collectionTreeRow.getSearchObject()`** so the returned
   `Zotero.Search` gets our extra `addCondition(field, operator, value)` calls.
3. Refresh the tree (`itemsView.refresh()` + `tree.invalidate()`).
4. To clear: restore the original method and refresh.

Why this approach:

- It reuses Zotero's **real, indexed search engine** → correct, fast, paging-safe.
- It survives virtualization (we change *what data the tree asks for*, not the DOM).
- It is reasonably **version-robust**: `getSearchObject` + `getItems` is the
  stable pathway feeding the tree across Zotero 7→9.

### Mapping filters to search conditions

`src/modules/applyFilter.ts :: filterToConditions()`:

| UI operator   | Zotero condition operator (text) | (date fields)        |
| ------------- | -------------------------------- | -------------------- |
| contains      | `contains`                       | —                    |
| notContains   | `doesNotContain`                 | —                    |
| is            | `is`                             | —                    |
| isNot         | `isNot`                          | —                    |
| beginsWith    | `beginsWith`                     | —                    |
| greater       | `isGreaterThan`                  | `isAfter`            |
| less          | `isLessThan`                     | `isBefore`           |
| between       | two conditions (>= , <=)         | `isAfter`+`isBefore` |
| **inSet**     | see below                        |                      |

**`inSet` (the checklist).** A checklist is "keep rows whose value is one of the
checked ones". Implemented as the complement: add an `isNot` condition for every
**unchecked** value. Because conditions AND together, this keeps exactly the
checked set — and it fits the default AND join cleanly without needing OR groups.
Trade-off: many unchecked values → many conditions (fine for typical libraries;
revisit with a real OR-group/subsearch later).

Column → search field mapping lives in `src/modules/columns.ts`
(`COLUMN_TO_SEARCH_FIELD`). Columns that don't map to a searchable Zotero field
(e.g. plugin custom columns) are skipped and logged.

## 4. UI

**Primary UI (v0.2): a filter box inside every column header** — Excel-style.

- `src/modules/headerFilters.ts` injects a text `<input>` into each
  `div.cell` of `div.virtualized-table-header`, below the column title. As the
  user types, the column is filtered live (debounced ~300ms) on the active
  collection using a `contains` condition.
- **Why inside the cell** (not a separate row): column width is driven by
  `flex-basis` on the cell itself. Injecting the input into the cell makes it
  inherit that width, so it stays aligned automatically on resize, reorder, and
  horizontal scroll — no manual width mirroring.
- **Surviving React re-renders:** the header is React-rendered and rebuilt on
  collection change / sort / column edits, which removes our inputs. A
  `MutationObserver` on the header re-injects them and restores their value from
  the `FilterSet`.
- **Not stealing header clicks:** `mousedown`/`mouseup`/`click`/`dblclick` on the
  input call `stopPropagation()` so typing doesn't trigger column sort.
- The column `dataKey` is read from the header cell's `span.label` className
  (`label <dataKey>`); `.resizer` elements are ignored.

**Deferred:** `src/modules/filterPopup.ts` (XUL `<panel>` with operator +
distinct-value checklist) is kept for an advanced per-column menu (operators
other than `contains`, value checklist) but is not wired into the header UI yet.

## 5. Module layout

```
src/
  index.ts              Addon lifecycle + toolbar button + state (FilterSet)
  modules/
    filterModel.ts      Pure types/helpers (no Zotero deps) — unit-testable
    columns.ts          Active item tree, visible columns, column→field map,
                        distinct-value collection
    applyFilter.ts      Filter → Zotero.Search conditions, search-object wrap
    filterPopup.ts      XUL popup UI
  utils/
    log.ts              Zotero.debug wrapper ("[ColumnFilters] …")
    ztoolkit.ts         zotero-plugin-toolkit instance
addon/
  bootstrap.js          Bootstrapped entry; loads content/index.js bundle
  manifest.json         WebExtension manifest (id, versions)
  prefs.js              Default preferences
  locale/*/column-filters.ftl   Fluent strings (en-US, es-ES)
```

## 6. Open risks / to verify against live Zotero 9

Tracked in detail in [`ZOTERO9-NOTES.md`](./ZOTERO9-NOTES.md):

1. Exact name/shape of `collectionTreeRow.getSearchObject()` in Zotero 9 (the
   `main` branch refactored item tree into a `rowProvider`).
2. Whether `addCondition` supports `isGreaterThan`/`isLessThan` for the fields we
   target, or whether numeric/year filtering needs special handling.
3. The correct toolbar anchor id across Zotero 7/8/9.
4. XUL `<panel>`/`<menulist>` availability and styling under the current theme.

## 7. Roadmap

- v0.1 — scaffold, popup, AND filters via search wrap *(current)*
- v0.2 — verified Zotero 9 integration, funnel in headers, badge polish
- v0.3 — persist filters per collection, preferences pane
- v0.4 — OR groups, numeric/year smart handling, localized operator labels
