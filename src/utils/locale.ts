// Cadenas FTL del plugin con fallback en inglés.
//
// Zotero 7+ registra automáticamente addon/locale/<lang>/*.ftl en L10nRegistry;
// el scaffold publica el archivo con el prefijo del addon, de ahí el nombre
// "column-filters-column-filters.ftl". Si Localization no está disponible o la
// clave falta, se devuelve el fallback y no se vuelve a intentar (el logger de
// UI se ejecuta en rutas calientes y no debe fallar ni costar).

import { log } from "./log";

const FTL_FILE = "column-filters-column-filters.ftl";

type SyncL10n = { formatValueSync(id: string): string | null };

// undefined = aún no intentado; null = intentado y no disponible.
let l10n: SyncL10n | null | undefined;

export function getString(win: Window, key: string, fallback: string): string {
  try {
    if (l10n === undefined) {
      const L = (win as any).Localization ?? (globalThis as any).Localization;
      l10n = L ? (new L([FTL_FILE], true) as SyncL10n) : null;
      if (!l10n) log("Localization no disponible; se usan cadenas en inglés");
    }
    const value = l10n?.formatValueSync(key);
    if (value) return value;
  } catch (e) {
    l10n = null;
    log(`getString(${key}) falló, usando fallback`, e);
  }
  return fallback;
}
