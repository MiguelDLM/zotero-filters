// Inyecta una casilla de filtro dentro de cada cabecera de columna del item tree
// (estilo "autofiltro" de Excel) y filtra la colección activa en vivo mientras
// el usuario escribe.
//
// Por qué inyectar DENTRO de cada `.cell` y no una fila aparte: el ancho de cada
// columna lo controla `flex-basis` en la propia celda. Al meter el input en la
// celda, hereda el ancho y se mantiene alineado solo al redimensionar, reordenar
// y hacer scroll horizontal. La cabecera es React y se re-renderiza, así que un
// MutationObserver reinyecta los inputs (restaurando su valor) cuando desaparecen.
//
// Filtros acumulativos (AND): cada columna guarda su propio filtro en el FilterSet
// y `applyToItemsView` aplica todos a la vez. Al quitar uno (botón ×, o vaciar el
// texto) se reaplican los demás, así que volver atrás es trivial. Un input con
// filtro activo se resalta tenuemente para que el usuario no olvide desactivarlo.

import { FilterSet } from "./filterModel";
import { getHeaderCells, getItemTreeRoot } from "./columns";
import { getString } from "../utils/locale";
import { log } from "../utils/log";

const XHTML = "http://www.w3.org/1999/xhtml";
const INPUT_CLASS = "column-filters-input";
const CLEAR_CLASS = "column-filters-clear";
const DEBOUNCE_MS = 300;
// La cabecera puede tardar en montarse (React); se reintenta un número acotado
// de veces en vez de indefinidamente, para no dejar un bucle vivo si la ventana
// no llega a tener item tree (p.ej. ventanas secundarias).
const OBSERVE_RETRY_MS = 500;
const OBSERVE_MAX_RETRIES = 20;
const HEADER_EVENTS = [
  "mousedown",
  "mouseup",
  "click",
  "dblclick",
  "keydown",
  "keypress",
  "keyup",
];

export class HeaderFilters {
  private observer: MutationObserver | null = null;
  private debounceTimer: number | null = null;
  private retryTimer: number | null = null;
  private retriesLeft = OBSERVE_MAX_RETRIES;
  private injecting = false;
  private disposed = false;

  constructor(
    private win: Window,
    private set: FilterSet,
    private apply: () => Promise<unknown> | unknown,
  ) {}

  mount(): void {
    this.inject();
    this.observe();
  }

  unmount(): void {
    this.disposed = true;
    this.observer?.disconnect();
    this.observer = null;
    if (this.debounceTimer) this.win.clearTimeout(this.debounceTimer);
    this.debounceTimer = null;
    if (this.retryTimer) this.win.clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.removeInputs();
    this.restoreHeaderStyles();
  }

  /** Reinyecta tras un cambio externo de columnas/colección. */
  refresh(): void {
    this.inject();
  }

  private observe(): void {
    if (this.disposed) return;
    const root = getItemTreeRoot(this.win);
    const header = root?.querySelector(".virtualized-table-header");
    if (!header) {
      if (this.retriesLeft-- > 0) {
        this.retryTimer = this.win.setTimeout(
          () => this.observe(),
          OBSERVE_RETRY_MS,
        ) as unknown as number;
      } else {
        log("Cabecera del item tree no encontrada; se deja de observar");
      }
      return;
    }
    this.retryTimer = null;
    const observer = new this.win.MutationObserver(() => {
      if (this.injecting) return;
      this.inject();
    });
    observer.observe(header, { childList: true, subtree: true });
    this.observer = observer;
    // La cabecera pudo aparecer después de mount(); asegurar la inyección inicial.
    this.inject();
  }

  private inject(): void {
    const root = getItemTreeRoot(this.win);
    if (!root) return;
    const cells = getHeaderCells(root);
    if (!cells.length) return;

    const header = root.querySelector(".virtualized-table-header") as HTMLElement | null;
    if (header) {
      header.style.setProperty("height", "56px", "important");
      header.style.setProperty("min-height", "56px", "important");
    }

    this.injecting = true;
    try {
      for (const { dataKey, cell } of cells) {
        const existing = cell.querySelector<HTMLInputElement>(`.${INPUT_CLASS}`);
        if (existing) {
          // Ya existe: sincroniza valor y estado visual con el FilterSet.
          const current = this.set.filters.get(dataKey)?.value ?? "";
          if (
            existing.value !== current &&
            this.win.document.activeElement !== existing
          ) {
            existing.value = current;
          }
          const clearBtn = cell.querySelector<HTMLElement>(`.${CLEAR_CLASS}`);
          this.setActiveState(existing, clearBtn, !!current.trim());
          continue;
        }
        this.injectInto(dataKey, cell);
      }
    } catch (e) {
      log("inject failed", e);
    } finally {
      this.injecting = false;
    }
  }

  private injectInto(dataKey: string, cell: HTMLElement): void {
    const doc = this.win.document;

    // Posicionamiento relativo + padding inferior para alojar el buscador abajo
    // sin alterar el flex original del título.
    cell.style.setProperty("position", "relative", "important");
    cell.style.setProperty("padding-bottom", "26px", "important");
    cell.style.setProperty("box-sizing", "border-box", "important");
    cell.style.setProperty("height", "100%", "important");
    cell.style.setProperty("overflow", "visible", "important");

    const input = doc.createElementNS(XHTML, "input") as HTMLInputElement;
    input.className = INPUT_CLASS;
    input.type = "text";
    input.placeholder = "⏷";
    input.title = getString(
      this.win,
      "column-filters-input-tooltip",
      "Filter this column",
    );
    input.value = this.set.filters.get(dataKey)?.value ?? "";
    input.style.cssText = [
      "position: absolute !important",
      "bottom: 3px !important",
      "left: 4px !important",
      "right: 4px !important",
      "height: 20px !important",
      "box-sizing: border-box !important",
      "margin: 0 !important",
      "padding: 1px 4px !important",
      "font-size: 11px !important",
      "font-weight: normal !important",
      "border: 1px solid var(--fill-quinary, #ccc) !important",
      "border-radius: 3px !important",
      "background: var(--material-background, Field) !important",
      "color: var(--fill-primary, FieldText) !important",
    ].join("; ");

    // Botón "×" para limpiar el filtro de esta columna.
    const clearBtn = doc.createElementNS(XHTML, "span") as HTMLElement;
    clearBtn.className = CLEAR_CLASS;
    clearBtn.textContent = "×";
    clearBtn.title = getString(
      this.win,
      "column-filters-clear-tooltip",
      "Clear this column's filter",
    );
    clearBtn.style.cssText = [
      "position: absolute !important",
      "bottom: 3px !important",
      "right: 5px !important",
      "height: 20px !important",
      "width: 16px !important",
      "display: none",
      "align-items: center !important",
      "justify-content: center !important",
      "font-size: 13px !important",
      "font-weight: bold !important",
      "line-height: 1 !important",
      "cursor: pointer !important",
      "color: #ffffff !important",
      "background: #ef5350 !important",
      "border-radius: 3px !important",
      "transition: background 0.15s ease !important",
    ].join("; ");

    clearBtn.addEventListener("mouseover", () => {
      clearBtn.style.setProperty("background", "#e53935", "important");
    });
    clearBtn.addEventListener("mouseout", () => {
      clearBtn.style.setProperty("background", "#ef5350", "important");
    });

    // Evita que interactuar con el input/botón ordene o seleccione la columna.
    for (const ev of HEADER_EVENTS) {
      input.addEventListener(ev, (e) => e.stopPropagation());
      clearBtn.addEventListener(ev, (e) => e.stopPropagation());
    }

    const onChange = () => {
      const value = input.value.trim();
      const label =
        cell.querySelector("span.label")?.textContent?.trim() || dataKey;
      if (value) {
        this.set.filters.set(dataKey, {
          dataKey,
          label,
          operator: "contains",
          value,
        });
      } else {
        this.set.filters.delete(dataKey);
      }
      this.setActiveState(input, clearBtn, !!value);
      this.scheduleApply();
    };

    input.addEventListener("input", onChange);
    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      input.value = "";
      onChange();
      input.focus();
    });

    cell.appendChild(input);
    cell.appendChild(clearBtn);
    this.setActiveState(input, clearBtn, !!input.value.trim());
  }

  /** Resalta el input cuando hay filtro activo y muestra/oculta la "×". */
  private setActiveState(
    input: HTMLInputElement,
    clearBtn: HTMLElement | null,
    active: boolean,
  ): void {
    if (clearBtn) clearBtn.style.display = active ? "flex" : "none";
    if (active) {
      // Resaltado tenue para señalar que la columna está filtrada.
      input.style.setProperty(
        "background",
        "var(--accent-blue10, rgba(255, 196, 0, 0.18))",
        "important",
      );
      input.style.setProperty(
        "border-color",
        "var(--accent-blue, #e0a800)",
        "important",
      );
      input.style.setProperty("right", "22px", "important");
    } else {
      input.style.setProperty(
        "background",
        "var(--material-background, Field)",
        "important",
      );
      input.style.setProperty(
        "border-color",
        "var(--fill-quinary, #ccc)",
        "important",
      );
      input.style.setProperty("right", "4px", "important");
    }
  }

  private scheduleApply(): void {
    if (this.debounceTimer) this.win.clearTimeout(this.debounceTimer);
    this.debounceTimer = this.win.setTimeout(() => {
      this.debounceTimer = null;
      Promise.resolve(this.apply()).catch((e) => log("apply failed", e));
    }, DEBOUNCE_MS) as unknown as number;
  }

  private removeInputs(): void {
    const root = getItemTreeRoot(this.win);
    if (!root) return;
    const els = Array.from(
      root.querySelectorAll(`.${INPUT_CLASS}, .${CLEAR_CLASS}`),
    ) as HTMLElement[];
    for (const el of els) el.remove();
  }

  private restoreHeaderStyles(): void {
    const root = getItemTreeRoot(this.win);
    if (!root) return;
    const header = root.querySelector(".virtualized-table-header") as HTMLElement | null;
    if (header) {
      header.style.removeProperty("height");
      header.style.removeProperty("min-height");
    }
    const cells = getHeaderCells(root);
    for (const { cell } of cells) {
      cell.style.removeProperty("position");
      cell.style.removeProperty("padding-bottom");
      cell.style.removeProperty("box-sizing");
      cell.style.removeProperty("height");
      cell.style.removeProperty("overflow");
    }
  }
}
