// Modelo de datos de los filtros por columna.
// Mantener este módulo libre de dependencias de Zotero para poder testearlo.

export type FilterOperator =
  | "contains"
  | "notContains"
  | "is"
  | "isNot"
  | "beginsWith"
  | "greater"
  | "less"
  | "between"
  | "inSet"; // lista de valores marcados (estilo autofiltro de Excel)

export interface ColumnFilter {
  /** dataKey de la columna en el item tree (p.ej. "title", "date", "publisher"). */
  dataKey: string;
  /** Etiqueta legible de la columna (para UI / badge). */
  label: string;
  operator: FilterOperator;
  /** Valor para operadores escalares. */
  value?: string;
  /** Segundo valor para "between". */
  value2?: string;
  /** Valores marcados para el operador "inSet". */
  selected?: string[];
  /** Dominio completo de valores únicos (capturado al abrir el panel) para "inSet". */
  domain?: string[];
}

export interface FilterSet {
  /** "all" = AND entre columnas; "any" = OR entre columnas. */
  joinMode: "all" | "any";
  /** Filtros activos, indexados por dataKey de columna. */
  filters: Map<string, ColumnFilter>;
}

export function createEmptyFilterSet(joinMode: "all" | "any" = "all"): FilterSet {
  return { joinMode, filters: new Map() };
}

export function isFilterEffective(f: ColumnFilter): boolean {
  if (f.operator === "inSet") return !!f.selected && f.selected.length > 0;
  if (f.operator === "between") return !!f.value && !!f.value2;
  return f.value !== undefined && f.value !== "";
}

export function countActive(set: FilterSet): number {
  let n = 0;
  for (const f of set.filters.values()) if (isFilterEffective(f)) n++;
  return n;
}
