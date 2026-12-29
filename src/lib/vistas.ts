"use client";

/**
 * Visualizações: várias do mesmo tipo ("lista", "lista#2"…) e uma configuração para cada uma.
 * A configuração salva vale como padrão; o que não foi salvo vale só enquanto a visualização está aberta.
 * Por enquanto o que é salvo fica neste navegador.
 */
import { useCallback, useEffect, useState } from "react";
import { load, save } from "./storage";
import { useStored } from "./store";

export const tipoDaVista = (id: string) => id.split("#")[0];
export function novaInstancia(tipo: string, existentes: string[]): string {
  if (!existentes.includes(tipo)) return tipo;
  let n = 2;
  while (existentes.includes(`${tipo}#${n}`)) n++;
  return `${tipo}#${n}`;
}
export const nomePadrao = (id: string, tipo: string) => (id.includes("#") ? `${tipo} ${id.split("#")[1]}` : tipo);

/** Guardado neste navegador e igual em todas as telas. */
function useGuardadas<T>(chave: string): [Record<string, T>, (chaveDoItem: string, valor: T | undefined) => void] {
  const [todas, setTodas] = useStored<Record<string, T>>(chave, () => load<Record<string, T>>(chave, {}));
  const mudar = useCallback((k: string, v: T | undefined) => setTodas((atual) => {
    const proxima = { ...atual };
    if (v === undefined) delete proxima[k]; else proxima[k] = v;
    save(chave, proxima);
    return proxima;
  }), [chave, setTodas]);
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
