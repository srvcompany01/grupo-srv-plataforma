"use client";

import { salvarEstrategiaInterface } from "@/acoes/interface-estrategia";
import type { Metodo } from "@/dominio/estrategia";
import type { StrategyData } from "@/screens/estrategia";
import type { EstrategiaCarga, MudancaEstrategia } from "@/servicos/interface-estrategia";
import { adiar, avisar, clientes, gravar } from "./dados-reais";
import { clientOf } from "./example";
import { journeyTemplate } from "./journey";
import { aoMudar, definir } from "./store";

/** Campo da tela → onde ele mora no catálogo da estratégia (o mesmo que a IA lê e escreve). */
const TEXTOS: Record<string, [Metodo, string]> = {
  publico: ["posicionamento", "pos.publico"], necessidade: ["posicionamento", "pos.necessidade"], categoria: ["posicionamento", "pos.categoria"],
  beneficio: ["posicionamento", "pos.beneficio"], alternativa: ["posicionamento", "pos.concorrente"], promessa: ["posicionamento", "proposta"],
  porque: ["posicionamento", "circulo.porque"], como: ["posicionamento", "circulo.como"], oque: ["posicionamento", "circulo.oque"],
  meta: ["receita", "num.meta"], ticket: ["receita", "num.ticket"],
};
/** Texto livre na tela, uma linha por item no catálogo. */
const LINHAS: Record<string, [Metodo, string]> = {
  "empatia:pensa": ["publico", "empatia.pensa"], "empatia:ve": ["publico", "empatia.ve"], "empatia:ouve": ["publico", "empatia.ouve"], "empatia:fala": ["publico", "empatia.fala"],
  valores: ["posicionamento", "valores"], usar: ["posicionamento", "palavras.usar"], evitar: ["posicionamento", "palavras.evitar"],
  forcas: ["swot", "swot.forcas"], fraquezas: ["swot", "swot.fraquezas"], oportunidades: ["swot", "swot.oportunidades"], ameacas: ["swot", "swot.ameacas"],
};
const ITENS = { pains: ["publico", "dores", "triste"], desires: ["publico", "desejos", "feliz"], objections: ["publico", "objecoes", "duvida"] } as const;
type Itens = keyof typeof ITENS;

const linhas = (t = "") => t.split("\n").map((x) => x.trim()).filter(Boolean);
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Estratégia em branco: só o modelo da jornada, sem texto inventado. */
export const estrategiaEmBranco = (cor?: string): StrategyData => ({
  head: {}, personas: [{ id: "p1", name: "Cliente ideal", icon: "pessoas", color: "violet", fields: {} }],
  pains: [], desires: [], objections: [], text: {}, traits: [50, 50, 50, 50], colors: [cor ?? "#d9246d", "#1c1d22", "#f8f8f9"], map: journeyTemplate(),
});

function paraTela(c: EstrategiaCarga, cor?: string): StrategyData {
  const d: StrategyData = { ...estrategiaEmBranco(cor), ...(c.tela as Partial<StrategyData> | null) };
  d.text = { ...d.text };
  for (const [k, [, chave]] of Object.entries(TEXTOS)) if (c.textos[chave]) d.text[k] = c.textos[chave]; else delete d.text[k];
  for (const [k, [, chave]] of Object.entries(LINHAS)) if (c.listas[chave]) d.text[k] = c.listas[chave].join("\n"); else delete d.text[k];
  for (const k of Object.keys(ITENS) as Itens[]) {
    const [, chave, icon] = ITENS[k], antes = d[k];
    d[k] = (c.listas[chave] ?? []).map((text, i) => antes.find((x) => x.text.trim() === text) ?? { id: `${chave}-${i}`, text, icon, stage: "" });
  }
  return d;
}

/** Só o que mudou desde a última gravação vai para o catálogo, para não apagar o que a IA escreveu em outro campo. */
function mudancas(a: StrategyData, d: StrategyData): MudancaEstrategia {
  const metodos: MudancaEstrategia["metodos"] = {};
  const parte = (m: Metodo) => (metodos[m] ??= { textos: {}, listas: {} });
  for (const [k, [m, chave]] of Object.entries(TEXTOS)) if ((a.text[k] ?? "") !== (d.text[k] ?? "")) parte(m).textos[chave] = d.text[k] ?? "";
  for (const [k, [m, chave]] of Object.entries(LINHAS)) if (!igual(linhas(a.text[k]), linhas(d.text[k]))) parte(m).listas[chave] = linhas(d.text[k]);
  for (const k of Object.keys(ITENS) as Itens[]) {
    const [m, chave] = ITENS[k], textos = (x: StrategyData) => x[k].map((i) => i.text.trim()).filter(Boolean);
    if (!igual(textos(a), textos(d))) parte(m).listas[chave] = textos(d);
  }
  return { metodos, tela: d as unknown as Record<string, unknown> };
}

const gravadas = new Map<string, StrategyData>();
export function aplicarEstrategia(todas: Record<string, EstrategiaCarga> | null): void {
  if (!todas) window.setTimeout(() => avisar("A estratégia: não foi possível carregar. Recarregue a página."), 1500);
  for (const id of clientes.keys()) {
    const cor = clientOf(id)?.color, d = todas?.[id] ? paraTela(todas[id], cor) : estrategiaEmBranco(cor);
    gravadas.set(id, d); definir(`estrategia:${id}`, d);
  }
  aoMudar<StrategyData>("estrategia:", (_, depois, chave) => {
    const id = chave.slice("estrategia:".length);
    if (!todas) return avisar("A estratégia não carregou, então nada é gravado. Recarregue a página.", "estrategia-sem");
    adiar(chave, 1200, () => {
      let d = depois;
      if (d.map.background.startsWith("blob:") || d.map.background.length > 100_000) { avisar("A imagem de fundo do mapa é grande demais e não fica gravada. O resto fica.", "estrategia-fundo", 60_000); d = { ...d, map: { ...d.map, background: "" } }; }
      void gravar("Estratégia", async () => {
        const r = await salvarEstrategiaInterface(id, mudancas(gravadas.get(id) ?? estrategiaEmBranco(), d));
        if (!r?.erro) gravadas.set(id, d);
        return r;
      });
    });
  });
}
