"use client";

/** Relatório do cliente: o do link público e o da aba "Relatório" da equipe. Só roda no navegador. */
import { useEffect } from "react";
import { carregarRelatorioDoCliente } from "@/acoes/interface-relatorio";
import type { RelatorioNaTela } from "@/dominio/relatorio-interface";
import { avisar, real } from "./dados-reais";
import { touch, useVersion } from "./store";

type Guardado = { tela: RelatorioNaTela; token: string; whatsapp: string; texto: string };
const guardados = new Map<string, Guardado | null>();
const pedidos = new Set<string>();
let publico: RelatorioNaTela | null = null;

export const abrirRelatorio = (r: RelatorioNaTela) => { publico = r; };
export const relatorioAberto = () => publico;

/** "exemplo" = versão de demonstração; undefined = carregando; null = o cliente ainda não tem relatório. */
export function useRelatorio(client: string): Guardado | null | undefined | "exemplo" {
  useVersion();
  const busca = real() && !publico;
  useEffect(() => {
    if (!busca || pedidos.has(client)) return;
    pedidos.add(client);
    carregarRelatorioDoCliente(client).then((r) => { guardados.set(client, r); touch(); }, (e) => {
      console.error(e);
      pedidos.delete(client);
      avisar("O relatório não carregou. Confira a internet e abra a aba de novo.", `relatorio:${client}`);
    });
  }, [busca, client]);
  if (publico) return { tela: publico, token: "", whatsapp: "", texto: "" };
  return busca ? guardados.get(client) : "exemplo";
}
