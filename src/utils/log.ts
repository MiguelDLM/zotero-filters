const PREFIX = "[ColumnFilters]";

export function log(msg: string, detail?: unknown): void {
  try {
    if (detail !== undefined) {
      Zotero.debug(`${PREFIX} ${msg}: ${stringify(detail)}`);
    } else {
      Zotero.debug(`${PREFIX} ${msg}`);
    }
  } catch {
    /* no-op */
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
