"use client";

/**
 * Visualizações: várias do mesmo tipo ("lista", "lista#2"…) e uma configuração para cada uma.
 * A configuração salva vale como padrão; o que não foi salvo vale só enquanto a visualização está aberta.
 * Com o banco, o que é salvo vale para a equipe toda (`interface_dados`, uma linha por visualização);
 * sem ele (demonstração, ou banco sem a tabela), fica neste navegador.
 */
import { useCallback, useEffect, useState } from "react";
import { gravarExtraAcao } from "@/acoes/interface-extras";
import type { LinhaExtra } from "@/servicos/interface-extras";
import { extrasOk, gravar, idDaLista, real } from "./dados-reais";
import { load, save } from "./storage";
import { definir, read, useStored } from "./store";

export const tipoDaVista = (id: string) => id.split("#")[0];
export function novaInstancia(tipo: string, existentes: string[]): string {
  if (!existentes.includes(tipo)) return tipo;
  let n = 2;
  while (existentes.includes(`${tipo}#${n}`)) n++;
  return `${tipo}#${n}`;
}
export const nomePadrao = (id: string, tipo: string) => (id.includes("#") ? `${tipo} ${id.split("#")[1]}` : tipo);

const SALVAS = "vistasSalvas", NOMES = "vistasNomes", PREFIXO = "vista:";
/** "#" não cabe na chave do banco. */
const noBanco = (vista: string) => vista.replace("#", "."), naTela = (vista: string) => vista.replace(".", "#");

/** Onde a visualização é gravada. A chave da tela é "<lista>|<visualização>" ou "local:<id>|<visualização>". */
function ondeGravar(k: string): { escopo: LinhaExtra["escopo"]; alvo: string | null; chave: string } | null {
  const i = k.lastIndexOf("|"), dono = k.slice(0, i), vista = noBanco(k.slice(i + 1));
  if (dono.startsWith("local:")) return { escopo: "equipe", alvo: null, chave: `${PREFIXO}${dono.slice(6)}:${vista}` };
  const id = idDaLista(dono);
  return id ? { escopo: "lista", alvo: id, chave: `${PREFIXO}${vista}` } : null;
}

function gravarVista(k: string): void {
  if (!real() || !extrasOk()) return;
  void gravar("Visualização", async () => {
    const onde = ondeGravar(k);
    if (!onde) return { erro: "a lista não está gravada." };
    return gravarExtraAcao(onde.escopo, onde.alvo, onde.chave, { config: read<Record<string, unknown>>(SALVAS, {})[k] ?? null, nome: read<Record<string, string>>(NOMES, {})[k] ?? null });
  });
}

/** Junta o que a equipe salvou no banco com o que já havia neste navegador (o banco vale mais). */
export function aplicarVistas(linhas: LinhaExtra[], nomeDaLista: Map<string, string>): void {
  const salvas = { ...load<Record<string, unknown>>(SALVAS, {}) }, nomes = { ...load<Record<string, string>>(NOMES, {}) };
  for (const l of linhas) {
    if (!l.chave.startsWith(PREFIXO)) continue;
    const resto = l.chave.slice(PREFIXO.length);
    let k: string;
    if (l.escopo === "lista") {
      const lista = nomeDaLista.get(l.alvo);
      if (!lista) continue;
      k = `${lista}|${naTela(resto)}`;
    } else if (l.escopo === "equipe") {
      const i = resto.lastIndexOf(":");
      k = `local:${resto.slice(0, i)}|${naTela(resto.slice(i + 1))}`;
    } else continue;
    const v = (l.valor ?? {}) as { config?: unknown; nome?: string | null };
    if (v.config) salvas[k] = v.config; else delete salvas[k];
    if (v.nome) nomes[k] = v.nome; else delete nomes[k];
  }
  definir(SALVAS, salvas);
  definir(NOMES, nomes);
}

/** O mesmo valor em todas as telas; cada mudança é gravada. */
function useGuardadas<T>(chave: string): [Record<string, T>, (chaveDoItem: string, valor: T | undefined) => void] {
  const [todas, setTodas] = useStored<Record<string, T>>(chave, () => load<Record<string, T>>(chave, {}));
  const mudar = useCallback((k: string, v: T | undefined) => {
    setTodas((atual) => {
      const proxima = { ...atual };
      if (v === undefined) delete proxima[k]; else proxima[k] = v;
      save(chave, proxima);
      return proxima;
    });
    gravarVista(k);
  }, [chave, setTodas]);
  return [todas, mudar];
}

export const useNomesDeVistas = () => useGuardadas<string>("vistasNomes");

export function useVista<T extends object>(id: string, padrao: T) {
  const [salvas, guardar] = useGuardadas<Partial<T>>("vistasSalvas");
  const [rascunho, setRascunho] = useState<{ id: string; v: Partial<T> } | null>(null);
  const [dispensado, setDispensado] = useState(false);
  // Sair da visualização descarta o que não foi salvo.
  useEffect(() => { setRascunho(null); setDispensado(false); }, [id]);
  const salvo: T = { ...padrao, ...salvas[id] };
  const config: T = rascunho?.id === id ? { ...salvo, ...rascunho.v } : salvo;
  const mudar = (parte: Partial<T>) => {
    setDispensado(false);
    setRascunho((r) => ({ id, v: { ...(r?.id === id ? r.v : {}), ...parte } }));
  };
  const alterada = rascunho?.id === id && JSON.stringify(config) !== JSON.stringify(salvo);
  return {
    config, mudar, salvas,
    perguntar: alterada && !dispensado,
    salvar: () => { guardar(id, config); setRascunho(null); },
    reverter: () => setRascunho(null),
    dispensar: () => setDispensado(true),
    guardar,
  };
}
