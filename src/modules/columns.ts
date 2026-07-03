// Puente entre las columnas visibles del item tree y el motor de búsqueda de Zotero.
//
// AVISO (Zotero 9): los nombres internos de la vista de items están en evolución.
// Todo acceso a internals va envuelto en try/catch y se registra en el log para
// poder confirmar la API real contra el cliente instalado (ver docs/ZOTERO9-NOTES.md).

import { log } from "../utils/log";

export interface ColumnInfo {
  dataKey: string;
  label: string;
}

/** Devuelve la vista de items activa (ZoteroPane.itemsView). */
export function getActiveItemTree(): any | null {
  try {
    const pane = Zotero.getActiveZoteroPane();
    return pane?.itemsView ?? null;
  } catch (e) {
    log("getActiveItemTree failed", e);
    return null;
  }
}

/**
 * Localiza el elemento raíz del item tree (VirtualizedTable) en una ventana.
 * Intenta primero la referencia interna `tree._topDiv`; si no, cae al id conocido.
 */
export function getItemTreeRoot(win: Window): HTMLElement | null {
  try {
    const itemTree = getActiveItemTree();
    const root = itemTree?.tree?._topDiv as HTMLElement | undefined;
    // El pane "activo" es global: con varias ventanas abiertas puede pertenecer
    // a OTRA ventana, y usar su root aquí inyectaría los inputs donde no toca.
    if (root && root.isConnected && root.ownerDocument?.defaultView === win) {
      return root;
    }
  } catch (e) {
    log("getItemTreeRoot via _topDiv failed", e);
  }
  // El item tree principal de ZoteroPane se monta con este id.
  return (
    (win.document.getElementById("item-tree-main-default") as HTMLElement) ||
    (win.document.querySelector(
      "#zotero-items-tree .virtualized-table, #item-tree-main-default",
    ) as HTMLElement) ||
    null
  );
}

export interface HeaderCell {
  dataKey: string;
  cell: HTMLElement;
}

/**
 * Devuelve las celdas de cabecera de columna del item tree con su dataKey.
 * El dataKey se lee de la clase del `span.label` (className = "label <dataKey>").
 * Los `.resizer` se descartan automáticamente (no son `.cell`).
 */
export function getHeaderCells(root: HTMLElement): HeaderCell[] {
  const out: HeaderCell[] = [];
  try {
    const header = root.querySelector(".virtualized-table-header");
    if (!header) return out;
    const cells = Array.from(header.querySelectorAll(".cell")) as HTMLElement[];
    for (const cell of cells) {
      const label = cell.querySelector("span.label");
      const dataKey = label
        ? ((Array.from(label.classList) as string[]).find(
            (c) => c !== "label",
          ) ?? "")
        : "";
      if (!dataKey) continue;
      out.push({ dataKey, cell });
    }
  } catch (e) {
    log("getHeaderCells failed", e);
  }
  return out;
}

/** Columnas actualmente visibles en el item tree, con su etiqueta. */
export function getVisibleColumns(itemTree: any): ColumnInfo[] {
  const out: ColumnInfo[] = [];
  try {
    // En Zotero 7+ las columnas viven en itemTree._getColumns() / .columns.
    const cols =
      (typeof itemTree._getColumns === "function" && itemTree._getColumns()) ||
      itemTree.columns ||
      [];
    for (const c of cols) {
      if (!c || c.hidden) continue;
      const dataKey = c.dataKey ?? c.id;
      if (!dataKey) continue;
      const label =
        (typeof c.label === "string" && c.label) ||
        (c.label && Zotero.getString?.(c.label)) ||
        dataKey;
      out.push({ dataKey, label });
    }
  } catch (e) {
    log("getVisibleColumns failed", e);
  }
  return out;
}

/**
 * Mapea un dataKey de columna al nombre de condición de búsqueda de Zotero.
 * La mayoría de dataKeys coinciden con campos de Zotero; aquí cubrimos los casos
 * especiales. Si no hay mapeo, se devuelve el propio dataKey (Zotero.Search
 * acepta gran parte de los campos por su nombre).
 */
const COLUMN_TO_SEARCH_FIELD: Record<string, string> = {
  title: "title",
  firstCreator: "creator",
  creator: "creator",
  date: "date",
  year: "date",
  dateAdded: "dateAdded",
  dateModified: "dateModified",
  publisher: "publisher",
  publicationTitle: "publicationTitle",
  journalAbbreviation: "journalAbbreviation",
  itemType: "itemType",
  language: "language",
  DOI: "DOI",
  ISBN: "ISBN",
  ISSN: "ISSN",
  callNumber: "callNumber",
  rights: "rights",
  extra: "extra",
  archive: "archive",
  archiveLocation: "archiveLocation",
  libraryCatalog: "libraryCatalog",
  callbackTitle: "title",
  pages: "pages",
  volume: "volume",
  issue: "issue",
  series: "series",
  edition: "edition",
  place: "place",
  abstractNote: "abstractNote",
};

export function mapColumnToSearchField(dataKey: string): string | null {
  if (dataKey in COLUMN_TO_SEARCH_FIELD) return COLUMN_TO_SEARCH_FIELD[dataKey];
  // dataKeys de columnas de plugins suelen llevar prefijo; no son buscables vía Search.
  if (dataKey.includes("-") || dataKey.includes("/")) return null;
  return dataKey;
}

/**
 * Recolecta los valores únicos mostrados en una columna, recorriendo las filas
 * cargadas del item tree. Se usa para la lista de comprobación (estilo Excel).
 */
export function collectDistinctValues(
  itemTree: any,
  dataKey: string,
  max: number,
): string[] {
  const seen = new Set<string>();
  try {
    const rowCount: number =
      typeof itemTree.rowCount === "number"
        ? itemTree.rowCount
        : (itemTree._rows?.length ?? 0);
    for (let i = 0; i < rowCount && seen.size < max; i++) {
      let val = "";
      try {
        if (typeof itemTree.getRowString === "function") {
          val = itemTree.getRowString(i, dataKey) ?? "";
        } else {
          const item = itemTree.getRow?.(i)?.ref;
          val = item?.getField?.(dataKey) ?? "";
        }
      } catch {
        /* fila no disponible */
      }
      val = (val ?? "").toString().trim();
      if (val) seen.add(val);
    }
  } catch (e) {
    log("collectDistinctValues failed", e);
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}
