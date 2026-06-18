/* eslint-disable no-undef */
// Zotero bootstrapped plugin entry point — Column Filters
//
// Carga el bundle generado por esbuild (content/index.js) que expone el objeto
// global `ZoteroColumnFilters`, e invoca su ciclo de vida.

function install(data, reason) {}
function uninstall(data, reason) {}

async function startup({ id, version, resourceURI, rootURI }, reason) {
  if (!rootURI && resourceURI) rootURI = resourceURI.spec;

  await Zotero.uiReadyPromise;

  const uri = rootURI + "content/index.js";
  try {
    Services.scriptloader.loadSubScript(uri, globalThis);

    if (typeof globalThis.ZoteroColumnFilters !== "undefined") {
      Zotero.ZoteroColumnFilters = globalThis.ZoteroColumnFilters;
      ZoteroColumnFilters.init({ id, version, rootURI });
      ZoteroColumnFilters.addToAllWindows();
    } else {
      Zotero.debug("[ColumnFilters ERROR] global not found after loading script.");
    }
  } catch (err) {
    Zotero.debug(`[ColumnFilters ERROR] Failed to load plugin: ${err}`);
  }
}

function shutdown({ id, version, rootURI }, reason) {
  if (reason === APP_SHUTDOWN) {
    return;
  }
  if (typeof globalThis.ZoteroColumnFilters !== "undefined") {
    ZoteroColumnFilters.removeFromAllWindows();
    ZoteroColumnFilters.shutdown();
    delete globalThis.ZoteroColumnFilters;
    delete Zotero.ZoteroColumnFilters;
  }
}

function onMainWindowLoad({ window }) {
  if (typeof globalThis.ZoteroColumnFilters !== "undefined") {
    globalThis.ZoteroColumnFilters.onMainWindowLoad(window);
  }
}

function onMainWindowUnload({ window }) {
  if (typeof globalThis.ZoteroColumnFilters !== "undefined") {
    globalThis.ZoteroColumnFilters.onMainWindowUnload(window);
  }
}
