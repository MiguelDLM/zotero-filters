// Column Filters — ciclo de vida del addon y montaje de la UI.

import {
  ColumnFilter,
  FilterSet,
  countActive,
  createEmptyFilterSet,
} from "./modules/filterModel";
import { applyToItemsView, clearAll } from "./modules/applyFilter";
import { FilterPopup } from "./modules/filterPopup";
import { log } from "./utils/log";

const NS_XUL = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
const BUTTON_ID = "column-filters-toolbar-button";

class ZoteroColumnFiltersAddon {
  id = "";
  version = "";
  rootURI = "";

  private set: FilterSet = createEmptyFilterSet();
  private windows = new Set<Window>();

  init({ id, version, rootURI }: { id: string; version: string; rootURI: string }) {
    this.id = id;
    this.version = version;
    this.rootURI = rootURI;
    log(`Initialized v${version}`);
  }

  addToAllWindows() {
    for (const win of Zotero.getMainWindows()) {
      if (win.ZoteroPane) this.onMainWindowLoad(win as unknown as Window);
    }
  }

  removeFromAllWindows() {
    for (const win of Array.from(this.windows)) this.onMainWindowUnload(win);
    clearAll();
  }

  onMainWindowLoad(win: Window) {
    this.windows.add(win);
    try {
      this.injectToolbarButton(win);
    } catch (e) {
      log("injectToolbarButton falló", e);
    }
  }

  onMainWindowUnload(win: Window) {
    this.windows.delete(win);
    win.document.getElementById(BUTTON_ID)?.remove();
  }

  shutdown() {
    this.removeFromAllWindows();
  }

  // --- UI ---------------------------------------------------------------

  private injectToolbarButton(win: Window) {
    const doc = win.document;
    if (doc.getElementById(BUTTON_ID)) return;

    // Ancla preferida: junto a la barra de búsqueda de la pestaña de biblioteca.
    const anchor =
      doc.getElementById("zotero-tb-search") ||
      doc.querySelector("#zotero-items-toolbar") ||
      doc.getElementById("zotero-tb-sync");
    if (!anchor) {
      log("No se encontró ancla para el botón de la barra");
      return;
    }

    const btn = doc.createElementNS(NS_XUL, "toolbarbutton") as any;
    btn.id = BUTTON_ID;
    btn.setAttribute("label", "Filtros");
    btn.setAttribute("tooltiptext", "Filtrar items por columna");
    btn.setAttribute("type", "button");
    btn.setAttribute(
      "style",
      "list-style-image: none; -moz-appearance: toolbarbutton; padding: 0 6px;",
    );
    btn.textContent = "⏷ Filtros";

    btn.addEventListener("command", () => this.openPopup(win, btn));
    anchor.parentNode?.insertBefore(btn, anchor.nextSibling);
    this.updateBadge(win);
  }

  private openPopup(win: Window, anchor: Element, preselectColumn?: string) {
    const popup = new FilterPopup(win, this.set, {
      onApply: (filter: ColumnFilter) => this.applyFilter(filter),
      onClear: (dataKey: string) => this.clearFilter(dataKey),
      onClearAll: () => this.clearFilters(),
    });
    popup.show(anchor, preselectColumn);
  }

  private async applyFilter(filter: ColumnFilter) {
    this.set.filters.set(filter.dataKey, filter);
    await applyToItemsView(this.set);
    this.updateAllBadges();
  }

  private async clearFilter(dataKey: string) {
    this.set.filters.delete(dataKey);
    await applyToItemsView(this.set);
    this.updateAllBadges();
  }

  private async clearFilters() {
    this.set.filters.clear();
    await applyToItemsView(this.set);
    this.updateAllBadges();
  }

  private updateAllBadges() {
    for (const win of this.windows) this.updateBadge(win);
  }

  private updateBadge(win: Window) {
    const btn = win.document.getElementById(BUTTON_ID);
    if (!btn) return;
    const n = countActive(this.set);
    btn.setAttribute("label", n > 0 ? `⏷ Filtros (${n})` : "⏷ Filtros");
    btn.textContent = n > 0 ? `⏷ Filtros (${n})` : "⏷ Filtros";
  }
}

const _addon = new ZoteroColumnFiltersAddon();
(globalThis as any).ZoteroColumnFilters = _addon;

export function init(params: any) {
  _addon.init(params);
}
export function addToAllWindows() {
  _addon.addToAllWindows();
}
export function removeFromAllWindows() {
  _addon.removeFromAllWindows();
}
export function onMainWindowLoad(win: any) {
  _addon.onMainWindowLoad(win);
}
export function onMainWindowUnload(win: any) {
  _addon.onMainWindowUnload(win);
}
export function shutdown() {
  _addon.shutdown();
}
