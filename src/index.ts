// Column Filters — ciclo de vida del addon y montaje de la UI.
//
// UI: una casilla de filtro inyectada en cada cabecera de columna del item tree
// (estilo Excel). El usuario escribe y la colección activa se filtra en vivo.

import { FilterSet, createEmptyFilterSet } from "./modules/filterModel";
import { applyToItemsView, clearAll } from "./modules/applyFilter";
import { HeaderFilters } from "./modules/headerFilters";
import { log } from "./utils/log";

class ZoteroColumnFiltersAddon {
  id = "";
  version = "";
  rootURI = "";

  private set: FilterSet = createEmptyFilterSet();
  private byWindow = new Map<Window, HeaderFilters>();

  init({ id, version, rootURI }: { id: string; version: string; rootURI: string }) {
    this.id = id;
    this.version = version;
    this.rootURI = rootURI;
    log(`Initialized v${version}`);
  }

  addToAllWindows() {
    for (const win of Zotero.getMainWindows()) {
      if ((win as any).ZoteroPane) this.onMainWindowLoad(win as unknown as Window);
    }
  }

  removeFromAllWindows() {
    for (const win of Array.from(this.byWindow.keys())) this.onMainWindowUnload(win);
    clearAll();
  }

  onMainWindowLoad(win: Window) {
    if (this.byWindow.has(win)) return;
    try {
      const hf = new HeaderFilters(win, this.set, () => applyToItemsView(this.set));
      hf.mount();
      this.byWindow.set(win, hf);
      log("HeaderFilters mounted");
    } catch (e) {
      log("onMainWindowLoad failed", e);
    }
  }

  onMainWindowUnload(win: Window) {
    const hf = this.byWindow.get(win);
    if (hf) {
      hf.unmount();
      this.byWindow.delete(win);
    }
  }

  shutdown() {
    this.removeFromAllWindows();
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
