// Panel emergente de filtro por columna (estilo autofiltro de Excel).
//
// Construye un <panel> XUL anclado al botón de la barra de items. Permite elegir
// columna, operador y valor, o marcar valores en una lista (inSet). Devuelve el
// ColumnFilter resultante mediante callback.

import {
  ColumnFilter,
  FilterOperator,
  FilterSet,
  isFilterEffective,
} from "./filterModel";
import {
  ColumnInfo,
  collectDistinctValues,
  getActiveItemTree,
  getVisibleColumns,
} from "./columns";
import { log } from "../utils/log";

const NS_XUL =
  "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";

const OPERATORS: { op: FilterOperator; label: string }[] = [
  { op: "inSet", label: "Lista de valores" },
  { op: "contains", label: "Contiene" },
  { op: "notContains", label: "No contiene" },
  { op: "is", label: "Es igual a" },
  { op: "isNot", label: "No es igual a" },
  { op: "beginsWith", label: "Empieza por" },
  { op: "greater", label: "Mayor que" },
  { op: "less", label: "Menor que" },
  { op: "between", label: "Entre" },
];

const MAX_DISTINCT = 500;

export interface PopupCallbacks {
  onApply: (filter: ColumnFilter) => void;
  onClear: (dataKey: string) => void;
  onClearAll: () => void;
}

export class FilterPopup {
  constructor(
    private win: Window,
    private set: FilterSet,
    private cb: PopupCallbacks,
  ) {}

  show(anchor: Element, preselectColumn?: string): void {
    const doc = this.win.document;
    const itemTree = getActiveItemTree();
    if (!itemTree) {
      this.win.alert("No hay una vista de items activa.");
      return;
    }
    const columns = getVisibleColumns(itemTree);
    if (!columns.length) {
      this.win.alert("No se detectaron columnas en la vista actual.");
      return;
    }

    this.destroyExisting(doc);

    const panel = doc.createElementNS(NS_XUL, "panel") as any;
    panel.id = "column-filters-panel";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("noautohide", "false");

    const box = doc.createElementNS(NS_XUL, "vbox");
    box.setAttribute("style", "padding: 10px; min-width: 280px; gap: 6px;");

    // Selector de columna
    const colMenu = this.buildColumnMenu(doc, columns, preselectColumn);
    box.appendChild(this.labeled(doc, "Columna", colMenu));

    // Selector de operador
    const opMenu = this.buildOperatorMenu(doc);
    box.appendChild(this.labeled(doc, "Condición", opMenu));

    // Contenedor dinámico para valor / checklist
    const valueBox = doc.createElementNS(NS_XUL, "vbox");
    valueBox.id = "column-filters-value-box";
    box.appendChild(valueBox);

    const rebuildValue = () =>
      this.buildValueArea(doc, valueBox, itemTree, colMenu.value, opMenu.value);
    colMenu.addEventListener("command", rebuildValue);
    opMenu.addEventListener("command", rebuildValue);
    rebuildValue();

    // Botones
    const btnRow = doc.createElementNS(NS_XUL, "hbox");
    btnRow.setAttribute("style", "margin-top: 8px; gap: 6px; justify-content: flex-end;");

    const applyBtn = doc.createElementNS(NS_XUL, "button") as any;
    applyBtn.setAttribute("label", "Aplicar");
    applyBtn.addEventListener("command", () => {
      const filter = this.collectFilter(doc, columns, colMenu.value, opMenu.value);
      if (filter) this.cb.onApply(filter);
      panel.hidePopup();
    });

    const clearBtn = doc.createElementNS(NS_XUL, "button") as any;
    clearBtn.setAttribute("label", "Quitar");
    clearBtn.addEventListener("command", () => {
      this.cb.onClear(colMenu.value);
      panel.hidePopup();
    });

    const clearAllBtn = doc.createElementNS(NS_XUL, "button") as any;
    clearAllBtn.setAttribute("label", "Quitar todos");
    clearAllBtn.addEventListener("command", () => {
      this.cb.onClearAll();
      panel.hidePopup();
    });

    btnRow.append(clearAllBtn, clearBtn, applyBtn);
    box.appendChild(btnRow);
    panel.appendChild(box);

    const popupset =
      doc.querySelector("popupset") ||
      doc.documentElement.appendChild(doc.createElementNS(NS_XUL, "popupset"));
    popupset.appendChild(panel);

    panel.openPopup(anchor, "after_start", 0, 0, false, false);
  }

  private buildColumnMenu(
    doc: Document,
    columns: ColumnInfo[],
    preselect?: string,
  ): any {
    const menu = doc.createElementNS(NS_XUL, "menulist") as any;
    const popup = doc.createElementNS(NS_XUL, "menupopup");
    for (const c of columns) {
      const item = doc.createElementNS(NS_XUL, "menuitem") as any;
      item.setAttribute("label", c.label);
      item.setAttribute("value", c.dataKey);
      popup.appendChild(item);
    }
    menu.appendChild(popup);
    menu.value = preselect ?? columns[0].dataKey;
    return menu;
  }

  private buildOperatorMenu(doc: Document): any {
    const menu = doc.createElementNS(NS_XUL, "menulist") as any;
    const popup = doc.createElementNS(NS_XUL, "menupopup");
    for (const { op, label } of OPERATORS) {
      const item = doc.createElementNS(NS_XUL, "menuitem") as any;
      item.setAttribute("label", label);
      item.setAttribute("value", op);
      popup.appendChild(item);
    }
    menu.appendChild(popup);
    menu.value = "inSet";
    return menu;
  }

  private buildValueArea(
    doc: Document,
    container: Element,
    itemTree: any,
    dataKey: string,
    operator: FilterOperator,
  ): void {
    while (container.firstChild) container.removeChild(container.firstChild);

    if (operator === "inSet") {
      const values = collectDistinctValues(itemTree, dataKey, MAX_DISTINCT);
      const prev = this.set.filters.get(dataKey);
      const selected = new Set(prev?.selected ?? values);

      const search = doc.createElementNS(NS_XUL, "search-textbox") as any;
      // Fallback a un input HTML si search-textbox no existe.
      const filterInput = doc.createElementNS(
        "http://www.w3.org/1999/xhtml",
        "input",
      ) as HTMLInputElement;
      filterInput.placeholder = "Buscar valores…";
      filterInput.setAttribute("style", "margin-bottom: 4px;");
      container.appendChild(filterInput);

      const list = doc.createElementNS(NS_XUL, "vbox");
      list.setAttribute(
        "style",
        "max-height: 240px; overflow-y: auto; border: 1px solid var(--fill-quinary); padding: 4px;",
      );
      list.id = "column-filters-checklist";

      const addCheck = (label: string) => {
        const cb = doc.createElementNS(NS_XUL, "checkbox") as any;
        cb.setAttribute("label", label || "(vacío)");
        cb.setAttribute("value", label);
        cb.checked = selected.has(label);
        list.appendChild(cb);
      };
      values.forEach(addCheck);
      container.appendChild(list);

      filterInput.addEventListener("input", () => {
        const q = filterInput.value.toLowerCase();
        for (const cb of Array.from(list.children) as any[]) {
          cb.hidden = q && !cb.getAttribute("value").toLowerCase().includes(q);
        }
      });
      // Guardamos el dominio en un atributo para recuperarlo al aplicar.
      container.setAttribute("data-domain", JSON.stringify(values));
    } else if (operator === "between") {
      container.appendChild(this.textInput(doc, "column-filters-v1", "Desde"));
      container.appendChild(this.textInput(doc, "column-filters-v2", "Hasta"));
    } else {
      const prev = this.set.filters.get(dataKey);
      container.appendChild(
        this.textInput(doc, "column-filters-v1", "Valor", prev?.value),
      );
    }
  }

  private collectFilter(
    doc: Document,
    columns: ColumnInfo[],
    dataKey: string,
    operator: FilterOperator,
  ): ColumnFilter | null {
    const label = columns.find((c) => c.dataKey === dataKey)?.label ?? dataKey;
    const base: ColumnFilter = { dataKey, label, operator };

    if (operator === "inSet") {
      const list = doc.getElementById("column-filters-checklist");
      const valueBox = doc.getElementById("column-filters-value-box");
      const domain: string[] = JSON.parse(
        valueBox?.getAttribute("data-domain") ?? "[]",
      );
      const selected: string[] = [];
      for (const cb of Array.from(list?.children ?? []) as any[]) {
        if (cb.checked) selected.push(cb.getAttribute("value"));
      }
      base.selected = selected;
      base.domain = domain;
    } else if (operator === "between") {
      base.value = (doc.getElementById("column-filters-v1") as any)?.value ?? "";
      base.value2 = (doc.getElementById("column-filters-v2") as any)?.value ?? "";
    } else {
      base.value = (doc.getElementById("column-filters-v1") as any)?.value ?? "";
    }

    if (!isFilterEffective(base)) {
      log("Filtro vacío, no se aplica");
      return null;
    }
    return base;
  }

  private textInput(
    doc: Document,
    id: string,
    placeholder: string,
    value?: string,
  ): Element {
    const input = doc.createElementNS(
      "http://www.w3.org/1999/xhtml",
      "input",
    ) as HTMLInputElement;
    input.id = id;
    input.placeholder = placeholder;
    if (value) input.value = value;
    input.setAttribute("style", "width: 100%; margin: 2px 0;");
    return input;
  }

  private labeled(doc: Document, text: string, control: Element): Element {
    const row = doc.createElementNS(NS_XUL, "vbox");
    const lbl = doc.createElementNS(NS_XUL, "label") as any;
    lbl.setAttribute("value", text);
    row.append(lbl, control);
    return row;
  }

  private destroyExisting(doc: Document): void {
    const old = doc.getElementById("column-filters-panel");
    if (old) old.remove();
  }
}
