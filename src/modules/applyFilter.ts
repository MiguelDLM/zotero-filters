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

/** Conjunto de todos los CTR parcheados, para poder restaurarlos todos al limpiar. */
const patchedCTRs = new Set<any>();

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
      // Al limpiar, restaurar TODOS los CTR que hayan sido parcheados,
      // no solo el activo. Esto evita que un CTR anterior (p.ej. el de la
      // biblioteca) quede con el parche huérfano cuando el usuario borró
      // los filtros desde otra colección.
      restoreAllPatched();
    } else {
      patchSearchObject(ctr, conditions, set.joinMode);
    }

    await refreshView(itemTree, ctr);
    log(`Filtros aplicados: ${conditions.length} condicion(es)`);
    return true;
  } catch (e) {
    log("applyToItemsView falló", e);
    restoreSearchObject(ctr);
    return false;
  }
}

/**
 * Invalida las cachés del row y fuerza al item tree a reconsultar.
 * `getSearchResults()` cachea en `_cachedResults`; `clearCache()` lo borra
 * (es lo que llama internamente `setSearch`).
 */
async function refreshView(itemTree: any, ctr: any): Promise<void> {
  if (typeof ctr.clearCache === "function") ctr.clearCache();
  if (typeof (Zotero as any).CollectionTreeCache?.clear === "function") {
    (Zotero as any).CollectionTreeCache.clear();
  }
  if (typeof itemTree.refresh === "function") await itemTree.refresh();
  itemTree.tree?.invalidate?.();
}

/** Refresca la vista activa (tras restaurar parches fuera de applyToItemsView). */
async function refreshActiveView(): Promise<void> {
  try {
    const pane = Zotero.getActiveZoteroPane();
    const itemTree = pane?.itemsView as any;
    const ctr = itemTree?.collectionTreeRow;
    if (itemTree && ctr) await refreshView(itemTree, ctr);
  } catch (e) {
    log("refreshActiveView falló", e);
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
    patchedCTRs.add(ctr);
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
    patchedCTRs.delete(ctr);
  }
}

/** Restaura todos los CTR que hayamos parcheado alguna vez. */
function restoreAllPatched(): void {
  for (const ctr of Array.from(patchedCTRs)) {
    restoreSearchObject(ctr);
  }
}

/**
 * Limpia cualquier parche dejado en cualquier vista (usar al desactivar el
 * plugin). Si había filtros activos, refresca la vista para que el usuario
 * no se quede mirando una lista filtrada sin forma de quitar el filtro.
 */
export function clearAll(): void {
  try {
    const hadPatches = patchedCTRs.size > 0;
    restoreAllPatched();
    if (hadPatches) void refreshActiveView();
  } catch (e) {
    log("clearAll falló", e);
  }
}
