const PREFIX = "[ColumnFilters]";

export function log(msg: string, detail?: unknown): void {
  try {
    const text = detail !== undefined ? `${msg}: ${stringify(detail)}` : msg;
    Zotero.debug(`${PREFIX} ${text}`);
    writeToDebugFile(`${new Date().toISOString()} ${text}`);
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

function writeToDebugFile(line: string): void {
  try {
    const { Components } = globalThis as any;
    if (!Components) return;
    const file = Components.classes["@mozilla.org/file/local;1"]
                           .createInstance(Components.interfaces.nsIFile);
    file.initWithPath("/home/miguel/Documents/software/Zotero-filter/debug.log");
    
    const foStream = Components.classes["@mozilla.org/network/file-output-stream;1"]
                             .createInstance(Components.interfaces.nsIFileOutputStream);
    // 0x02 = write, 0x08 = create, 0x10 = append
    foStream.init(file, 0x02 | 0x08 | 0x10, 0o666, 0);
    
    const converter = Components.classes["@mozilla.org/intl/converter-output-stream;1"]
                              .createInstance(Components.interfaces.nsIConverterOutputStream);
    converter.init(foStream, "UTF-8", 0, 0);
    converter.writeString(line + "\n");
    converter.close();
  } catch {
    // ignore
  }
}
