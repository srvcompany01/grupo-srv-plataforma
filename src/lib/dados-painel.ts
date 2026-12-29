"use client";

/**
 * O que a equipe monta num espaço ou pasta (cartões, visualizações, planilha…). Vai para `interface_dados`;
 * enquanto o banco não tem a tabela (migração 94), fica guardado neste navegador.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { gravarExtraAcao } from "@/acoes/interface-extras";
import { lerLocalAcao } from "@/acoes/painel";
import { adiar, gravar, idDoLocal, real, soltar } from "./dados-reais";
import { load, save } from "./storage";

const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36);

/** Identificador do local nas chaves guardadas. `gravavel: false` = acabou de ser criado e o banco ainda não devolveu o identificador. */
export function identificarLocal(espaco: string, pasta?: string): { id: string; gravavel: boolean } {
  if (!real()) return { id: slug(pasta ? `${espaco}.${pasta}` : espaco), gravavel: false };
  const doEspaco = idDoLocal(espaco);
  if (pasta === undefined) return doEspaco ? { id: doEspaco, gravavel: true } : { id: slug(espaco), gravavel: espaco === "Sem espaço" };
  const daPasta = idDoLocal(espaco, pasta);
  if (daPasta) return { id: daPasta, gravavel: true };
  if (pasta === "Sem pasta") return { id: `sp-${doEspaco ?? "sem-espaco"}`.slice(0, 39), gravavel: true };
  return { id: slug(`${espaco}.${pasta}`), gravavel: false };
}

export type Situacao = "carregando" | "banco" | "navegador" | "erro";

/** As chaves precisam ser as mesmas durante a vida da tela (ela é recriada a cada local). */
export function useGuardado(chaves: string[], gravavel: boolean) {
  const [situacao, setSituacao] = useState<Situacao>("carregando");
  const [valores, setValores] = useState<Record<string, unknown>>({});
  const [tentativa, setTentativa] = useState(0);
  const modo = useRef<Situacao>("carregando");
  const lista = chaves.join("|");

  useEffect(() => {
    let vivo = true;
    const daqui = () => Object.fromEntries(lista.split("|").map((c) => [c, load<unknown>(c, null)]).filter(([, v]) => v !== null));
    const fim = (s: Situacao, v: Record<string, unknown>) => { if (!vivo) return; modo.current = s; setValores(v); setSituacao(s); };
    if (!gravavel) { fim("navegador", daqui()); return; }
    setSituacao("carregando");
    // O que ainda esperava para ser gravado vai antes da leitura.
    lista.split("|").forEach((c) => soltar(`local:${c}`));
    lerLocalAcao(lista.split("|")).then((g) => fim(g.disponivel ? "banco" : "navegador", g.disponivel ? { ...daqui(), ...g.valores } : daqui()), (e) => { console.error(e); fim("erro", {}); });
    return () => { vivo = false; };
  }, [lista, gravavel, tentativa]);

  const guardar = useCallback((chave: string, valor: unknown) => {
    // Sem saber o que está no banco, gravar por cima apagaria o trabalho da equipe.
    if (modo.current === "carregando" || modo.current === "erro") return;
    setValores((v) => ({ ...v, [chave]: valor }));
    save(chave, valor);
    if (modo.current === "banco") adiar(`local:${chave}`, 700, () => void gravar("Painel", () => gravarExtraAcao("equipe", null, chave, valor)));
  }, []);

  return { situacao, valores, guardar, tentarDeNovo: () => setTentativa((n) => n + 1) };
}
