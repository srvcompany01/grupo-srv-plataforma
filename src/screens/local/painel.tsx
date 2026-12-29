"use client";

/** O painel de cartões: adicionar pela galeria, configurar, renomear, arrastar, redimensionar e excluir. */
import {
  BarChart3, Calculator, ChartPie, Clock, Code, FileText, Files, Folder, GripVertical, History, LayoutGrid, List, ListChecks, MessageSquare, MoreHorizontal,
  PieChart, Plus, Settings2, Star, StickyNote, Table2, Tag, Timer, type LucideIcon,
} from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { Confirm } from "@/components/blocks";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, SearchInput, Select, Textarea } from "@/components/ui/field";
import { IconTile, type TileColor } from "@/components/ui/icon-tile";
import { MenuItem, MenuLabel, MenuSeparator, Popover } from "@/components/ui/menu";
import { EmptyState } from "@/components/ui/states";
import {
  ALTURAS, CATEGORIAS, filtroVazio, FORMAS, LARGURAS, maisProximo, MAX_CARTOES, MODELOS, moverCartao, NOME_FORMA, NOME_OPERACAO, NOME_PERIODO, NOME_SERVICO, OPERACOES, PERIODOS, SERVICOS, urlDeInsercao,
  type Cartao, type Categoria, type Filtro, type Modelo, type TipoCartao,
} from "@/dominio/painel";
import { cn } from "@/lib/cn";
import { CLIENTS, PEOPLE } from "@/lib/example";
import { useStored } from "@/lib/store";
import { PRIORITIES } from "../tarefa";
import { CorpoDoCartao } from "./cartoes";
import type { DadosLocal, Local } from "./comum";

const VISUAL: Record<TipoCartao, [LucideIcon, TileColor]> = {
  tarefas: [ListChecks, "violet"], portfolio: [Table2, "blue"], listas: [List, "gray"], pastas: [Folder, "teal"], calculo: [Calculator, "violet"], grafico: [BarChart3, "orange"],
  tempo: [Timer, "indigo"], notas: [StickyNote, "yellow"], discussao: [MessageSquare, "pink"], recursos: [Files, "brown"], documentos: [FileText, "blue"],
  favoritos: [Star, "amber"], recentes: [History, "indigo"], atividade: [Clock, "blue"], insercao: [Code, "black"],
};
const visual = (c: Pick<Cartao, "tipo" | "forma">): [LucideIcon, TileColor] => (c.tipo === "grafico" && (c.forma === "pizza" || c.forma === "anel") ? [c.forma === "anel" ? PieChart : ChartPie, "teal"] : VISUAL[c.tipo]);
const ICONE_CATEGORIA: Record<Categoria, LucideIcon> = { "Em destaque": Star, "Visão geral": LayoutGrid, Personalizados: Settings2, Status: ListChecks, Etiquetas: Tag, "Responsáveis": MessageSquare, Prioridades: List, Tempo: Clock, "Inserções": Code };
const NOME_LARGURA: Record<number, string> = { 3: "Um quarto", 4: "Um terço", 6: "Metade", 8: "Dois terços", 12: "Inteira" };
const NOME_ALTURA: Record<number, string> = { 1: "Baixa", 2: "Média", 3: "Alta" };
const ALTURA: Record<number, string> = { 1: "h-36", 2: "h-80", 3: "h-[30rem]" };
const COM_FILTRO: TipoCartao[] = ["tarefas", "portfolio", "listas", "pastas", "calculo", "grafico", "tempo", "atividade"];

function Galeria({ aberta, fechar, escolher }: { aberta: boolean; fechar: () => void; escolher: (m: Modelo) => void }) {
  const [categoria, setCategoria] = useState<Categoria>("Em destaque");
  const [busca, setBusca] = useState("");
  const limpa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = limpa(busca.trim());
  const itens = MODELOS.filter((m) => (q ? limpa(`${m.nome} ${m.descricao} ${m.categorias.join(" ")}`).includes(q) : m.categorias.includes(categoria)));
  return (
    <Dialog open={aberta} onClose={fechar} title="Adicionar cartão" variant="wide">
      <div className="flex min-h-0 gap-4 max-md:flex-col">
        <nav aria-label="Categorias de cartão" className="flex shrink-0 flex-col gap-0.5 self-start md:sticky md:top-0 md:w-44 max-md:w-full max-md:flex-row max-md:overflow-x-auto">
          {CATEGORIAS.map((c) => {
            const Icone = ICONE_CATEGORIA[c];
            return <button key={c} type="button" aria-current={!q && categoria === c ? "true" : undefined} onClick={() => { setCategoria(c); setBusca(""); }} className={cn("flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-left", !q && categoria === c ? "bg-hover font-semibold" : "text-muted hover:bg-hover")}><Icone size={15} aria-hidden />{c}</button>;
          })}
        </nav>
        <div className="min-w-0 flex-1">
          <SearchInput aria-label="Pesquisar cartões" placeholder="Pesquisar…" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-3" />
          <h3 className="mb-2 text-lg font-semibold">{q ? "Resultados" : categoria}</h3>
          {itens.length ? (
            <ul className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(13rem,1fr))" }}>
              {itens.map((m) => {
                const [icone, cor] = visual(m.cartao);
                return (
                  <li key={m.id} className="flex">
                    <button type="button" data-modelo={m.id} onClick={() => escolher(m)} className="flex w-full flex-col overflow-hidden rounded-xl border border-line text-left hover:border-line-strong hover:shadow-pop">
                      <span className="flex h-20 items-center justify-center" style={{ background: `color-mix(in srgb, var(--tile-${cor}) 18%, transparent)` }}><IconTile icon={icone} color={cor} size={40} /></span>
                      <span className="p-3"><span className="block font-semibold">{m.nome}</span><span className="block text-xs text-muted">{m.descricao}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState title="Nenhum cartão" text="Tente outra palavra." />}
        </div>
      </div>
    </Dialog>
  );
}

function Configurar({ inicial, local, dados, fechar, salvar }: { inicial: Cartao; local: Local; dados: DadosLocal; fechar: () => void; salvar: (c: Cartao) => void }) {
  const [c, setC] = useState<Cartao>(inicial);
  const [canais] = useStored<string[]>("canais", ["geral"]);
  const muda = (parte: Partial<Cartao>) => setC((x) => ({ ...x, ...parte }));
  const filtro = (parte: Partial<Filtro>) => setC((x) => ({ ...x, filtro: { ...x.filtro, ...parte } }));
  const op = c.op ?? "contar", dimensao = c.dimensao ?? (c.tipo === "tempo" ? "responsavel" : "status");
  const host = typeof window === "undefined" ? "" : window.location.host;
  const endereco = c.tipo === "insercao" && c.url ? urlDeInsercao(c.servico ?? "url", c.url, host) : null;
  const erroDoEndereco = endereco && "erro" in endereco ? endereco.erro : undefined;
  const escolha = (rotulo: string, valor: string, opcoes: [string, string][], mudar: (v: string) => void) => (
    <Field label={rotulo}>{(p) => <Select {...p} value={valor} onChange={(e) => mudar(e.target.value)}>{opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select>}</Field>
  );
  const marca = (rotulo: string, ligado: boolean, mudar: (v: boolean) => void) => <label className="flex min-h-8 items-center gap-2"><input type="checkbox" checked={ligado} onChange={(e) => mudar(e.target.checked)} className="size-4 accent-[var(--action)]" />{rotulo}</label>;
  return (
    <Dialog open onClose={fechar} title="Configurar cartão" footer={<><Button onClick={fechar}>Cancelar</Button><Button variant="primary" disabled={!c.titulo.trim() || !!erroDoEndereco} onClick={() => salvar({ ...c, titulo: c.titulo.trim() })}>Salvar</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label="Título">{(p) => <Input {...p} maxLength={120} value={c.titulo} onChange={(e) => muda({ titulo: e.target.value })} />}</Field></div>
        {escolha("Largura", String(c.w), LARGURAS.map((v) => [String(v), NOME_LARGURA[v]]), (v) => muda({ w: Number(v) }))}
        {escolha("Altura", String(c.h), ALTURAS.map((v) => [String(v), NOME_ALTURA[v]]), (v) => muda({ h: Number(v) }))}
        {c.tipo === "tarefas" ? escolha("Ordenar por", c.ordem ?? "prazo", [["prazo", "Prazo"], ["prioridade", "Prioridade"], ["criacao", "Criadas por último"]], (v) => muda({ ordem: v as Cartao["ordem"] })) : null}
        {c.tipo === "grafico" ? escolha("Tipo de gráfico", c.forma ?? "barras", FORMAS.map((f) => [f, NOME_FORMA[f]]), (v) => muda({ forma: v as Cartao["forma"] })) : null}
        {c.tipo === "grafico" || c.tipo === "tempo" ? escolha("Agrupar por", dimensao, c.tipo === "tempo" ? dados.dimensoes.filter((d) => d[0] !== "data") : dados.dimensoes, (v) => muda({ dimensao: v })) : null}
        {c.tipo === "grafico" && dimensao === "data" ? <>
          {escolha("Qual data", c.dataCampo ?? "due", [["due", "Vencimento"], ["start", "Início"], ["criada", "Criação"]], (v) => muda({ dataCampo: v as Cartao["dataCampo"] }))}
          {escolha("Intervalo", c.intervalo ?? "semana", [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]], (v) => muda({ intervalo: v as Cartao["intervalo"] }))}
        </> : null}
        {c.tipo === "calculo" || c.tipo === "grafico" ? <>
          {escolha("Cálculo", op, OPERACOES.filter((o) => c.tipo === "calculo" || o !== "percentual").map((o) => [o, NOME_OPERACAO[o]]), (v) => muda({ op: v as Cartao["op"], medida: v === "contar" || v === "percentual" ? "tarefas" : "tempo" }))}
          {op !== "percentual" ? escolha(op === "contar" ? "O que contar" : "Campo", c.medida ?? "tarefas", dados.medidas(op), (v) => muda({ medida: v })) : null}
        </> : null}
        {c.tipo === "discussao" ? <div className="col-span-2">{escolha("Canal do Chat", c.canal ?? "", [["", "Escolher depois"], ...canais.map((x): [string, string] => [x, `#${x}`])], (v) => muda({ canal: v }))}</div> : null}
        {c.tipo === "notas" ? <div className="col-span-2"><Field label="Texto">{(p) => <Textarea {...p} rows={6} maxLength={20000} value={c.texto ?? ""} onChange={(e) => muda({ texto: e.target.value })} />}</Field></div> : null}
        {c.tipo === "insercao" ? <>
          <div className="col-span-2">{escolha("Serviço", c.servico ?? "url", SERVICOS.map((s) => [s, NOME_SERVICO[s]]), (v) => muda({ servico: v as Cartao["servico"] }))}</div>
          <div className="col-span-2"><Field label="Endereço" error={erroDoEndereco} hint="Só https. HTML solto não é aceito, por segurança.">{(p) => <Input {...p} type="url" placeholder="https://" value={c.url ?? ""} onChange={(e) => muda({ url: e.target.value })} />}</Field></div>
        </> : null}
        {COM_FILTRO.includes(c.tipo) ? (
          <fieldset className="col-span-2 grid grid-cols-2 gap-3 rounded-xl border border-line p-3">
            <legend className="px-1 text-xs font-semibold text-muted">Filtros</legend>
            {escolha("Lista", c.filtro.lista ?? "", [["", "Todas as listas"], ...local.listas.map((l): [string, string] => [l, l])], (v) => filtro({ lista: v }))}
            {escolha("Cliente", c.filtro.cliente ?? "", [["", "Todos os clientes"], ...CLIENTS.map((x): [string, string] => [x.id, x.name])], (v) => filtro({ cliente: v }))}
            {escolha("Status", c.filtro.status ?? "", [["", "Todos os status"], ...dados.status.map((s): [string, string] => [s.id, s.name])], (v) => filtro({ status: v }))}
            {escolha("Prioridade", c.filtro.prioridade ?? "", [["", "Toda prioridade"], ...PRIORITIES], (v) => filtro({ prioridade: v }))}
            {escolha("Responsável", c.filtro.responsavel ?? "", [["", "Toda a equipe"], ...PEOPLE.map((x): [string, string] => [x, x])], (v) => filtro({ responsavel: v }))}
            {escolha("Etiqueta", c.filtro.etiqueta ?? "", [["", "Todas as etiquetas"], ...dados.etiquetas.map((x): [string, string] => [x, x])], (v) => filtro({ etiqueta: v }))}
            {escolha("Prazo", c.filtro.periodo ?? "", PERIODOS.map((x) => [x, NOME_PERIODO[x]]), (v) => filtro({ periodo: v as Filtro["periodo"] }))}
            <div className="flex flex-col justify-end">{marca("Incluir concluídas", c.filtro.concluidas, (v) => filtro({ concluidas: v }))}{marca("Incluir subtarefas", c.filtro.subtarefas, (v) => filtro({ subtarefas: v }))}</div>
          </fieldset>
        ) : null}
      </div>
    </Dialog>
  );
}

function Quadro({ cartao, local, dados, mudar, excluir, configurar, mover, sobre, soltar, posicao, total, destaque }: {
  cartao: Cartao; local: Local; dados: DadosLocal; mudar: (p: Partial<Cartao>) => void; excluir: () => void; configurar: () => void;
  mover: (destino: number) => void; sobre: (v: boolean) => void; soltar: (id: string) => void; posicao: number; total: number; destaque: boolean;
}) {
  const caixa = useRef<HTMLElement>(null);
  const [nome, setNome] = useState<string | null>(null);
  const [alca, setAlca] = useState(false);
  const [puxando, setPuxando] = useState<{ w: number; h: number } | null>(null);
  const [icone, cor] = visual(cartao);
  const w = puxando?.w ?? cartao.w, h = puxando?.h ?? cartao.h;
  const renomear = () => { if (nome?.trim()) mudar({ titulo: nome.trim() }); setNome(null); };

  const puxar = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const r = caixa.current!.getBoundingClientRect();
    const coluna = caixa.current!.parentElement!.getBoundingClientRect().width / 12;
    const alvo = e.currentTarget;
    alvo.setPointerCapture(e.pointerId);
    let novo = { w: cartao.w, h: cartao.h };
    const andar = (ev: globalThis.PointerEvent) => {
      // Alturas dos degraus em pixels (9rem, 20rem, 30rem).
      const degrau = [144, 320, 480].indexOf(maisProximo(ev.clientY - r.top, [144, 320, 480])) + 1;
      novo = { w: maisProximo((ev.clientX - r.left) / coluna, LARGURAS), h: degrau };
      setPuxando(novo);
    };
    const fim = () => {
      alvo.removeEventListener("pointermove", andar); alvo.removeEventListener("pointerup", fim); alvo.removeEventListener("pointercancel", fim);
      setPuxando(null);
      if (novo.w !== cartao.w || novo.h !== cartao.h) mudar(novo);
    };
    alvo.addEventListener("pointermove", andar); alvo.addEventListener("pointerup", fim); alvo.addEventListener("pointercancel", fim);
  };

  return (
    <section ref={caixa} aria-label={cartao.titulo} draggable={alca} onDragEnd={() => setAlca(false)}
      onDragStart={(e) => { e.dataTransfer.setData("application/x-cartao", cartao.id); e.dataTransfer.effectAllowed = "move"; }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("application/x-cartao")) { e.preventDefault(); sobre(true); } }} onDragLeave={() => sobre(false)}
      onDrop={(e) => { const id = e.dataTransfer.getData("application/x-cartao"); if (id) { e.preventDefault(); soltar(id); } }}
      style={{ ["--colunas" as string]: w }}
      className={cn("group relative col-span-12 flex min-w-0 flex-col rounded-xl border border-line bg-surface md:[grid-column:span_var(--colunas)]", ALTURA[h], (puxando || destaque) && "ring-2 ring-action")}>
      <header className="flex min-h-10 shrink-0 items-center gap-1.5 px-2">
        <span role="img" aria-label="Arraste para mover" title="Arraste para mover" onPointerDown={() => setAlca(true)} onPointerUp={() => setAlca(false)} className="cursor-grab text-faint max-md:hidden"><GripVertical size={14} aria-hidden /></span>
        <IconTile icon={icone} color={cor} size={20} />
        {nome === null ? <h3 className="min-w-0 flex-1 truncate font-semibold" onDoubleClick={() => setNome(cartao.titulo)}>{cartao.titulo}</h3>
          : <input aria-label="Nome do cartão" autoFocus value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} onBlur={renomear} onKeyDown={(e) => { if (e.key === "Enter") renomear(); if (e.key === "Escape") setNome(null); }} className="h-7 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-1.5 font-semibold" />}
        <IconButton icon={Settings2} label={`Configurar ${cartao.titulo}`} size={14} className="size-7" onClick={configurar} />
        <Popover label={`Opções de ${cartao.titulo}`} role="menu" align="end" className="max-h-80 overflow-y-auto" trigger={(p) => <IconButton {...p} icon={MoreHorizontal} label={`Opções de ${cartao.titulo}`} size={15} className="size-7" />}>
          {(close) => (
            <>
              <MenuItem onSelect={() => { close(); setNome(cartao.titulo); }}>Renomear</MenuItem>
              <MenuItem onSelect={() => { close(); configurar(); }}>Configurar</MenuItem>
              {posicao > 0 ? <MenuItem onSelect={() => { close(); mover(posicao - 1); }}>Mover para antes</MenuItem> : null}
              {posicao < total - 1 ? <MenuItem onSelect={() => { close(); mover(posicao + 1); }}>Mover para depois</MenuItem> : null}
              <MenuSeparator /><MenuLabel>Largura</MenuLabel>
              {LARGURAS.map((v) => <MenuItem key={v} checked={cartao.w === v} onSelect={() => { close(); mudar({ w: v }); }}>{NOME_LARGURA[v]}</MenuItem>)}
              <MenuSeparator /><MenuLabel>Altura</MenuLabel>
              {ALTURAS.map((v) => <MenuItem key={v} checked={cartao.h === v} onSelect={() => { close(); mudar({ h: v }); }}>{NOME_ALTURA[v]}</MenuItem>)}
              <MenuSeparator />
              <MenuItem onSelect={() => { close(); excluir(); }}>Excluir cartão</MenuItem>
            </>
          )}
        </Popover>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-2 pb-2"><CorpoDoCartao cartao={cartao} local={local} dados={dados} mudar={mudar} /></div>
      <button type="button" aria-label={`Redimensionar ${cartao.titulo}`} title="Arraste para redimensionar" onPointerDown={puxar} className="absolute bottom-0 right-0 size-4 cursor-nwse-resize touch-none rounded-br-xl border-b-2 border-r-2 border-line-strong opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:hidden" />
    </section>
  );
}

export function Painel({ cartoes, local, dados, aoMudar }: { cartoes: Cartao[]; local: Local; dados: DadosLocal; aoMudar: (c: Cartao[]) => void }) {
  const [galeria, setGaleria] = useState(false);
  const [editando, setEditando] = useState<Cartao | null>(null);
  const [saindo, setSaindo] = useState<Cartao | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const escolher = (m: Modelo) => {
    const cartao: Cartao = { ...structuredClone(m.cartao), filtro: m.cartao.filtro ?? filtroVazio(), id: crypto.randomUUID() };
    setGaleria(false);
    aoMudar([cartao, ...cartoes]);
    // O que precisa de endereço já abre a configuração.
    if (cartao.tipo === "insercao") setEditando(cartao);
  };
  const cheio = cartoes.length >= MAX_CARTOES;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {cheio ? <span className="text-xs text-muted">Limite de {MAX_CARTOES} cartões.</span> : null}
        <Button variant="primary" icon={Plus} disabled={cheio} onClick={() => setGaleria(true)}>Adicionar cartão</Button>
      </div>
      {cartoes.length ? (
        <div className="grid grid-cols-12 items-start gap-3">
          {cartoes.map((c, i) => (
            <Quadro key={c.id} cartao={c} destaque={alvo === c.id} local={local} dados={dados} posicao={i} total={cartoes.length}
              mudar={(parte) => aoMudar(cartoes.map((x) => (x.id === c.id ? { ...x, ...parte } : x)))}
              excluir={() => setSaindo(c)} configurar={() => setEditando(c)} mover={(d) => aoMudar(moverCartao(cartoes, c.id, d))}
              sobre={(v) => setAlvo(v ? c.id : null)} soltar={(id) => { setAlvo(null); aoMudar(moverCartao(cartoes, id, i)); }} />
          ))}
        </div>
      ) : <div className="rounded-xl border border-line bg-surface"><EmptyState icon={LayoutGrid} title="Painel vazio" text="Adicione cartões de tarefas, cálculos, gráficos, notas e mais." action={<Button variant="primary" icon={Plus} onClick={() => setGaleria(true)}>Adicionar cartão</Button>} /></div>}
      <Galeria aberta={galeria} fechar={() => setGaleria(false)} escolher={escolher} />
      {editando ? <Configurar key={editando.id} inicial={editando} local={local} dados={dados} fechar={() => setEditando(null)} salvar={(novo) => { aoMudar(cartoes.map((x) => (x.id === novo.id ? novo : x))); setEditando(null); }} /> : null}
      <Confirm open={!!saindo} title="Excluir cartão" text={`Excluir o cartão “${saindo?.titulo ?? ""}” para toda a equipe? As tarefas e os arquivos continuam.`} action="Excluir cartão" onClose={() => setSaindo(null)} onConfirm={() => aoMudar(cartoes.filter((x) => x.id !== saindo?.id))} />
    </div>
  );
}
