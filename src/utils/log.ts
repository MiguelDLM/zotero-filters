const PREFIX = "[ColumnFilters]";

// Solo Zotero.debug: visible con "Help → Debug Output Logging" y en la consola
// de errores. Nada de I/O a disco aquí — esto se ejecuta en cada pulsación de
// tecla (vía inject/apply) y el logger jamás debe costar ni fallar.
export function log(msg: string, detail?: unknown): void {
  try {
    const text = detail !== undefined ? `${msg}: ${stringify(detail)}` : msg;
    Zotero.debug(`${PREFIX} ${text}`);
  } catch {
    /* no-op: nunca propagar errores desde el logger */
  }
}

function stringify(d: unknown): string {
  if (d instanceof Error) return `${d.message}\n${d.stack ?? ""}`;
  try {
    return typeof d === "string" ? d : JSON.stringify(d);
  } catch {
    return String(d);
  }
}
