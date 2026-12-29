"use client";

/** "Editar campo": tipo no topo, nome com emoji, opções em cartões (bolinha de cor e emoji), ordenação, lixeira, Cancelar e Salvar. */
import { ArrowDownUp, ChevronDown, GripVertical, Plus, Settings, SmilePlus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EditorFormula, erroDaFormula, type ContaDoCampo } from "@/components/campos/EditorFormula";
import { useApp } from "@/components/shell/app-context";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Flutuante } from "@/components/ui/flutuante";
import { MenuItem, Popover } from "@/components/ui/menu";
import { SeletorDeCor } from "@/components/ui/seletor-cor";
import { SeletorVisual, type Visual } from "@/components/ui/seletor-icone";
import { estiloPreenchido, foiEscolhido, type Aparencia } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
import { cn } from "@/lib/cn";
import { chaveDoCampo, real, salvarAparencia } from "@/lib/dados-reais";
import { camposParaFormula, previasDaLista } from "@/lib/formula-tarefa";
import type { CustomField, FieldKind } from "@/lib/lists";
import { FIELD_TYPES } from "./campos";
import { ExcluirCampo } from "./excluir-campo";

const EMOJIS = ["✨", "❇️", "🛡️", "🤝", "🎩", "🤑", "🎯", "🚀", "🔥", "💡", "📣", "📌", "📅", "⏰", "✅", "❌", "⚠️", "⭐", "❤️", "💰", "📈", "📊", "📝", "🎬", "📷", "🎨", "🎧", "📱", "💻", "🌐", "📍", "🏷️", "👥", "👤", "🧠", "🏆", "🎁", "🛒", "🔒", "🔎", "🟢", "🟡", "🔴", "🔵", "🟣", "🟠", "⚪", "⚫"];

/** O emoji fica no começo do próprio nome ("🤝 Conexão"): assim aparece em todo lugar e não precisa de coluna nova no banco. */
function separar(t: string): [string, string] {
  const primeiro = [...new Intl.Segmenter().segment(t)][0]?.segment ?? "";
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(primeiro) ? [primeiro, t.slice(primeiro.length).replace(/^\s+/, "")] : ["", t];
}
const juntar = (emoji: string, texto: string) => (emoji ? `${emoji} ${texto}` : texto);

function BotaoEmoji({ valor, rotulo, escolher }: { valor: string; rotulo: string; escolher: (e: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const usar = (e: string) => { escolher(e); setAberto(false); };
  return (
    <>
      <button ref={ref} type="button" aria-label={rotulo} title={rotulo} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className="flex size-7 shrink-0 items-center justify-center rounded-md text-base text-muted hover:bg-hover">
        {valor || <SmilePlus size={16} aria-hidden />}
      </button>
      <Flutuante ancora={ref} aberto={aberto} fechar={() => setAberto(false)} label={rotulo} className="w-72">
        <div className="grid grid-cols-8 gap-0.5">{EMOJIS.map((e) => <button key={e} type="button" aria-label={`Emoji ${e}`} onClick={() => usar(e)} className={cn("flex size-8 items-center justify-center rounded-md text-base hover:bg-hover", e === valor && "bg-tint ring-1 ring-action")}>{e}</button>)}</div>
        <div className="mt-1.5 flex items-center gap-1.5 border-t border-line pt-1.5">
          <input aria-label="Colar outro emoji" placeholder="Ou cole outro emoji" onChange={(ev) => { const [e] = separar(ev.target.value); if (e) usar(e); }} className="h-8 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 text-sm" />
          <Button size="sm" variant="ghost" onClick={() => usar("")}>Sem emoji</Button>
        </div>
      </Flutuante>
    </>
  );
}

type Opcao = { chave: number; antes: string; nome: string; cor?: string; efeito?: Aparencia | null };

/** A bolinha abre a escolha de cor da opção (paleta, Hex, vidro ou degradê). */
function Bolinha({ o, mudar }: { o: Opcao; mudar: (p: Partial<Opcao>) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const nome = separar(o.nome)[1] || "nova opção";
  return (
    <>
      <button ref={ref} type="button" aria-label={`Cor de ${nome}`} title="Cor da opção" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)}
        className={cn("size-[18px] shrink-0 rounded-full", !o.cor && "border border-line-strong bg-subtle")} style={o.cor ? { background: estiloPreenchido(o.cor, o.efeito, false).background } : undefined} />
      <Flutuante ancora={ref} aberto={aberto} fechar={() => setAberto(false)} label={`Cor de ${nome}`} className="!max-h-[85vh]">
        <SeletorDeCor cor={o.cor ?? "#1d66c9"} aparencia={o.efeito} aoMudar={(cor, efeito) => mudar({ cor, efeito })} />
        <Button size="sm" variant="ghost" className="w-full" onClick={() => { mudar({ cor: undefined, efeito: null }); setAberto(false); }}>Sem cor</Button>
      </Flutuante>
    </>
  );
}

type Ordenacao = "manual" | "az" | "za";
const ORDENACOES: [Ordenacao, string][] = [["manual", "Manual"], ["az", "A a Z"], ["za", "Z a A"]];
const cartao = "flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2 focus-within:border-line-strong";

export function EditarCampo({ campo, fechar }: { campo: CustomField | null; fechar: () => void }) {
  const [apagar, setApagar] = useState<CustomField | null>(null);
  return (
    <>
      {campo ? <Janela key={campo.id} campo={campo} fechar={fechar} excluir={() => setApagar(campo)} /> : null}
      <ExcluirCampo campo={apagar} fechar={() => setApagar(null)} />
    </>
  );
}

function Janela({ campo, fechar, excluir }: { campo: CustomField; fechar: () => void; excluir: () => void }) {
  const app = useApp();
  const proxima = useRef(campo.options.length);
  const [inicio] = useState(() => ({
    nome: campo.name, tipo: campo.kind,
    opcoes: campo.options.map((o, i): Opcao => ({ chave: i, antes: o, nome: o, cor: campo.coresDasOpcoes?.[o], efeito: campo.efeitosDasOpcoes?.[o] ?? null })),
  }));
  const [nome, setNome] = useState(inicio.nome);
  const [tipo, setTipo] = useState<FieldKind>(inicio.tipo);
  const [opcoes, setOpcoes] = useState<Opcao[]>(inicio.opcoes);
  const [ordem, setOrdem] = useState<Ordenacao>("manual");
  const [arrastada, setArrastada] = useState<number | null>(null);
  const [avancado, setAvancado] = useState(false);
  const [visual, setVisual] = useState<Visual | null>(null);
  const [conta, setConta] = useState<ContaDoCampo>({ formula: campo.formula ?? "", formato: campo.formato ?? "auto", decimals: campo.decimals });
  const [contaMudou, setContaMudou] = useState(false);
  useEffect(() => {
    if (avancado && !visual) setVisual({ cor: foiEscolhido(campo.icone) && campo.cor ? campo.cor : "#1d66c9", icone: campo.icone ?? "", aparencia: campo.aparencia ?? aparenciaDe(chaveDoCampo(campo.id)) ?? null });
  }, [avancado]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mexeuVisual, setMexeuVisual] = useState(false);

  const [emoji, texto] = separar(nome);
  const comOpcoes = tipo === "dropdown" || tipo === "labels";
  const lista = tipo === "formula" ? app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists)).find((l) => app.setupOf(l).fields.includes(campo.id)) : undefined;
  const paraConta = tipo === "formula" ? camposParaFormula(app, lista, campo.id) : [];
  const erro = tipo === "formula" && conta.formula ? erroDaFormula(conta.formula, paraConta) : null;
  const validas = opcoes.filter((o, i) => o.nome.trim() && opcoes.findIndex((x) => x.nome.trim() === o.nome.trim()) === i);
  const mudou = nome !== inicio.nome || tipo !== inicio.tipo || JSON.stringify(opcoes) !== JSON.stringify(inicio.opcoes) || contaMudou || mexeuVisual;
  const pode = mudou && !!texto.trim() && !erro && (!comOpcoes || validas.length > 0);

  const trocar = (chave: number, p: Partial<Opcao>) => setOpcoes((l) => l.map((o) => (o.chave === chave ? { ...o, ...p } : o)));
  const nova = () => setOpcoes((l) => [...l, { chave: proxima.current++, antes: "", nome: "" }]);
  const ordenar = (m: Ordenacao) => {
    setOrdem(m);
    if (m !== "manual") setOpcoes((l) => [...l].sort((a, b) => separar(a.nome)[1].localeCompare(separar(b.nome)[1], "pt-BR") * (m === "az" ? 1 : -1)));
  };
  const soltar = (em: number) => setOpcoes((l) => {
    const de = l.findIndex((o) => o.chave === arrastada), para = l.findIndex((o) => o.chave === em);
    if (de < 0 || para < 0) return l;
    const nova = [...l];
    nova.splice(para, 0, ...nova.splice(de, 1));
    return nova;
  });

  const salvar = () => {
    if (!pode) return;
    app.updateField(campo.id, {
      name: nome.trim(), ...(tipo !== campo.kind ? { kind: tipo } : {}),
      ...(comOpcoes ? {
        options: validas.map((o) => o.nome.trim()),
        coresDasOpcoes: Object.fromEntries(validas.filter((o) => o.cor).map((o) => [o.nome.trim(), o.cor!])),
        efeitosDasOpcoes: Object.fromEntries(validas.filter((o) => o.cor && o.efeito).map((o) => [o.nome.trim(), o.efeito!])),
      } : {}),
      ...(tipo === "formula" && conta.formula ? conta : {}),
      ...(visual && mexeuVisual ? { cor: visual.cor, icone: visual.icone, aparencia: visual.aparencia } : {}),
    });
    if (visual && mexeuVisual) salvarAparencia(chaveDoCampo(campo.id), visual.aparencia);
    // Renomear uma opção leva junto as tarefas que a usam.
    const trocas = new Map(validas.filter((o) => o.antes && o.nome.trim() !== o.antes).map((o) => [o.antes, o.nome.trim()]));
    if (comOpcoes && trocas.size) for (const t of app.allTasks) {
      const atual = app.values[t.id]?.[campo.id];
      const novo = atual?.split("\n").map((v) => trocas.get(v) ?? v).join("\n");
      if (atual && novo !== atual) app.setValue(t.id, campo.id, novo!);
    }
    fechar();
  };

  return (
    <Dialog open bare onClose={fechar} title="Editar campo" footer={<>
      <IconButton icon={Trash2} label="Excluir campo" size={15} onClick={excluir} className="mr-auto bg-bad-bg !text-bad" />
      <Button onClick={fechar}>Cancelar</Button>
      <Button variant="primary" disabled={!pode} onClick={salvar}>Salvar</Button>
    </>}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <label className="relative flex items-center" title={real() ? "Trocar o tipo ainda não é gravado" : "Tipo do campo"}>
          <select aria-label="Tipo do campo" value={tipo} disabled={real()} onChange={(e) => setTipo(e.target.value as FieldKind)} className="cursor-pointer appearance-none rounded-md bg-transparent py-1 pl-1 pr-6 font-medium hover:bg-hover disabled:cursor-default">
            {(Object.keys(FIELD_TYPES) as FieldKind[]).map((k) => <option key={k} value={k} className="bg-raised text-ink">{FIELD_TYPES[k].name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-1.5 text-muted" />
        </label>
        <Button variant="ghost" icon={Settings} aria-expanded={avancado} onClick={() => setAvancado(!avancado)}>Avançado</Button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); salvar(); }} className="flex flex-col gap-4 p-4">
        <div>
          <p className="mb-1 text-xs font-medium text-muted">Nome do campo<span className="text-bad">*</span></p>
          <div className={cartao}>
            <BotaoEmoji valor={emoji} rotulo="Emoji do campo" escolher={(e) => setNome(juntar(e, texto))} />
            <input aria-label="Nome do campo" value={texto} maxLength={80} onChange={(e) => setNome(juntar(emoji, e.target.value))} className="min-w-0 flex-1 bg-transparent outline-none" />
          </div>
        </div>
        {comOpcoes ? (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">{tipo === "labels" ? "Opções de rótulos" : "Opções de menu suspenso"}<span className="text-bad">*</span></p>
              <Popover label="Ordem das opções" role="menu" align="end" trigger={(p) => <button type="button" {...p} className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-hover"><ArrowDownUp size={13} aria-hidden />{ORDENACOES.find(([m]) => m === ordem)![1]}</button>}>
                {(close) => <>{ORDENACOES.map(([m, n]) => <MenuItem key={m} checked={ordem === m} onSelect={() => { close(); ordenar(m); }}>{n}</MenuItem>)}</>}
              </Popover>
            </div>
            <ul className="flex flex-col gap-1.5">
              {opcoes.map((o) => {
                const [em, rotulo] = separar(o.nome);
                return (
                  <li key={o.chave} onDragOver={(e) => { if (arrastada !== null) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); soltar(o.chave); setArrastada(null); }} className={cn(cartao, "group", arrastada === o.chave && "opacity-50")}>
                    <Bolinha o={o} mudar={(p) => trocar(o.chave, p)} />
                    <BotaoEmoji valor={em} rotulo={`Emoji da opção ${rotulo}`} escolher={(e) => trocar(o.chave, { nome: juntar(e, rotulo) })} />
                    <input aria-label={`Opção ${rotulo}`} value={rotulo} maxLength={60} autoFocus={!o.antes && !o.nome} placeholder="Nome da opção" onChange={(e) => trocar(o.chave, { nome: juntar(em, e.target.value) })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); nova(); } }} className="min-w-0 flex-1 bg-transparent outline-none" />
                    <IconButton icon={X} label={`Tirar a opção ${rotulo}`} size={13} onClick={() => setOpcoes((l) => l.filter((x) => x.chave !== o.chave))} className="!size-6 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100" />
                    {ordem === "manual" ? <span draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(o.chave)); e.dataTransfer.effectAllowed = "move"; setArrastada(o.chave); }} onDragEnd={() => setArrastada(null)} title="Arraste para mudar a ordem" className="cursor-grab text-faint"><GripVertical size={14} aria-hidden /></span> : null}
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={nova} className={cn(cartao, "mt-1.5 w-full text-faint hover:bg-hover")}><Plus size={14} aria-hidden />Adicionar opção</button>
          </div>
        ) : null}
        {tipo === "formula" ? <EditorFormula conta={conta} mudar={(c) => { setConta(c); setContaMudou(true); }} campos={paraConta} previas={previasDaLista(lista, app)} /> : null}
        {avancado && visual ? (
          <section aria-label="Avançado" className="border-t border-line pt-3">
            <p className="mb-1 text-xs font-medium text-muted">Cor e ícone do campo</p>
            <SeletorVisual valor={visual} aoMudar={(v) => { setVisual(v); setMexeuVisual(true); }} padrao={FIELD_TYPES[tipo].icon} />
          </section>
        ) : null}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>Salvar</button>
      </form>
    </Dialog>
  );
}
