export type ExportCell = string | number | boolean | null | undefined;

export interface ExportTable {
  headers: string[];
  rows: ExportCell[][];
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(value: ExportCell): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV with ";" separator and BOM so Excel in Portuguese opens accents correctly. */
export function exportCsv(table: ExportTable, fileName: string) {
  const lines = [table.headers, ...table.rows].map((r) => r.map(csvEscape).join(";"));
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  download(blob, fileName.endsWith(".csv") ? fileName : `${fileName}.csv`);
}

export async function exportXlsx(table: ExportTable, fileName: string) {
  const { default: writeExcelFile } = await import("write-excel-file/universal");
  const data = [
    table.headers.map((h) => ({ value: h, fontWeight: "bold" as const })),
    ...table.rows.map((r) => r.map((c) => (c === null || c === undefined ? null : c))),
  ];
  const blob = await writeExcelFile(data).toBlob();
  download(blob, fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`);
}
