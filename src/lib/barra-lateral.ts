"use client";

/**
 * Favoritos (de espaço e pasta) e itens ocultos da barra lateral: preferência de cada pessoa.
 * Fica no navegador e, com a migração 94, também no banco (acompanha a pessoa em outro aparelho).
 * Lista favorita continua na tabela de favoritos de sempre.
 */
import { gravarExtraAcao } from "@/acoes/interface-extras";
import { barraGravada, extrasOk, gravar, real } from "./dados-reais";
import { load, save } from "./storage";
import { touch } from "./store";

export type Barra = { favoritos: string[]; ocultos: string[] };
export const BARRA_VAZIA: Barra = { favoritos: [], ocultos: [] };

const textos = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const ler = (v: unknown): Barra => ({ favoritos: textos((v as Barra | null)?.favoritos), ocultos: textos((v as Barra | null)?.ocultos) });

let atual: Barra | null = null;
let origem: unknown;

export function barra(): Barra {
  if (!atual || origem !== barraGravada) { origem = barraGravada; atual = ler(barraGravada ?? load("barra", BARRA_VAZIA)); }
  return atual;
}

/** Liga ou desliga um item numa das duas listas. */
export function alternarNaBarra(qual: keyof Barra, chave: string): void {
  const antes = barra();
  const tem = antes[qual].includes(chave);
  const novo = { ...antes, [qual]: tem ? antes[qual].filter((x) => x !== chave) : [...antes[qual], chave] };
  atual = novo;
  save("barra", novo);
  touch();
  if (real() && extrasOk()) void gravar(qual === "favoritos" ? "Favorito" : "Item oculto", () => gravarExtraAcao("pessoa", null, "barra", novo));
}
