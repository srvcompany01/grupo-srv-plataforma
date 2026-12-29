"use client";

/** O conteúdo de cada cartão do painel. */
import { ExternalLink, FileText, Folder, Link2, List, Plus, Send, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { documentosDoLocalAcao, recursosDoLocalAcao } from "@/acoes/painel";
import { Chart, HBars } from "@/components/blocks/chart";
import { DOCS } from "@/screens/gestao";
import { Avatar, ClientTag, Priority, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { StatusRing } from "@/components/ui/status-ring";
import { agrupar, atrasada, calcular, concluida, filtrar, NOME_SERVICO, urlDeInsercao, type Cartao } from "@/dominio/painel";
import type { DocDoLocal, Recurso } from "@/servicos/painel";
import { real, refDaTarefa, tamanho } from "@/lib/dados-reais";
import { dm, hm, TODAY, type Task } from "@/lib/example";
import { ME } from "@/lib/profile";
import { recentes } from "@/lib/recentes";
import { useStored } from "@/lib/store";
import type { DadosLocal, Local } from "./comum";

type Props = { cartao: Cartao; local: Local; dados: DadosLocal; mudar: (parte: Partial<Cartao>) => void };

const Vazio = ({ children }: { children: ReactNode }) => <p className="px-1 py-4 text-center text-muted">{children}</p>;
const linha = "flex min-h-9 w-full min-w-0 items-center gap-2 rounded-md px-1 text-left hover:bg-hover";
const feitas = (t: Task[]) => t.filter(concluida).length;
const pct = (t: Task[]) => (t.length ? Math.round((feitas(t) / t.length) * 100) : 0);
const proximoPrazo = (t: Task[]) => t.filter((x) => !concluida(x) && x.due).map((x) => x.due).sort()[0];

function Andamento({ tarefas, nome }: { tarefas: Task[]; nome: string }) {
  return <span className="flex items-center gap-2"><span className="min-w-16 flex-1"><Progress value={pct(tarefas)} label={`Progresso de ${nome}`} /></span><span className="text-xs tabular-nums text-muted">{feitas(tarefas)}/{tarefas.length}</span></span>;
}

function Tabela({ cabecalho, linhas, rotulo }: { cabecalho: string[]; linhas: { id: string; celulas: ReactNode[] }[]; rotulo: string }) {
  return (
    <table aria-label={rotulo} className="w-full min-w-max border-collapse text-left">
      <thead><tr className="border-b border-line text-xs text-muted">{cabecalho.map((c) => <th key={c} className="px-2 py-1.5 font-medium">{c}</th>)}</tr></thead>
      <tbody>{linhas.map((l) => <tr key={l.id} className="border-b border-line last:border-0">{l.celulas.map((c, i) => <td key={i} className={i ? "px-2 py-1.5 tabular-nums" : "w-full px-2 py-1.5"}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Tarefas({ cartao, dados }: Props) {
  const { app } = dados;
  const ordem = cartao.ordem ?? "prazo";
  const lugar = dados.ordem("prioridade");
  const lista = filtrar(dados.tarefas, cartao.filtro, TODAY).sort((a, b) =>
    ordem === "prioridade" ? lugar.indexOf(a.priority) - lugar.indexOf(b.priority) || (a.due || "9999").localeCompare(b.due || "9999")
      : ordem === "criacao" ? dados.ctx.criada(b.id).localeCompare(dados.ctx.criada(a.id)) || b.id.localeCompare(a.id, "pt-BR", { numeric: true })
        : (a.due || "9999").localeCompare(b.due || "9999"));
  if (!lista.length) return <Vazio>Nenhuma tarefa.</Vazio>;
  return (
    <>
      <p className="px-1 text-xs text-faint">{lista.length} {lista.length === 1 ? "tarefa" : "tarefas"}</p>
      <ul className="divide-y divide-line">
        {lista.slice(0, 100).map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => app.openTask(t.id)} className={linha}>
              <StatusRing status={t.status} list={t.list} size={14} />
              <span className="min-w-0 flex-1 truncate">{t.title}<span className="ml-1.5 text-xs text-faint">{t.list}</span></span>
              {t.client ? <ClientTag id={t.client} /> : null}
              {ordem === "prioridade" ? <Priority level={t.priority} /> : null}
              <span className={atrasada(t, TODAY) ? "text-xs font-semibold tabular-nums text-bad" : "text-xs tabular-nums text-muted"}>{t.due ? dm(t.due) : "—"}</span>
              {t.owners.slice(0, 2).map((o) => <Avatar key={o} name={o} size={20} />)}
            </button>
          </li>
        ))}
      </ul>
      {lista.length > 100 ? <p className="px-1 pt-1 text-xs text-faint">Mostrando 100. Use os filtros do cartão para ver menos.</p> : null}
    </>
  );
}

function Portfolio({ cartao, local, dados }: Props) {
  const { app } = dados;
  const base = filtrar(dados.tarefas, cartao.filtro, TODAY);
  const itens = [
    ...(local.pasta ? [] : local.pastas.map((p) => ({ id: `p:${p.name}`, nome: p.name, sob: "Pasta", tarefas: base.filter((t) => p.lists.includes(t.list)), abrir: () => app.navigate("pasta", `${local.espaco}|${p.name}`), icone: Folder }))),
    ...local.pastas.flatMap((p) => p.lists.map((l) => ({ id: `l:${l}`, nome: l, sob: p.name, tarefas: base.filter((t) => t.list === l), abrir: () => app.navigate("lista", l), icone: List }))),
  ];
  if (!itens.length) return <Vazio>Nenhuma lista aqui dentro.</Vazio>;
  return (
    <Tabela rotulo={cartao.titulo} cabecalho={["Pasta ou lista", "Situação", "Progresso", "Atrasadas", "Próximo prazo"]} linhas={itens.map((i) => {
      const atraso = i.tarefas.filter((t) => atrasada(t, TODAY)).length;
      const Icone = i.icone;
      return { id: i.id, celulas: [
        <button key="n" type="button" onClick={i.abrir} className="flex items-center gap-2 text-left hover:text-link"><Icone size={14} aria-hidden className="shrink-0 text-muted" /><span><span className="block font-medium">{i.nome}</span><span className="text-xs text-faint">{i.sob}</span></span></button>,
        !i.tarefas.length ? <span key="s" className="text-faint">Sem tarefas</span> : atraso ? <span key="s" className="font-medium text-bad">Atrasada</span> : pct(i.tarefas) === 100 ? <span key="s" className="font-medium text-ok">Concluída</span> : <span key="s">Em dia</span>,
        <span key="p" className="block w-36"><Andamento tarefas={i.tarefas} nome={i.nome} /></span>,
        atraso, proximoPrazo(i.tarefas) ? dm(proximoPrazo(i.tarefas)!) : "—",
      ] };
    })} />
  );
}

function Listas({ cartao, local, dados }: Props) {
  const { app } = dados;
  const base = filtrar(dados.tarefas, cartao.filtro, TODAY);
  const listas = local.pastas.flatMap((p) => p.lists.map((l) => ({ lista: l, pasta: p.name })));
  if (!listas.length) return <Vazio>Nenhuma lista aqui dentro. <Button size="sm" onClick={() => (local.pasta ? app.newList(local.espaco, local.pasta) : app.navigate("espacos"))}>Criar lista</Button></Vazio>;
  return (
    <Tabela rotulo="Listas" cabecalho={["Nome", ...(local.pasta ? [] : ["Pasta"]), "Progresso", "Início", "Término", "Abertas", "Atrasadas"]} linhas={listas.map((l) => {
      const t = base.filter((x) => x.list === l.lista);
      const inicios = t.map((x) => x.start).filter(Boolean).sort(), fins = t.map((x) => x.due).filter(Boolean).sort();
      const atraso = t.filter((x) => atrasada(x, TODAY)).length;
      return { id: l.lista, celulas: [
        <button key="n" type="button" onClick={() => app.navigate("lista", l.lista)} className="flex items-center gap-2 text-left font-medium hover:text-link"><List size={14} aria-hidden className="shrink-0 text-muted" />{l.lista}</button>,
        ...(local.pasta ? [] : [<span key="pa" className="whitespace-nowrap text-muted">{l.pasta}</span>]),
        <span key="p" className="block w-44"><Andamento tarefas={t} nome={l.lista} /></span>,
        inicios[0] ? dm(inicios[0]) : "—", fins.length ? dm(fins[fins.length - 1]) : "—", t.length - feitas(t),
        <span key="a" className={atraso ? "font-semibold text-bad" : "text-muted"}>{atraso}</span>,
      ] };
    })} />
  );
}

function Pastas({ cartao, local, dados }: Props) {
  const { app } = dados;
  const base = filtrar(dados.tarefas, cartao.filtro, TODAY);
  if (!local.pastas.length) return <Vazio>Nenhuma pasta. <Button size="sm" onClick={() => app.navigate("espacos")}>Criar pasta</Button></Vazio>;
  return (
    <ul className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(13rem,1fr))" }}>
      {local.pastas.map((p) => {
        const t = base.filter((x) => p.lists.includes(x.list));
        return (
          <li key={p.name}>
            <button type="button" onClick={() => app.navigate("pasta", `${local.espaco}|${p.name}`)} className="flex w-full flex-col gap-1.5 rounded-xl border border-line p-3 text-left hover:border-line-strong hover:bg-hover">
              <span className="flex items-center gap-2 font-semibold"><Folder size={16} aria-hidden className="shrink-0 text-muted" /><span className="truncate">{p.name}</span></span>
              <span className="text-xs text-muted">{p.lists.length} {p.lists.length === 1 ? "lista" : "listas"}, {t.length} tarefas</span>
              <Andamento tarefas={t} nome={p.name} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Calculo({ cartao, dados }: Props) {
  const op = cartao.op ?? "contar", medida = cartao.medida ?? "tarefas";
  const lista = filtrar(dados.tarefas, cartao.filtro, TODAY);
  const n = calcular(lista, op, medida, dados.ctx);
  const nome = op === "percentual" ? "das tarefas concluídas" : medida === "tarefas" ? "tarefas" : dados.medidas("contar").find((m) => m[0] === medida)?.[1] ?? "campo removido";
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <p className="text-4xl font-semibold tabular-nums">{dados.formatar(medida, op, n)}</p>
      <p className="mt-1 text-xs text-muted">{nome}</p>
    </div>
  );
}

function Rosca({ partes, anel, format }: { partes: { rotulo: string; valor: number; cor: string }[]; anel: boolean; format: (n: number) => string }) {
  const total = partes.reduce((a, p) => a + p.valor, 0);
  const r = anel ? 38 : 25, grossura = anel ? 18 : 50, volta = 2 * Math.PI * r;
  let antes = 0;
  return (
    <div className="flex h-full flex-wrap items-center justify-center gap-4">
      <svg viewBox="0 0 100 100" role="img" aria-label={partes.map((p) => `${p.rotulo}: ${format(p.valor)}`).join(", ")} className="size-36 shrink-0 -rotate-90">
        {partes.map((p) => {
          const parte = (p.valor / total) * volta, inicio = antes;
          antes += parte;
          return <circle key={p.rotulo} cx="50" cy="50" r={r} fill="none" stroke={p.cor} strokeWidth={grossura} strokeDasharray={`${parte} ${volta - parte}`} strokeDashoffset={-inicio}><title>{`${p.rotulo}: ${format(p.valor)}`}</title></circle>;
        })}
      </svg>
      <Legenda partes={partes} total={total} format={format} />
    </div>
  );
}

function Legenda({ partes, total, format }: { partes: { rotulo: string; valor: number; cor: string }[]; total: number; format: (n: number) => string }) {
  return (
    <ul className="flex min-w-36 flex-col gap-1">
      {partes.map((p) => <li key={p.rotulo} className="flex items-center gap-2 text-xs"><span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: p.cor }} /><span className="min-w-0 flex-1 truncate">{p.rotulo}</span><span className="font-semibold tabular-nums">{format(p.valor)}</span><span className="w-9 text-right tabular-nums text-faint">{total ? Math.round((p.valor / total) * 100) : 0}%</span></li>)}
    </ul>
  );
}

function Grafico({ cartao, dados }: Props) {
  const forma = cartao.forma ?? "barras", dimensao = cartao.dimensao ?? "status", op = cartao.op ?? "contar", medida = cartao.medida ?? "tarefas";
  const intervalo = cartao.intervalo ?? "semana";
  const grupos = agrupar(filtrar(dados.tarefas, cartao.filtro, TODAY), dimensao, dados.ctx, { ordem: dados.ordem(dimensao), dataCampo: cartao.dataCampo, intervalo });
  const nomes = new Map<string, number>();
  const partes = grupos.map((g, i) => {
    const base = dados.rotulo(dimensao, g.chave, intervalo), vezes = (nomes.get(base) ?? 0) + 1;
    nomes.set(base, vezes);
    return { rotulo: vezes > 1 ? `${base} (${vezes})` : base, valor: calcular(g.tarefas, op, medida, dados.ctx) ?? 0, cor: dados.cor(dimensao, g.chave, i) };
  });
  const format = (n: number) => dados.formatar(medida, op, Math.round(n * 100) / 100);
  if (!partes.some((p) => p.valor > 0)) return <Vazio>Sem dados para este gráfico.</Vazio>;
  const eixo = op === "contar" ? "Tarefas" : "Valor";
  if (forma === "linha" || (forma === "barras" && dimensao === "data")) return <Chart title={cartao.titulo} type={forma === "linha" ? "line" : "bar"} format={format} height={cartao.h === 3 ? 320 : 170} labels={partes.map((p) => p.rotulo)} series={[{ name: eixo, values: partes.map((p) => p.valor) }]} />;
  if (forma === "pizza" || forma === "anel") return <Rosca partes={partes.filter((p) => p.valor > 0)} anel={forma === "anel"} format={format} />;
  if (forma === "deitadas") return <HBars format={format} rows={partes.map((p) => ({ label: p.rotulo, value: p.valor, color: p.cor }))} />;
  const total = partes.reduce((a, p) => a + p.valor, 0);
  if (forma === "bateria") return (
    <div className="flex flex-col gap-3">
      <div role="img" aria-label={partes.map((p) => `${p.rotulo}: ${format(p.valor)}`).join(", ")} className="flex h-10 overflow-hidden rounded-lg bg-subtle">
        {partes.filter((p) => p.valor > 0).map((p) => <span key={p.rotulo} title={`${p.rotulo}: ${format(p.valor)}`} style={{ width: `${(p.valor / total) * 100}%`, background: p.cor }} />)}
      </div>
      <Legenda partes={partes} total={total} format={format} />
    </div>
  );
  const maior = Math.max(1, ...partes.map((p) => p.valor));
  return (
    <ul aria-label={cartao.titulo} className="flex h-full min-h-40 items-stretch gap-2 overflow-x-auto">
      {partes.map((p) => (
        <li key={p.rotulo} title={`${p.rotulo}: ${format(p.valor)}`} className="flex min-w-12 max-w-24 flex-1 flex-col items-center gap-1">
          <span className="text-xs font-semibold tabular-nums">{format(p.valor)}</span>
          <span aria-hidden className="flex w-full min-h-0 flex-1 items-end"><span className="w-full rounded-t-md" style={{ height: `${Math.max(p.valor ? 2 : 0, (p.valor / maior) * 100)}%`, background: p.cor }} /></span>
          <span className="w-full truncate text-center text-xs text-muted">{p.rotulo}</span>
        </li>
      ))}
    </ul>
  );
}

function Tempo({ cartao, dados }: Props) {
  const dimensao = cartao.dimensao ?? "responsavel";
  const lista = filtrar(dados.tarefas, cartao.filtro, TODAY).filter((t) => t.seconds > 0 || t.estimate);
  if (!lista.length) return <Vazio>Nenhum tempo rastreado nem estimado ainda. Use o cronômetro ou a estimativa nas tarefas.</Vazio>;
  const soma = (t: Task[]) => [t.reduce((a, x) => a + x.seconds, 0), t.reduce((a, x) => a + (x.estimate ?? 0), 0)];
  const grupos = agrupar(lista, dimensao, dados.ctx, { ordem: dados.ordem(dimensao) });
  const [total, estimado] = soma(lista);
  return (
    <>
      <p className="mb-1 px-1 text-muted">Rastreado <strong className="text-ink">{hm(total)}</strong> · Estimado <strong className="text-ink">{estimado.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h</strong></p>
      <Tabela rotulo={cartao.titulo} cabecalho={[dados.dimensoes.find((d) => d[0] === dimensao)?.[1] ?? "Grupo", "Rastreado", "Estimado"]} linhas={grupos.map((g) => {
        const [s, e] = soma(g.tarefas);
        return { id: g.chave || "sem", celulas: [dados.rotulo(dimensao, g.chave), s ? hm(s) : "—", e ? `${e.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h` : "—"] };
      })} />
      {dimensao === "responsavel" ? <p className="mt-1 px-1 text-xs text-faint">O tempo conta para os responsáveis da tarefa.</p> : null}
    </>
  );
}

function Notas({ cartao, mudar }: Props) {
  return <Textarea aria-label={`Texto de ${cartao.titulo}`} placeholder="Escreva aqui. Fica salvo para a equipe." maxLength={20000} value={cartao.texto ?? ""} onChange={(e) => mudar({ texto: e.target.value })} className="h-full !min-h-32 resize-none !border-0" />;
}

type Msg = { id: number; who: string; text: string; when: string; replies: { who: string; text: string }[] };
function Discussao({ cartao, mudar }: Props) {
  const [chat, setChat] = useStored<Record<string, Msg[]>>("chat", {});
  const [canais] = useStored<string[]>("canais", ["geral"]);
  const [texto, setTexto] = useState("");
  const sala = cartao.canal && (canais.includes(cartao.canal) || chat[cartao.canal]) ? cartao.canal : "";
  const enviar = () => {
    if (!texto.trim() || !sala) return;
    setChat({ ...chat, [sala]: [...(chat[sala] ?? []), { id: Date.now(), who: ME, text: texto.trim(), when: "agora", replies: [] }] });
    setTexto("");
  };
  return (
    <div className="flex h-full flex-col gap-2">
      <Select aria-label="Canal da discussão" value={sala} onChange={(e) => mudar({ canal: e.target.value })}><option value="" disabled>Escolha um canal do Chat…</option>{canais.map((c) => <option key={c} value={c}>#{c}</option>)}</Select>
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {(chat[sala] ?? []).slice(-30).map((m) => <li key={m.id} className="flex gap-2"><Avatar name={m.who} /><div className="min-w-0"><p className="text-xs text-faint"><strong className="text-ink">{m.who}</strong> {m.when}</p><p className="break-words">{m.text}</p></div></li>)}
        {sala && !chat[sala]?.length ? <li><Vazio>Sem mensagens neste canal.</Vazio></li> : null}
      </ul>
      {sala ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <Input aria-label={`Mensagem em ${sala}`} placeholder={`Mensagem em #${sala}`} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <Button type="submit" variant="primary" icon={Send} aria-label="Enviar mensagem" disabled={!texto.trim()} />
        </form>
      ) : null}
    </div>
  );
}

/** Busca no servidor quando o cartão aparece; `null` enquanto carrega. */
function useBusca<T>(chave: string, buscar: () => Promise<T[]>): { itens: T[] | null; falhou: boolean; deNovo: () => void } {
  const [itens, setItens] = useState<T[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vivo = true;
    setItens(null); setFalhou(false);
    buscar().then((r) => { if (vivo) setItens(r); }, (e) => { console.error(e); if (vivo) setFalhou(true); });
    return () => { vivo = false; };
  }, [chave, vez]); // eslint-disable-line react-hooks/exhaustive-deps
  return { itens, falhou, deNovo: useCallback(() => setVez((v) => v + 1), []) };
}
const Falha = ({ deNovo }: { deNovo: () => void }) => <Vazio>Não foi possível carregar. <Button size="sm" onClick={deNovo}>Tentar de novo</Button></Vazio>;

function Recursos({ dados }: Props) {
  const ids = dados.idsDasListas;
  const { itens, falhou, deNovo } = useBusca<Recurso>(ids.join(), async () => (real()
    ? recursosDoLocalAcao(ids)
    : dados.tarefas.flatMap((t) => t.attachments.map((a, i) => ({ id: `${t.id}-${i}`, nome: a.name, mime: a.type ?? "", tamanho: 0, url: a.url ?? "", tarefaId: t.id, tarefa: t.title, lista: t.list, em: "" })))));
  if (falhou) return <Falha deNovo={deNovo} />;
  if (!itens) return <Vazio>Carregando…</Vazio>;
  // O filtro de cliente do topo vale aqui também.
  const visiveis = itens.filter((a) => !real() || dados.app.client === "all" || dados.tarefas.some((t) => refDaTarefa(t.id)?.id === a.tarefaId));
  if (!visiveis.length) return <Vazio>Nenhum arquivo nas tarefas daqui. Os anexos aparecem neste cartão.</Vazio>;
  return (
    <ul className="divide-y divide-line">
      {visiveis.map((a) => (
        <li key={a.id} className="flex min-h-9 items-center gap-2">
          <FileText size={15} aria-hidden className="shrink-0 text-muted" />
          {a.url ? <a href={a.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium hover:text-link">{a.nome}</a> : <span className="min-w-0 flex-1 truncate font-medium">{a.nome}</span>}
          <span className="max-w-40 truncate text-xs text-faint">{a.tarefa}</span>
          {a.tamanho ? <span className="text-xs tabular-nums text-muted">{tamanho(a.tamanho)}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export function Documentos({ local, dados }: Pick<Props, "local" | "dados">) {
  const { app, idsDasListas: ids } = dados;
  const { itens, falhou, deNovo } = useBusca<DocDoLocal>(ids.join(), async () => (real()
    ? documentosDoLocalAcao(ids)
    : DOCS.filter((d) => d.lists?.some((l) => local.listas.includes(l))).map((d) => ({ id: d.id, titulo: d.title, listas: d.lists ?? [], atualizadoEm: d.updated }))));
  const primeira = local.listas[0];
  if (falhou) return <Falha deNovo={deNovo} />;
  if (!itens) return <Vazio>Carregando…</Vazio>;
  return (
    <>
      {itens.length ? (
        <ul className="divide-y divide-line">{itens.map((d) => <li key={d.id}><button type="button" onClick={() => app.navigate("editor-de-documento", d.id)} className={linha}><FileText size={15} aria-hidden className="shrink-0 text-[var(--tile-blue)]" /><span className="min-w-0 flex-1 truncate">{d.titulo || "Sem título"}</span><span className="truncate text-xs text-faint">em {d.listas.join(", ")}</span></button></li>)}</ul>
      ) : <Vazio>Nenhum documento ligado às listas daqui.</Vazio>}
      {primeira ? <Button size="sm" variant="ghost" icon={Plus} onClick={() => app.navigate("editor-de-documento", `novo|${primeira}`)}>Novo documento</Button> : null}
    </>
  );
}

function Favoritos({ cartao, local, dados, mudar }: Props) {
  const { app } = dados;
  const [titulo, setTitulo] = useState("");
  const [url, setUrl] = useState("");
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState(false);
  const listas = app.favorites.filter((l) => local.listas.includes(l));
  const links = cartao.links ?? [];
  const somar = () => {
    let u: URL | null = null;
    try { u = new URL(url.trim()); } catch { /* mostrado abaixo */ }
    if (!u || !/^https?:$/.test(u.protocol)) { setErro("Cole o endereço completo, começando com https://"); return; }
    mudar({ links: [...links, { id: String(Date.now()), titulo: titulo.trim() || u.hostname, url: u.href }] });
    setTitulo(""); setUrl(""); setErro(""); setAberto(false);
  };
  return (
    <div className="flex flex-col gap-1">
      {listas.map((l) => <button key={l} type="button" onClick={() => app.navigate("lista", l)} className={linha}><Star size={14} aria-hidden className="shrink-0 fill-current text-[var(--ic-amber)]" /><span className="truncate">{l}</span></button>)}
      {links.map((l) => (
        <div key={l.id} className="flex items-center gap-1">
          <a href={l.url} target="_blank" rel="noreferrer" className={linha}><Link2 size={14} aria-hidden className="shrink-0 text-muted" /><span className="truncate">{l.titulo}</span></a>
          <IconButton icon={Trash2} label={`Tirar favorito ${l.titulo}`} size={13} className="size-7" onClick={() => mudar({ links: links.filter((x) => x.id !== l.id) })} />
        </div>
      ))}
      {!listas.length && !links.length ? <Vazio>Os favoritos guardam listas com estrela e qualquer endereço da web.</Vazio> : null}
      {aberto ? (
        <form className="flex flex-col gap-1.5" onSubmit={(e) => { e.preventDefault(); somar(); }}>
          <Input aria-label="Endereço do favorito" autoFocus placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Input aria-label="Nome do favorito" placeholder="Nome (opcional)" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          {erro ? <p role="alert" className="text-xs text-bad">{erro}</p> : null}
          <div className="flex gap-2"><Button type="submit" size="sm" variant="primary">Salvar</Button><Button size="sm" onClick={() => setAberto(false)}>Cancelar</Button></div>
        </form>
      ) : <Button size="sm" className="self-center" icon={Plus} onClick={() => setAberto(true)}>Adicionar favorito</Button>}
    </div>
  );
}

function Recentes({ local, dados }: Props) {
  const { app } = dados;
  const itens = recentes().flatMap((r): { chave: string; nome: string; em: string; icone: typeof List; abrir: () => void }[] => {
    if (r.tipo === "lista") {
      const pasta = local.pastas.find((p) => p.lists.includes(r.id));
      return pasta ? [{ chave: `l${r.id}`, nome: r.id, em: pasta.name, icone: List, abrir: () => app.navigate("lista", r.id) }] : [];
    }
    if (r.tipo === "pasta") {
      const [espaco, pasta] = r.id.split("|");
      return !local.pasta && espaco === local.espaco && local.pastas.some((p) => p.name === pasta) ? [{ chave: `p${r.id}`, nome: pasta, em: espaco, icone: Folder, abrir: () => app.navigate("pasta", r.id) }] : [];
    }
    if (r.tipo !== "tarefa") return [];
    const t = dados.tarefas.find((x) => x.id === r.id);
    return t ? [{ chave: `t${r.id}`, nome: t.title, em: t.list, icone: FileText, abrir: () => app.openTask(t.id) }] : [];
  }).slice(0, 15);
  if (!itens.length) return <Vazio>O que você abrir aqui dentro aparece neste cartão.</Vazio>;
  return <ul>{itens.map((i) => { const Icone = i.icone; return <li key={i.chave}><button type="button" onClick={i.abrir} className={linha}><Icone size={14} aria-hidden className="shrink-0 text-muted" /><span className="min-w-0 truncate">{i.nome}</span><span className="truncate text-xs text-faint">em {i.em}</span></button></li>; })}</ul>;
}

/** "dd/mm, hh:mm" como a tela mostra → número que ordena (o que é de um mês à frente ficou no ano passado). */
function instante(quando: string, criada: string): string {
  if (quando === "agora") return "9999";
  const m = quando.match(/^(\d\d)\/(\d\d),? (\d\d):(\d\d)/);
  if (!m) return criada;
  const ano = Number(TODAY.slice(0, 4)) - (m[2] > TODAY.slice(5, 7) ? 1 : 0);
  return `${ano}-${m[2]}-${m[1]} ${m[3]}:${m[4]}`;
}

function Atividade({ cartao, dados }: Props) {
  const { app } = dados;
  const itens = filtrar(dados.tarefas, cartao.filtro, TODAY)
    .flatMap((t) => [...t.comments.map((c) => ({ ...c, text: `comentou: ${c.text}`, t })), ...t.history.map((h) => ({ ...h, t }))])
    .map((x) => ({ ...x, ordem: instante(x.when, dados.ctx.criada(x.t.id)) }))
    .sort((a, b) => b.ordem.localeCompare(a.ordem)).slice(0, 25);
  if (!itens.length) return <Vazio>Sem atividade.</Vazio>;
  return (
    <ul className="flex flex-col gap-2">
      {itens.map((r, i) => <li key={i} className="flex gap-2"><Avatar name={r.who} /><button type="button" onClick={() => app.openTask(r.t.id)} className="min-w-0 text-left hover:text-link"><span className="line-clamp-2"><strong>{r.who}</strong> {r.text}</span><span className="block truncate text-xs text-faint">{r.t.title}, {r.when}</span></button></li>)}
    </ul>
  );
}

function Insercao({ cartao, mudar }: Props) {
  const servico = cartao.servico ?? "url";
  const [url, setUrl] = useState(cartao.url ?? "");
  const host = typeof window === "undefined" ? "" : window.location.host;
  const pronto = cartao.url ? urlDeInsercao(servico, cartao.url, host) : null;
  const tentativa = urlDeInsercao(servico, url, host);
  if (!pronto || "erro" in pronto) return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (!("erro" in tentativa)) mudar({ url: url.trim() }); }}>
      <Input aria-label={`Endereço: ${NOME_SERVICO[servico]}`} placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
      {url && "erro" in tentativa ? <p role="alert" className="text-xs text-bad">{tentativa.erro}</p> : null}
      <Button type="submit" variant="primary" className="self-start" disabled={"erro" in tentativa}>Inserir</Button>
    </form>
  );
  return (
    <div className="flex h-full min-h-40 flex-col gap-1">
      {/* O quadro só pode abrir endereços de fora da plataforma (veja urlDeInsercao). */}
      <iframe title={cartao.titulo} src={pronto.src} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation" allow="fullscreen; encrypted-media; picture-in-picture" className="min-h-0 w-full flex-1 rounded-lg border border-line bg-white" />
      <p className="flex items-center gap-2 text-xs text-muted"><span className="min-w-0 flex-1">Se ficar em branco, a página não permite ser incorporada.</span><a href={pronto.abrir} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-link hover:underline"><ExternalLink size={12} aria-hidden />Abrir em nova aba</a></p>
    </div>
  );
}

const CORPOS: Record<Cartao["tipo"], (p: Props) => ReactNode> = {
  tarefas: Tarefas, portfolio: Portfolio, listas: Listas, pastas: Pastas, calculo: Calculo, grafico: Grafico, tempo: Tempo, notas: Notas,
  discussao: Discussao, recursos: Recursos, documentos: Documentos, favoritos: Favoritos, recentes: Recentes, atividade: Atividade, insercao: Insercao,
};
export function CorpoDoCartao(p: Props) {
  const Corpo = CORPOS[p.cartao.tipo] as React.ComponentType<Props>;
  return <Corpo {...p} />;
}
