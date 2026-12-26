/** Texto do editor (HTML) para Markdown, o formato em que o blog guarda os artigos. Só roda no navegador. */
const limpo = (s: string) => s.replace(/\u00a0/g, " ").replace(/[\t\n\r ]+/g, " ");
const protegido = (s: string) => s.replace(/([\\`*_[\]<>|~])/g, "\\$1");
const marcar = (s: string, m: string) => { const t = s.trim(); return t ? s.replace(t, () => m + t + m) : s; };

function linha(no: Node): string {
  return [...no.childNodes].map((f): string => {
    if (f.nodeType === Node.TEXT_NODE) return protegido(limpo(f.textContent ?? ""));
    if (!(f instanceof HTMLElement)) return "";
    const d = linha(f);
    switch (f.tagName) {
      case "B": case "STRONG": return marcar(d, "**");
      case "I": case "EM": return marcar(d, "*");
      case "S": case "DEL": return marcar(d, "~~");
      case "CODE": return `\`${f.textContent ?? ""}\``;
      case "BR": return "  \n";
      case "A": { const href = f.getAttribute("href") ?? "", titulo = f.getAttribute("title"); return href ? `[${d}](${href.replace(/[()\s]/g, encodeURIComponent)}${titulo ? ` "${titulo.replace(/"/g, "'")}"` : ""})` : d; }
      case "IMG": { const src = f.getAttribute("src") ?? ""; return /^(https?:|\/)/.test(src) ? `![${protegido(f.getAttribute("alt") ?? "")}](${src})` : ""; }
      default: return d;
    }
  }).join("");
}

const BLOCO = /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE|PRE|HR|TABLE|SECTION|ARTICLE)$/;
const recuar = (s: string, primeiro: string) => s.split("\n").map((l, i) => (i ? (l ? " ".repeat(primeiro.length) + l : "") : primeiro + l)).join("\n");
/** Um parágrafo que começa como marcação ("1. ", "- ", "# ") continua sendo parágrafo. */
const inicio = (s: string) => s.trim().replace(/^(\d+)([.)])(\s)/, "$1\\$2$3").replace(/^([-+#=])/, "\\$1");

function itens(lista: HTMLElement): string {
  const filhos = [...lista.children].filter((x) => x.tagName === "LI");
  const comeco = Number(lista.getAttribute("start") ?? 1) || 1;
  const solta = filhos.some((x) => x.querySelector(":scope > p"));
  return filhos.map((li, i) => recuar(blocos(li, !solta), lista.tagName === "OL" ? `${comeco + i}. ` : "- ")).join(solta ? "\n\n" : "\n");
}

function tabela(t: HTMLElement): string {
  const linhas = [...t.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => linha(c).trim()));
  if (!linhas.length) return "";
  const desenhar = (l: string[]) => `| ${l.join(" | ")} |`;
  return [desenhar(linhas[0]), desenhar(linhas[0].map(() => "---")), ...linhas.slice(1).map(desenhar)].join("\n");
}

function blocos(raiz: Node, junto = false): string {
  const partes: string[] = [];
  let solto = document.createElement("div");
  const fechar = () => { const t = inicio(linha(solto)); if (t) partes.push(t); solto = document.createElement("div"); };
  for (const f of [...raiz.childNodes]) {
    if (!(f instanceof HTMLElement) || !BLOCO.test(f.tagName)) { solto.appendChild(f.cloneNode(true)); continue; }
    fechar();
    const nivel = /^H([1-6])$/.exec(f.tagName);
    let t = "";
    if (nivel) { const s = linha(f).trim(); t = s ? `${"#".repeat(Math.max(2, Number(nivel[1])))} ${s}` : ""; }
    else if (f.tagName === "UL" || f.tagName === "OL") t = itens(f);
    else if (f.tagName === "BLOCKQUOTE") t = blocos(f).split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n");
    else if (f.tagName === "PRE") t = `\`\`\`\n${(f.textContent ?? "").replace(/\n$/, "")}\n\`\`\``;
    else if (f.tagName === "HR") t = "---";
    else if (f.tagName === "TABLE") t = tabela(f);
    else t = [...f.children].some((x) => BLOCO.test(x.tagName)) ? blocos(f) : inicio(linha(f));
    if (t.trim()) partes.push(t);
  }
  fechar();
  return partes.join(junto ? "\n" : "\n\n");
}

export function htmlParaMarkdown(html: string): string {
  return `${blocos(new DOMParser().parseFromString(html, "text/html").body).trim()}\n`;
}
const comparavel = (html: string) => new DOMParser().parseFromString(html, "text/html").body.innerHTML.replace(/\s+/g, " ").replace(/> </g, "><").trim();
/** Diz se o texto guardado passa pelo editor sem perder nada. */
export const guardaTudo = (html: string, desenhar: (md: string) => string) => comparavel(desenhar(htmlParaMarkdown(html))) === comparavel(html);
