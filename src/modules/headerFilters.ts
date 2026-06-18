// Inyecta una casilla de filtro dentro de cada cabecera de columna del item tree
// (estilo "autofiltro" de Excel) y filtra la colección activa en vivo mientras
// el usuario escribe.
//
// Por qué inyectar DENTRO de cada `.cell` y no una fila aparte: el ancho de cada
// columna lo controla `flex-basis` en la propia celda. Al meter el input en la
// celda, hereda el ancho y se mantiene alineado solo al redimensionar, reordenar
// y hacer scroll horizontal. La cabecera es React y se re-renderiza, así que un
// MutationObserver reinyecta los inputs (restaurando su valor) cuando desaparecen.

import { FilterSet } from "./filterModel";
import { getHeaderCells, getItemTreeRoot } from "./columns";
import { log } from "../utils/log";

const INPUT_CLASS = "column-filters-input";
const DEBOUNCE_MS = 300;
const HEADER_EVENTS = ["mousedown", "mouseup", "click", "dblclick"];

export class HeaderFilters {
  private observer: MutationObserver | null = null;
  private debounceTimer: number | null = null;
  private injecting = false;

  constructor(
    private win: Window,
    private set: FilterSet,
    private apply: () => Promise<void> | void,
  ) {}

  mount(): void {
    this.inject();
    this.observe();
  }

  unmount(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.debounceTimer) this.win.clearTimeout(this.debounceTimer);
    this.removeInputs();
  }

  /** Reinyecta tras un cambio externo de columnas/colección. */
  refresh(): void {
    this.inject();
  }

  private observe(): void {
    const root = getItemTreeRoot(this.win);
    const header = root?.querySelector(".virtualized-table-header");
    if (!header) {
      // La cabecera puede no existir aún; reintenta una vez.
      this.win.setTimeout(() => this.observe(), 500);
      return;
    }
    this.observer = new this.win.MutationObserver(() => {
      if (this.injecting) return;
      this.inject();
    });
    this.observer.observe(header, { childList: true, subtree: true });
  }

  private inject(): void {
    const root = getItemTreeRoot(this.win);
    if (!root) return;
    const cells = getHeaderCells(root);
    if (!cells.length) return;

    this.injecting = true;
    try {
      for (const { dataKey, cell } of cells) {
        if (cell.querySelector(`.${INPUT_CLASS}`)) {
          // Ya existe: solo sincroniza el valor con el estado.
          const existing = cell.querySelector<HTMLInputElement>(`.${INPUT_CLASS}`);
          const current = this.set.filters.get(dataKey)?.value ?? "";
          if (existing && existing.value !== current && this.win.document.activeElement !== existing) {
            existing.value = current;
          }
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

    // La celda pasa a apilar verticalmente: título arriba, filtro abajo.
    cell.style.flexDirection = "column";
    cell.style.alignItems = "stretch";
    cell.style.justifyContent = "flex-start";

    const input = doc.createElementNS(
      "http://www.w3.org/1999/xhtml",
      "input",
    ) as HTMLInputElement;
    input.className = INPUT_CLASS;
    input.type = "text";
    input.placeholder = "⏷";
    input.title = "Filtrar esta columna";
    input.value = this.set.filters.get(dataKey)?.value ?? "";
    input.setAttribute(
      "style",
      [
        "width: 100%",
        "box-sizing: border-box",
        "margin: 2px 0 1px",
        "padding: 1px 4px",
        "font-size: 11px",
        "font-weight: normal",
        "border: 1px solid var(--fill-quinary, #ccc)",
        "border-radius: 3px",
        "background: var(--material-background, Field)",
        "color: var(--fill-primary, FieldText)",
      ].join("; "),
    );

    // Evita que interactuar con el input ordene/seleccione la columna.
    for (const ev of HEADER_EVENTS) {
      input.addEventListener(ev, (e) => e.stopPropagation());
    }

    input.addEventListener("input", () => {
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
      this.scheduleApply();
    });

    cell.appendChild(input);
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
    for (const input of Array.from(
      root.querySelectorAll(`.${INPUT_CLASS}`),
    )) {
      input.remove();
    }
  }
}
