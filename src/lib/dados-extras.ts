"use client";

/** O que a interface nova guarda no banco além do que já existia: conteúdo das visualizações, modelos, filtros e rascunhos. */
import { gravarExtraAcao } from "@/acoes/interface-extras";
import type { Extras, LinhaExtra } from "@/servicos/interface-extras";
import { adiar, extrasOk, gravar, listas, refDaTarefa, semLigacao, tarefaDoBanco } from "./dados-reais";
import { SUBTASKS, TASKS } from "./example";
import { ME } from "./profile";
import { aoMudar, definir, read } from "./store";
import { aplicarVistas } from "./vistas";

/** Uma por lista. A chave na tela é "<nome>:<lista>". */
const DA_LISTA: Record<string, string> = { automacoes: "Automação", planilha: "Planilha da lista", mapa: "Mapa da lista", inserir: "Conteúdo inserido na lista", colecao: "Coleção da lista", quadro: "Quadro branco da lista" };
const GERAIS: Record<string, [LinhaExtra["escopo"], string]> = {
  modelosVisualizacao: ["equipe", "Modelo de visualização"], agentesEmma: ["equipe", "Agente da Emma"],
  opcoesPadrao: ["equipe", "Opções padrão"], modeloEmma: ["pessoa", "Modelo da Emma"], avisoEmma: ["pessoa", "Aviso da Emma"],
  filtrosSalvos: ["pessoa", "Filtro salvo"], rascunhos: ["pessoa", "Rascunho"], atribuidosResolvidos: ["pessoa", "Comentário resolvido"],
};
/** O mapa guarda o bairro por tarefa: no banco vai o identificador da tarefa, na tela o número dela. */
const trocarChaves = (v: unknown, chave: (id: string) => string | undefined) =>
  Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).map(([k, x]) => [chave(k) ?? k, x]));

/** Comentários que alguém atribuiu a quem está usando a tela. */
export const atribuidosAMim = () => [...TASKS, ...SUBTASKS].flatMap((t) => t.comments
  .filter((c) => c.cid && c.assignee === ME)
  .map((c) => ({ id: c.cid!, task: t.id, who: c.who, title: `${c.who} em “${t.title}”`, text: c.text, when: c.when })));

export function aplicarExtras(e: Extras): void {
  const nomeDaLista = new Map([...listas].map(([nome, r]) => [r.id!, nome]));
  aplicarVistas(e.linhas, nomeDaLista);
  for (const l of e.linhas) {
    if (l.escopo === "lista" && l.chave in DA_LISTA) {
      const nome = nomeDaLista.get(l.alvo);
      if (nome) definir(`${l.chave}:${nome}`, l.chave === "mapa" ? trocarChaves(l.valor, tarefaDoBanco) : l.valor);
    } else if (GERAIS[l.chave]?.[0] === l.escopo) definir(l.chave, l.valor);
  }
  // As automações são gravadas pela própria janela, que também cria o canal quando precisa.
  for (const [chave, nome] of Object.entries(DA_LISTA).filter(([k]) => k !== "automacoes")) aoMudar(`${chave}:`, (_a, _d, completa) => {
    if (!extrasOk()) return semLigacao(nome);
    adiar(completa, 900, () => void gravar(nome, async () => {
      const id = listas.get(completa.slice(chave.length + 1))?.id;
      if (!id) return { erro: "a lista não está gravada." };
      const valor = read<unknown>(completa, null);
      return gravarExtraAcao("lista", id, chave, chave === "mapa" ? trocarChaves(valor, (t) => refDaTarefa(t)?.id) : valor);
    }));
  });
  for (const [chave, [escopo, nome]] of Object.entries(GERAIS)) aoMudar(chave, () => {
    if (!extrasOk()) return semLigacao(nome);
    adiar(chave, 900, () => void gravar(nome, () => gravarExtraAcao(escopo, null, chave, read<unknown>(chave, null))));
  });
}
