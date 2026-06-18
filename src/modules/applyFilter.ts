// Integración con el motor de búsqueda de Zotero.
//
// Estrategia (robusta frente a versiones): envolvemos `getSearchObject()` del
// CollectionTreeRow activo para añadir nuestras condiciones a la búsqueda que ya
// alimenta el item tree, y refrescamos la vista. Al limpiar, restauramos el
// método original. Toda la interacción con internals va guardada y registrada.
//
// Las condiciones se combinan con AND (joinMode "all"). El filtro tipo "lista de
// valores" (inSet, estilo Excel) se traduce a condiciones `isNot` sobre los
// valores NO marcados, lo que encaja de forma natural con el AND. Ver
// docs/ARCHITECTURE.md para el razonamiento y limitaciones.

import { ColumnFilter, FilterSet, isFilterEffective } from "./filterModel";
import { mapColumnToSearchField } from "./columns";
import { log } from "../utils/log";

const DATE_FIELDS = new Set(["date", "dateAdded", "dateModified", "accessDate"]);

interface SearchCondition {
  condition: string;
  operator: string;
  value: string;
}

/** Traduce un ColumnFilter a una o varias condiciones de Zotero.Search. */
export function filterToConditions(f: ColumnFilter): SearchCondition[] {
  const field = mapColumnToSearchField(f.dataKey);
  if (!field) {
    log(`Columna no buscable, se omite: ${f.dataKey}`);
    return [];
  }
  const isDate = DATE_FIELDS.has(field);

  switch (f.operator) {
    case "contains":
      // El campo `date` NO soporta `contains`. El operador `is` sí admite
      // coincidencia parcial: "2001" -> 2001-__-__ (LIKE), "2001-05" -> mes,
      // lo que permite filtrar por año/mes tal como espera el usuario.
      if (isDate) return [{ condition: field, operator: "is", value: f.value! }];
      return [{ condition: field, operator: "contains", value: f.value! }];
    case "notContains":
      return [{ condition: field, operator: "doesNotContain", value: f.value! }];
    case "is":
      return [{ condition: field, operator: "is", value: f.value! }];
    case "isNot":
      return [{ condition: field, operator: "isNot", value: f.value! }];
    case "beginsWith":
      return [{ condition: field, operator: "beginsWith", value: f.value! }];
    case "greater":
      return [
        { condition: field, operator: isDate ? "isAfter" : "isGreaterThan", value: f.value! },
      ];
    case "less":
      return [
        { condition: field, operator: isDate ? "isBefore" : "isLessThan", value: f.value! },
      ];
    case "between":
      return [
        { condition: field, operator: isDate ? "isAfter" : "isGreaterThan", value: f.value! },
        { condition: field, operator: isDate ? "isBefore" : "isLessThan", value: f.value2! },
      ];
    case "inSet": {
      // Mantener solo los valores marcados = excluir los no marcados (AND de isNot).
      const selected = new Set(f.selected ?? []);
      const domain = f.domain ?? [];
      const excluded = domain.filter((v) => !selected.has(v));
      return excluded.map((v) => ({ condition: field, operator: "isNot", value: v }));
    }
    default:
      return [];
  }
}

export function buildConditions(set: FilterSet): SearchCondition[] {
  const conds: SearchCondition[] = [];
  for (const f of set.filters.values()) {
    if (isFilterEffective(f)) conds.push(...filterToConditions(f));
  }
  return conds;
}

const PATCH_FLAG = "__columnFiltersPatched";

/** Aplica el conjunto de filtros a la vista de items activa. */
export async function applyToItemsView(set: FilterSet): Promise<boolean> {
  const pane = Zotero.getActiveZoteroPane();
  const itemTree = pane?.itemsView as any;
  const ctr = itemTree?.collectionTreeRow;
  if (!itemTree || !ctr) {
    log("No hay item tree / collectionTreeRow activos");
    return false;
  }

  const conditions = buildConditions(set);

  try {
    if (conditions.length === 0) {
      restoreSearchObject(ctr);
    } else {
      patchSearchObject(ctr, conditions, set.joinMode);
    }

    // Invalidar los resultados cacheados del row para forzar una nueva consulta.
    // `getSearchResults()` cachea en `_cachedResults`; `clearCache()` lo borra
    // (es lo que llama internamente `setSearch`).
    if (typeof ctr.clearCache === "function") ctr.clearCache();
    if (typeof (Zotero as any).CollectionTreeCache?.clear === "function") {
      (Zotero as any).CollectionTreeCache.clear();
    }

    if (typeof itemTree.refresh === "function") await itemTree.refresh();
    itemTree.tree?.invalidate?.();
    log(`Filtros aplicados: ${conditions.length} condicion(es)`);
    return true;
  } catch (e) {
    log("applyToItemsView falló", e);
    restoreSearchObject(ctr);
    return false;
  }
}

function patchSearchObject(
  ctr: any,
  conditions: SearchCondition[],
  joinMode: "all" | "any",
): void {
  if (!ctr[PATCH_FLAG]) {
    ctr[`${PATCH_FLAG}Original`] = ctr.getSearchObject;
    ctr[PATCH_FLAG] = true;
  }
  const original = ctr[`${PATCH_FLAG}Original`];
  ctr.getSearchObject = async function () {
    // `await` desenvuelve tanto promesas nativas como las de otro realm
    // (Zotero.Promise/bluebird), donde `instanceof Promise` falla. Sobre un
    // valor no-thenable, `await` lo devuelve tal cual.
    const search = await original.call(this);
    try {
      if (joinMode === "any") search.addCondition("joinMode", "any", null);
      for (const c of conditions) {
        search.addCondition(c.condition, c.operator, c.value, true);
      }
    } catch (e) {
      log("addCondition falló (posible campo/operador no soportado)", e);
    }
    return search;
  };
}

function restoreSearchObject(ctr: any): void {
  if (ctr[PATCH_FLAG]) {
    ctr.getSearchObject = ctr[`${PATCH_FLAG}Original`];
    delete ctr[`${PATCH_FLAG}Original`];
    delete ctr[PATCH_FLAG];
  }
}

/** Limpia cualquier parche dejado en la vista actual (usar en shutdown). */
export function clearAll(): void {
  try {
    const ctr = (Zotero.getActiveZoteroPane()?.itemsView as any)?.collectionTreeRow;
    if (ctr) restoreSearchObject(ctr);
  } catch (e) {
    log("clearAll falló", e);
  }
}
