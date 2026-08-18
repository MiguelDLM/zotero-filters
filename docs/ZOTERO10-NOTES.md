# Zotero 10 API notes (verified findings)

This file collects **confirmed** facts about the Zotero 10 internal APIs this
plugin depends on, gathered while migrating from the Zotero 9 baseline in
`docs/ZOTERO9-NOTES.md`. Findings here were confirmed by extracting and
reading Zotero's real application JS from `omni.ja` (Firefox/Mozilla XPI
packaging format used to ship the app bundle), not by guessing from
changelogs.

> How to verify live: in Zotero 10 open **Tools → Developer → Run JavaScript**,
> or use the dev profile launched by `npm start`, and inspect the objects
> below.

## Item tree / view

- **CONFIRMED (source, 2026-08-18):** `itemsView.collectionTreeRow`
  (singular) is **removed** in Zotero 10. It's replaced by
  `itemsView.collectionTreeRows` (plural, an **array**). Zotero 10 added
  support for selecting multiple collections/saved searches/libraries at
  once in a single merged item view, so the view can now be backed by more
  than one collection-tree row simultaneously.
  - Our code normalizes both shapes via `getCollectionTreeRows(itemTree)` in
    `src/modules/applyFilter.ts`: returns `itemTree.collectionTreeRows` when
    it's an array (Zotero 10+), else wraps the singular
    `itemTree.collectionTreeRow` in a 1-element array (Zotero 7-9). The rest
    of the module loops over this array instead of assuming one active row.
  - Each `getSearchObject()` wrap, cache-clear, and refresh must now run
    per-row across all active rows, not just once.
- `itemsView.refresh()` and `itemsView.tree.invalidate()` — **unchanged**,
  still the re-render path after a search change (same as Zotero 9).

## Search engine

- **CONFIRMED (source, 2026-08-18):** `search.addCondition(condition,
  operator, value, required)` — the legacy 4th `required` boolean parameter
  now **throws** when truthy:
  `Error("The 'required' parameter is no longer supported; use a condition
  group")`. Any call still passing `true` as a 4th arg breaks on Zotero 10.
  Our code now always calls `addCondition` with exactly 3 args.
- **CONFIRMED (source, 2026-08-18):** condition groups replace the old
  `required` flag, via `Zotero.Search.combineConditions` and three special
  pseudo-conditions:
  - `addCondition('groupStart', 'true', '')` — opens a nested condition
    group.
  - `addCondition('groupEnd', 'true', '')` — closes the innermost open
    group.
  - `addCondition('joinMode', 'all'|'any', '')` — sets how the *current*
    group (or the root, if called before any `groupStart`) combines its
    conditions: `'all'` = AND, `'any'` = OR.
  - If `joinMode` is never set at the top level, the root defaults to
    `'all'` (AND) — this exactly matches Zotero 9's old default behavior
    when `required` was omitted, so unconditioned top-level AND filtering
    needs no group at all.
  - Worked example (mirrors what our "any" join mode now emits): to OR a set
    of conditions together *without* affecting the AND relationship to the
    rest of the search (e.g. Zotero's own quicksearch condition, or other
    column filters), wrap them in an isolated group:
    ```
    groupStart
      joinMode: any
      <condition 1>
      <condition 2>
      ...
    groupEnd
    ```
    This produces `(cond1 OR cond2 OR ...) AND <everything else in the
    search>`. See `patchSearchObject()` in `src/modules/applyFilter.ts` for
    the implementation.
- Operators (`is`, `isNot`, `contains`, `doesNotContain`, `beginsWith`,
  `isBefore`, `isAfter`, `isGreaterThan`, `isLessThan`, …) — **unchanged**
  from Zotero 9, including the `date`-field quirk documented in
  `ZOTERO9-NOTES.md` (`date`/`dateAdded`/`dateModified`/`accessDate` don't
  support `contains`; `is`/`isNot` do partial `LIKE` matching on
  year/year-month).

## Custom columns / toolbar anchors

No changes found or expected here; not re-verified against Zotero 10 source
this pass (out of scope for the `getSearchObject`/`addCondition` migration).
Carry over Zotero 9 findings from `ZOTERO9-NOTES.md` as **TO VERIFY** on a
live Zotero 10 client.

---

_Last verified against: Zotero 10 application source, extracted from
`omni.ja` (2026-08-18). Not yet run against a live Zotero 10 client — the
`collectionTreeRows` looping and `groupStart`/`groupEnd`/`joinMode` grouping
in `src/modules/applyFilter.ts` still need a live functional check._
