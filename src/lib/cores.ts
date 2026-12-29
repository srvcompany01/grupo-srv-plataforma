import { CORES_PADRAO, fundoLegivel, type Cores } from "@/dominio/cores";

let atuais: Cores = { ...CORES_PADRAO };
export const coresAtuais = (): Cores => atuais;

/** Pinta a interface. A cor igual à original sai do estilo, para o tema escuro continuar com o tom dele. */
export function aplicarCores(v: Cores): void {
  atuais = v;
  const root = document.documentElement.style;
  const nomes: [string, keyof Cores][] = [["--action", "action"], ["--rail-1", "r1"], ["--rail-2", "r2"], ["--rail-3", "r3"]];
  for (const [nome, chave] of nomes) if (v[chave] === CORES_PADRAO[chave]) root.removeProperty(nome); else root.setProperty(nome, v[chave]);
  if (v.action === CORES_PADRAO.action) root.removeProperty("--action-hover"); else root.setProperty("--action-hover", `color-mix(in srgb, ${v.action}, black 14%)`);
  // Fundo e superfície só valem no tema claro: no estilo direto da página eles apagariam o tema escuro.
  const id = "cores-claro";
  const estilo = document.getElementById(id) ?? document.head.appendChild(Object.assign(document.createElement("style"), { id }));
  const claras = ([["--bg", "bg"], ["--surface", "surface"]] as const).filter(([, chave]) => v[chave] !== CORES_PADRAO[chave] && fundoLegivel(v[chave]));
  estilo.textContent = claras.length ? `:root:not([data-theme="dark"]){${claras.map(([nome, chave]) => `${nome}:${v[chave]}`).join(";")}}` : "";
}
