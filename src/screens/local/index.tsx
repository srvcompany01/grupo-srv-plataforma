"use client";

/** Espaço e pasta: a visão geral em cartões e as mesmas visualizações de uma lista, com tudo que está dentro. */
import { Check, Plus, Search } from "lucide-react";
import { TabelaDeTarefas } from "../subtarefas";
import { useEffect, useState } from "react";
import { Crud } from "@/components/blocks";
import { useApp } from "@/components/shell/app-context";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/field";
import { IconTile } from "@/components/ui/icon-tile";
import { Popover } from "@/components/ui/menu";
import { ErrorState, LoadingRows } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { cartoesPadrao, filtroVazio, lerCartoes, MODELOS, type Cartao } from "@/dominio/painel";
import { identificarLocal, useGuardado } from "@/lib/dados-painel";
import { real } from "@/lib/dados-reais";
import { PEOPLE } from "@/lib/example";
import { aoMudar, definir } from "@/lib/store";
import { taskColumns } from "../lista";
import { Crumbs } from "../visoes";
import { ExtraView, searchViews, VIEW_DEFS, viewDef } from "../visualizacoes";
import { CorpoDoCartao, Documentos } from "./cartoes";
import { nomeDoLocal, useLocal, type Local } from "./comum";
import { Painel } from "./painel";
import { VistaDeTarefas, VISTAS_DE_TAREFAS } from "./vistas";

/** Whiteboard e Formulário são de uma lista só: ficam de fora. */
const DISPONIVEIS = [...VISTAS_DE_TAREFAS, "painel", "documentos", "planilha", "inserir", "colecao", "arquivos"];
/** Guardam conteúdo próprio do espaço ou da pasta. */
const COM_CONTEUDO = ["planilha", "inserir", "colecao"];
const SECAO = { tarefas: "Visualizações para tarefas", arquivos: "Arquivos", personalizados: "Personalizados" };

function MenuDeVisoes({ adicionadas, adicionar }: { adicionadas: string[]; adicionar: (id: string) => void }) {
  const [q, setQ] = useState("");
  const achadas = searchViews(q).filter((d) => DISPONIVEIS.includes(d.id));
  return (
    <Popover label="Adicionar visualização" align="end" className="max-h-[70vh] w-72 overflow-y-auto" trigger={(p) => <Button {...p} size="sm" variant="ghost" icon={Plus} aria-label="Adicionar visualização"><span className="max-sm:sr-only">Visualização</span></Button>}>
      {(fechar) => (
        <div className="flex flex-col gap-1">
          <SearchInput autoFocus aria-label="Pesquisar visualização" placeholder="Pesquisar visualização" value={q} onChange={(e) => setQ(e.target.value)} />
          {(Object.keys(SECAO) as (keyof typeof SECAO)[]).map((s) => {
            const itens = (q ? achadas : VIEW_DEFS.filter((d) => DISPONIVEIS.includes(d.id))).filter((d) => d.section === s);
            if (!itens.length) return null;
            return (
              <div key={s}>
                <p className="px-2 pb-1 pt-2 text-xs font-medium text-faint">{SECAO[s]}</p>
                {itens.map((d) => (
                  <button key={d.id} type="button" data-view={d.id} title={d.hint} onClick={() => { fechar(); setQ(""); adicionar(d.id); }} className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover">
                    <IconTile icon={d.icon} color={d.color} size={22} /><span className="min-w-0 flex-1 truncate">{d.name}</span>
                    {adicionadas.includes(d.id) ? <Check size={14} aria-label="já adicionada" className="text-muted" /> : null}
                  </button>
                ))}
              </div>
            );
          })}
          {q && !achadas.length ? <p className="px-2 py-3 text-center text-muted"><Search size={14} aria-hidden className="mr-1 inline" />Nenhuma visualização.</p> : null}
        </div>
      )}
    </Popover>
  );
}

/** Gráficos com que a visualização Painéis começa. */
const PAINEL_INICIAL = (): Cartao[] => ["status-pizza", "responsavel-abertas", "cliente-barras", "linha"].map((id) => {
  const m = MODELOS.find((x) => x.id === id)!;
  return { ...structuredClone(m.cartao), filtro: m.cartao.filtro ?? filtroVazio(), id: `v-${id}`, w: 6 };
});

function TelaDoLocal({ local, pastaDoEspaco }: { local: Local; pastaDoEspaco: boolean }) {
  const dados = useLocal(local);
  const { app } = dados;
  const nome = nomeDoLocal(local);
  const { id, gravavel } = identificarLocal(local.espaco, local.pasta);
  const chaves = { painel: `painel:${id}`, visoes: `visoes-local:${id}`, graficos: `painel-vista:${id}` };
  const { situacao, valores, guardar, tentarDeNovo } = useGuardado([...Object.values(chaves), ...COM_CONTEUDO.map((c) => `${c}-local:${id}`)], gravavel);
  const [aba, setAba] = useState("geral");
  const [conteudoPronto, setConteudoPronto] = useState(false);

  // Planilha, páginas inseridas e coleção usam as mesmas telas da lista; aqui o conteúdo é do espaço ou da pasta.
  useEffect(() => {
    if (situacao === "carregando" || situacao === "erro") return;
    for (const c of COM_CONTEUDO) {
      const naTela = `${c}:${nome}`, noBanco = `${c}-local:${id}`;
      if (valores[noBanco] !== undefined) definir(naTela, valores[noBanco]);
      aoMudar(naTela, (_antes, depois) => guardar(noBanco, depois));
    }
    setConteudoPronto(true);
  }, [situacao]); // eslint-disable-line react-hooks/exhaustive-deps

  const extras = ((valores[chaves.visoes] as { views?: unknown } | undefined)?.views);
  const adicionadas = Array.isArray(extras) ? extras.filter((v): v is string => typeof v === "string" && DISPONIVEIS.includes(v) && v !== "lista") : [];
  const adicionar = (v: string) => {
    if (v !== "lista" && !adicionadas.includes(v)) guardar(chaves.visoes, { views: [...adicionadas, v] });
    setAba(v);
  };
  const remover = (v: string) => { guardar(chaves.visoes, { views: adicionadas.filter((x) => x !== v) }); setAba("geral"); };

  const itens = [
    { id: "geral", name: "Visão geral" }, { id: "lista", name: "Lista" }, { id: "tarefas", name: "Tarefas", count: dados.principais.length },
    ...(pastaDoEspaco ? [{ id: "pastas", name: "Pastas e listas", count: local.listas.length }, { id: "membros", name: "Membros" }] : []),
    ...adicionadas.map((v) => { const d = viewDef(v)!; return { id: v, name: d.name, icon: d.icon, color: d.color }; }),
  ];
  const atual = itens.some((i) => i.id === aba) ? aba : "geral";
  const painel = (chave: string, inicial: () => Cartao[]) => situacao === "carregando" || situacao === "erro" ? null
    : <Painel cartoes={lerCartoes(valores[chave]) ?? inicial()} local={local} dados={dados} aoMudar={(cartoes) => guardar(chave, { cartoes })} />;
  const cartaoSolto = (tipo: "recursos" | "pastas" | "listas"): Cartao => ({ id: tipo, tipo, titulo: tipo, w: 12, h: 3, filtro: filtroVazio() });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1 border-b border-line">
        <div className="min-w-0"><Tabs bare label={local.pasta ? "Visualizações da pasta" : "Visualizações do espaço"} value={atual} onChange={setAba} items={itens} /></div>
        <MenuDeVisoes adicionadas={["lista", ...adicionadas]} adicionar={adicionar} />
        {adicionadas.includes(atual) ? <Button size="sm" variant="ghost" className="ml-auto shrink-0" onClick={() => remover(atual)}>Remover esta visualização</Button> : null}
      </div>

      {real() && situacao === "navegador" ? <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn">{gravavel ? "O banco ainda não recebeu a atualização (migração 94). O que você montar aqui fica guardado só neste navegador, por enquanto." : "Este local acabou de ser criado. Recarregue a página para o que você montar aqui valer para a equipe."}</p> : null}
      {situacao === "erro" && (atual === "geral" || atual === "painel" || COM_CONTEUDO.includes(atual)) ? <ErrorState text="Não foi possível ler o que a equipe montou aqui." onRetry={tentarDeNovo} /> : null}
      {situacao === "carregando" && (atual === "geral" || atual === "painel" || COM_CONTEUDO.includes(atual)) ? <div className="rounded-xl border border-line bg-surface"><LoadingRows rows={6} /></div> : null}

      {atual === "geral" ? painel(chaves.painel, () => cartoesPadrao(pastaDoEspaco)) : null}
      {atual === "painel" ? painel(chaves.graficos, PAINEL_INICIAL) : null}
      {VISTAS_DE_TAREFAS.includes(atual) ? <VistaDeTarefas vista={atual} local={local} dados={dados} chave={id} /> : null}
      {atual === "tarefas" ? <TabelaDeTarefas key={id} chave={`local:${id}`} label={local.pasta ? "Tarefas da pasta" : "Tarefas do espaço"} columns={taskColumns(["cliente", "status", "prioridade", "vence", "responsavel"], dados.status.map((s) => s.id))} tasks={dados.principais} empty={local.pasta ? "Nenhuma tarefa nesta pasta." : "Nenhuma tarefa neste espaço."} /> : null}
      {atual === "pastas" ? (
        <div className="flex flex-col gap-3">
          {(["pastas", "listas"] as const).map((t) => <section key={t} aria-label={t === "pastas" ? "Pastas" : "Listas"} className="overflow-x-auto rounded-xl border border-line bg-surface p-3"><h3 className="mb-2 font-semibold">{t === "pastas" ? "Pastas" : "Listas"}</h3><CorpoDoCartao cartao={cartaoSolto(t)} local={local} dados={dados} mudar={() => {}} /></section>)}
        </div>
      ) : null}
      {atual === "membros" ? <Crud key={local.espaco} store={`membros:${local.espaco}`} noun="membro" fields={[{ key: "nome", label: "Nome", type: "select", options: PEOPLE }, { key: "acesso", label: "Acesso", type: "select", options: ["Pode editar", "Pode comentar", "Só leitura"] }]} initial={PEOPLE.map((p, i) => ({ nome: p, acesso: i === 3 ? "Pode comentar" : "Pode editar" }))} /> : null}
      {atual === "documentos" ? <div className="rounded-xl border border-line bg-surface p-3"><Documentos local={local} dados={dados} /></div> : null}
      {atual === "arquivos" ? <div className="rounded-xl border border-line bg-surface p-3"><CorpoDoCartao cartao={cartaoSolto("recursos")} local={local} dados={dados} mudar={() => {}} /></div> : null}
      {COM_CONTEUDO.includes(atual) && conteudoPronto ? <ExtraView key={atual} id={atual} list={nome} tasks={dados.principais} /> : null}
    </div>
  );
}

export function TelaDoEspaco() {
  const app = useApp();
  const s = app.spaces.find((x) => x.name === app.param) ?? app.spaces.find((x) => x.name === "Operação") ?? app.spaces[0];
  if (!s) return <p className="text-muted">Nenhum espaço ainda.</p>;
  const local: Local = { espaco: s.name, pastas: s.folders, listas: s.folders.flatMap((f) => f.lists) };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Crumbs space={s.name} />
        <span className="ml-auto w-56 max-sm:w-full"><Select aria-label="Espaço" value={s.name} onChange={(e) => app.navigate("espaco", e.target.value)}>{app.spaces.map((x) => <option key={x.name}>{x.name}</option>)}</Select></span>
        <Button icon={Plus} onClick={() => app.navigate("espacos")}>Nova pasta ou lista</Button>
      </div>
      <TelaDoLocal key={s.name} local={local} pastaDoEspaco />
    </div>
  );
}

export function TelaDaPasta() {
  const app = useApp();
  const [espaco, pasta] = app.param.split("|");
  const s = app.spaces.find((x) => x.name === espaco && x.folders.some((f) => f.name === pasta)) ?? app.spaces.find((x) => x.folders.length) ?? app.spaces[0];
  const f = s?.folders.find((x) => x.name === pasta) ?? s?.folders.find((x) => x.name === "Planejamentos") ?? s?.folders[0];
  if (!s || !f) return <p className="text-muted">Nenhuma pasta ainda.</p>;
  const local: Local = { espaco: s.name, pasta: f.name, pastas: [f], listas: f.lists };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2"><Crumbs space={s.name} folder={f.name} /><Button icon={Plus} className="ml-auto" onClick={() => app.newList(s.name, f.name)}>Nova lista</Button></div>
      <TelaDoLocal key={`${s.name}|${f.name}`} local={local} pastaDoEspaco={false} />
    </div>
  );
}
