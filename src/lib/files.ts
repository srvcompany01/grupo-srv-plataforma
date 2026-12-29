/** Arquivo escolhido pela pessoa. O endereço vale só enquanto a página estiver aberta. */
export interface FileRef { name: string; size: string; url?: string; type?: string }

export function download(name: string, content: string | Blob, type = "text/plain;charset=utf-8"): void {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([type.startsWith("text/csv") ? "\ufeff" + content : content], { type }) : content);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const downloadFile = (f: FileRef) => {
  if (!f.url) { download(`${f.name}.txt`, `Arquivo de exemplo: ${f.name} (${f.size}).`); return; }
  const a = Object.assign(document.createElement("a"), { href: f.url, download: f.name });
  document.body.appendChild(a); a.click(); a.remove();
};
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
