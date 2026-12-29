"use client";

import { ME } from "@/lib/profile";
import { aposGravar, chaveDoCampo, idDaLista, real } from "@/lib/dados-reais";
import { EditorFormula, erroDaFormula, type ContaDoCampo } from "@/components/campos/EditorFormula";
import { NestaLista } from "@/components/campos/NestaLista";
import { ValorFormula } from "@/components/campos/ValorFormula";
import { camposParaFormula, previasDaLista } from "@/lib/formula-tarefa";
import { estiloPreenchido, foiEscolhido } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
import { MarcaVisual, SeletorVisual, type Visual } from "@/components/ui/seletor-icone";
import {
  ArrowLeft, ArrowLeftRight, ArrowUpRight, Calendar, ChartColumn, DollarSign, Globe, Hash, Layers, Mail, MapPin, Palette, Paperclip, PenLine, Phone, RectangleHorizontal, Settings,
  SquareChevronDown, SquareCheck, SquareFunction, Star, Tag, TextCursorInput, ThumbsUp, Trash2, Type, User, BatteryMedium, BatteryCharging, type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { PEOPLE, type Task } from "@/lib/example";
import type { CustomField, FieldKind } from "@/lib/lists";
import { Badge, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { IconTile, type TileColor } from "@/components/ui/icon-tile";
import { Checkbox, Field, Input, SearchInput, Select, Textarea } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ExcluirCampo } from "./excluir-campo";

type TypeDef = { name: string; icon: LucideIcon; color: TileColor; note?: string; isNew?: boolean };

export const FIELD_TYPES: Record<FieldKind, TypeDef> = {
  dropdown: { name: "Lista suspensa", icon: SquareChevronDown, color: "green" },
  text: { name: "Texto", icon: Type, color: "blue" },
  date: { name: "Data", icon: Calendar, color: "green" },
  textarea: { name: "Área de texto", icon: TextCursorInput, color: "blue", note: "Texto longo" },
  number: { name: "Número", icon: Hash, color: "teal" },
  rollup: { name: "Rollup", icon: ArrowUpRight, color: "brown", isNew: true },
  labels: { name: "Rótulos", icon: Tag, color: "green", note: "Seleção múltipla" },
  aggregate: { name: "Agregar", icon: ArrowUpRight, color: "brown", isNew: true },
  files: { name: "Arquivos", icon: Paperclip, color: "indigo" },
  signature: { name: "Assinatura", icon: PenLine, color: "pink" },
  rating: { name: "Avaliação", icon: Star, color: "indigo" },
  button: { name: "Botão", icon: RectangleHorizontal, color: "indigo" },
  checkbox: { name: "Caixa de seleção", icon: SquareCheck, color: "indigo" },
  money: { name: "Dinheiro", icon: DollarSign, color: "green" },
  email: { name: "E-mail", icon: Mail, color: "pink" },
  formula: { name: "Fórmula", icon: SquareFunction, color: "teal" },
  location: { name: "Localização", icon: MapPin, color: "pink" },
  people: { name: "Pessoas", icon: User, color: "pink" },
  progressAuto: { name: "Progresso (automático)", icon: BatteryCharging, color: "orange" },
  progress: { name: "Progresso (manual)", icon: BatteryMedium, color: "orange" },
  relation: { name: "Relacionamento", icon: ArrowLeftRight, color: "brown" },
  site: { name: "Site", icon: Globe, color: "pink" },
  tasks: { name: "Tarefas", icon: Layers, color: "brown" },
  phone: { name: "Telefone", icon: Phone, color: "pink" },
  voting: { name: "Votação", icon: ChartColumn, color: "indigo" },
};
const POPULAR: FieldKind[] = ["dropdown", "text", "date", "textarea", "number", "rollup", "labels"];
const ALL: FieldKind[] = ["aggregate", "textarea", "files", "signature", "rating", "button", "checkbox", "date", "money", "email", "formula", "dropdown", "location", "number", "people", "progressAuto", "progress", "relation", "labels", "site", "tasks", "phone", "voting", "text"]
  .sort((a, b) => FIELD_TYPES[a as FieldKind].name.localeCompare(FIELD_TYPES[b as FieldKind].name, "pt-BR")) as FieldKind[];
const COMPUTED: Partial<Record<FieldKind, string>> = {
  rollup: "Conta as subtarefas de cada tarefa.", aggregate: "Conta as subtarefas concluídas.",
  formula: "Calcula sozinho em cada tarefa, a partir dos campos que você citar.", progressAuto: "Calculado pelas subtarefas concluídas.",
};

/** Com `field`, mostra o ícone e a cor escolhidos para aquele campo; sem escolha, os do tipo. */
export function FieldIcon({ kind, size = 22, field }: { kind: FieldKind; size?: number; field?: CustomField }) {
  if (!field || !foiEscolhido(field.icone)) return <IconTile icon={FIELD_TYPES[kind].icon} color={FIELD_TYPES[kind].color} size={size} />;
  return <MarcaVisual cor={field.cor ?? "#5d606b"} aparencia={field.aparencia ?? aparenciaDe(chaveDoCampo(field.id))} icone={field.icone} padrao={FIELD_TYPES[kind].icon} size={size} />;
}

/** Painel lateral “Campos”: criar um campo novo ou adicionar um que já existe. */
export function FieldsPanel({ open, onClose, list, columns, visible, onColumns, excluidas = [], onRestaurar }:
  { open: boolean; onClose: () => void; list: string; columns: readonly (readonly [string, string])[]; visible: string[]; onColumns: (v: string[]) => void; excluidas?: [string, string][]; onRestaurar?: (id: string) => void }) {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState("novo");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<FieldKind | null>(null);
  const [name, setName] = useState("");
  const [options, setOptions] = useState("");
  const [apagar, setApagar] = useState<CustomField | null>(null);
  const [conta, setConta] = useState<ContaDoCampo>({ formula: "", formato: "auto" });
  const [visual, setVisual] = useState<Visual | null>(null);
  useEffect(() => { if (open) { setTab("novo"); setQ(""); setKind(null); } }, [open]);
  const mine = app.setupOf(list).fields;
  const match = (n: string) => n.toLocaleLowerCase("pt-BR").includes(q.trim().toLocaleLowerCase("pt-BR"));
  const pick = (k: FieldKind) => { setKind(k); setVisual(null); setName(FIELD_TYPES[k].name); setConta({ formula: "", formato: "auto" }); setOptions(k === "dropdown" || k === "labels" ? "Opção 1\nOpção 2\nOpção 3" : ""); };
  const paraConta = kind === "formula" ? camposParaFormula(app, list) : [];
  const erroDaConta = kind === "formula" ? erroDaFormula(conta.formula, paraConta) : null;
  const create = () => {
    if (!name.trim() || !kind || erroDaConta) return;
    const field = app.addField({ name: name.trim(), kind, options: options.split("\n").map((o) => o.trim()).filter(Boolean), ...(kind === "formula" ? conta : {}), ...(visual ? { cor: visual.cor, icone: visual.icone, aparencia: visual.aparencia } : {}) });
    app.setSetup(list, { fields: [...mine, field.id] });
    toast(`Campo “${field.name}” adicionado à lista.`);
    onClose();
  };
  const group = (label: string, kinds: FieldKind[]) => {
    const found = kinds.filter((k) => match(FIELD_TYPES[k].name));
    return found.length ? (
      <section aria-label={label} className="border-b border-line py-2 last:border-0">
        <h3 className="px-2 pb-1 text-xs font-medium text-faint">{label}</h3>
        <ul>{found.map((k) => (
          <li key={k}>
            <button type="button" onClick={() => pick(k)} className="group flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left hover:bg-hover focus-visible:bg-hover max-md:min-h-11">
              <FieldIcon kind={k} />
              <span className="min-w-0 flex-1 truncate">{FIELD_TYPES[k].name}{FIELD_TYPES[k].note ? <span className="text-faint"> ({FIELD_TYPES[k].note})</span> : null}</span>
              {FIELD_TYPES[k].isNew ? <Badge>Novo</Badge> : null}
              <span aria-hidden className="w-9 text-right text-xs text-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">Criar</span>
            </button>
          </li>
        ))}</ul>
      </section>
    ) : null;
  };
  const existing = app.fields.filter((f) => match(f.name));
  const cols = columns.filter(([, n]) => match(n));

  return (
    <>
    <ExcluirCampo campo={apagar} fechar={() => setApagar(null)} />
    <Dialog open={open} onClose={onClose} title="Campos" variant="right" actions={<IconButton icon={Settings} label="Gerenciar campos personalizados" onClick={() => { onClose(); app.navigate("campos-personalizados"); }} />}>
      {kind ? (
        <form onSubmit={(e) => { e.preventDefault(); create(); }} className="flex flex-col gap-3">
          <Button variant="ghost" icon={ArrowLeft} className="self-start" onClick={() => setKind(null)}>Voltar</Button>
          <p className="flex items-center gap-2 font-semibold"><FieldIcon kind={kind} />{FIELD_TYPES[kind].name}</p>
          <Field label="Nome do campo" error={name.trim() ? undefined : "Dê um nome ao campo."} hint={COMPUTED[kind]}>{(p) => <Input {...p} autoFocus value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          {kind === "dropdown" || kind === "labels" ? <Field label="Opções (uma por linha)">{(p) => <Textarea {...p} rows={4} value={options} onChange={(e) => setOptions(e.target.value)} />}</Field> : null}
          {kind === "formula" ? <EditorFormula conta={conta} mudar={setConta} campos={paraConta} previas={previasDaLista(list, app)} /> : null}
          {visual ? <SeletorVisual valor={visual} aoMudar={setVisual} padrao={FIELD_TYPES[kind].icon} />
            : <Button type="button" variant="ghost" icon={Palette} className="self-start" onClick={() => setVisual({ cor: "#1d66c9", icone: "", aparencia: null })}>Escolher cor e ícone</Button>}
          <Button type="submit" variant="primary" disabled={!name.trim() || !!erroDaConta}>Criar campo</Button>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          <SearchInput aria-label="Pesquisar campos de tarefa" placeholder="Pesquisar campos de tarefa" value={q} onChange={(e) => setQ(e.target.value)} />
          <Tabs label="Campos" value={tab} onChange={setTab} items={[{ id: "novo", name: "Criar novo" }, { id: "existente", name: "Adicionar um existente" }, ...(real() && idDaLista(list) ? [{ id: "lista", name: "Nesta lista" }] : [])]} />
          {tab === "lista" ? <NestaLista listaId={idDaLista(list)!} filtro={match} antes={aposGravar} /> : tab === "novo" ? <div>{group("Popular", POPULAR)}{group("Todos", ALL)}{[...POPULAR, ...ALL].some((k) => match(FIELD_TYPES[k].name)) ? null : <p className="px-2 py-3 text-muted">Nenhum tipo de campo com “{q}”.</p>}</div> : (
            <div className="flex flex-col gap-3">
              <section aria-label="Campos personalizados">
                <h3 className="pb-1 text-xs font-medium text-faint">Campos personalizados</h3>
                {existing.map((f) => <div key={f.id} className="flex min-h-9 items-center gap-2"><Checkbox label={f.name} checked={mine.includes(f.id)} onChange={(v) => app.setSetup(list, { fields: v ? [...mine, f.id] : mine.filter((x) => x !== f.id) })} /><span className="ml-auto"><FieldIcon kind={f.kind} field={f} /></span><IconButton icon={Trash2} label={`Excluir campo ${f.name} de vez`} size={14} onClick={() => setApagar(f)} /></div>)}
                {existing.length ? null : <p className="text-muted">Nenhum campo com esse nome.</p>}
              </section>
              {columns.length ? <section aria-label="Colunas da tarefa" className="border-t border-line pt-2">
                <h3 className="pb-1 text-xs font-medium text-faint">Colunas da tarefa</h3>
                {cols.map(([id, n]) => <div key={id} className="flex min-h-9 items-center"><Checkbox label={n} checked={visible.includes(id)} onChange={(v) => onColumns(v ? [...visible, id] : visible.filter((x) => x !== id))} /></div>)}
                {excluidas.map(([id, n]) => <div key={id} className="flex min-h-9 items-center justify-between gap-2"><span className="text-muted">{n} (excluído)</span><Button size="sm" variant="ghost" onClick={() => onRestaurar?.(id)}>Restaurar</Button></div>)}
              </section> : null}
            </div>
          )}
        </div>
      )}
    </Dialog>
    </>
  );
}

const cell = "h-7 w-full min-w-28 rounded-md border border-transparent bg-transparent px-1.5 hover:border-line-strong focus:border-line-strong max-md:h-10";

/** Valor de um campo personalizado numa tarefa, editável conforme o tipo. */
export function FieldValue({ field, task }: { field: CustomField; task: Task }) {
  const app = useApp();
  const toast = useToast();
  const [pick, setPick] = useState(false);
  const value = app.values[task.id]?.[field.id] ?? "";
  const set = (v: string) => app.setValue(task.id, field.id, v);
  const label = `${field.name} de ${task.title}`;
  const many = value ? value.split("\n") : [];
  const input = (type: string, extra?: string) => <input type={type} aria-label={label} value={value} placeholder="—" onChange={(e) => set(e.target.value)} className={cn(cell, extra)} />;
  const corDaEscolhida = value ? field.coresDasOpcoes?.[value] : undefined;
  const select = (options: string[]) => <select aria-label={label} value={value} onChange={(e) => set(e.target.value)} className={cell} style={corDaEscolhida ? estiloPreenchido(corDaEscolhida, field.efeitosDasOpcoes?.[value]) : undefined}><option value="" className="bg-raised text-ink">—</option>{options.map((o) => <option key={o} className="bg-raised text-ink">{o}</option>)}</select>;
  const children = app.childrenOf(task.id);
  const done = children.filter((s) => s.status === "publicado").length;

  switch (field.kind) {
    case "number": return input("number", "tabular-nums");
    case "money": return <span className="flex items-center gap-1"><span aria-hidden className="text-xs text-faint">R$</span>{input("number", "tabular-nums")}</span>;
    case "date": return input("date");
    case "email": return input("email");
    case "site": return input("url");
    case "phone": return input("tel");
    case "dropdown": return select(field.options);
    case "relation": case "tasks": return select(app.tasks.filter((t) => t.id !== task.id).map((t) => t.title));
    case "checkbox": return <Checkbox label={label} hideLabel checked={value === "sim"} onChange={(v) => set(v ? "sim" : "")} />;
    case "labels": case "people": {
      const options = field.kind === "people" ? PEOPLE : field.options;
      return (
        <>
          <button type="button" aria-label={`${label}: ${many.join(", ") || "vazio"}`} onClick={() => setPick(true)} className={cn(cell, "flex items-center gap-1 text-left")}>{many.length ? many.map((m) => (field.coresDasOpcoes?.[m] ? <span key={m} className="inline-flex h-5 items-center whitespace-nowrap rounded-full px-2 text-xs font-medium" style={estiloPreenchido(field.coresDasOpcoes[m], field.efeitosDasOpcoes?.[m])}>{m}</span> : <Badge key={m}>{m}</Badge>)) : <span className="text-faint">—</span>}</button>
          <Dialog open={pick} onClose={() => setPick(false)} title={field.name} footer={<Button variant="primary" onClick={() => setPick(false)}>Concluir</Button>}>
            {options.map((o) => <div key={o} className="flex min-h-9 items-center"><Checkbox label={o} checked={many.includes(o)} onChange={(v) => set((v ? [...many, o] : many.filter((x) => x !== o)).join("\n"))} /></div>)}
          </Dialog>
        </>
      );
    }
    case "rating": return <span role="group" aria-label={label} className="flex">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} de 5`} aria-pressed={Number(value) === n} onClick={() => set(Number(value) === n ? "" : String(n))} className="flex size-6 items-center justify-center rounded max-md:size-9"><Star size={15} aria-hidden style={{ color: "var(--ic-amber)" }} fill={n <= Number(value) ? "currentColor" : "none"} /></button>)}</span>;
    case "voting": return <Button size="sm" variant="ghost" icon={ThumbsUp} aria-pressed={value === "1"} aria-label={`Votar: ${label}`} onClick={() => set(value ? "" : "1")}>{value ? 1 : 0}</Button>;
    case "progress": return <span className="flex items-center gap-2"><input type="range" min={0} max={100} step={5} aria-label={label} value={value || 0} onChange={(e) => set(e.target.value)} className="w-24 accent-[var(--action)]" /><span className="w-9 text-xs tabular-nums text-muted">{value || 0}%</span></span>;
    case "progressAuto": return <span className="block w-28"><Progress value={children.length ? Math.round((done / children.length) * 100) : 0} label={label} /></span>;
    case "rollup": return <span className="tabular-nums">{children.length}</span>;
    case "aggregate": return <span className="tabular-nums">{done}</span>;
    case "formula": return <ValorFormula field={field} task={task} />;
    case "button": return <Button size="sm" aria-label={label} onClick={() => toast(real() ? "Este botão ainda não executa nenhuma ação." : `Ação de exemplo executada em ${task.title}.`)}>Executar</Button>;
    case "signature": return value ? <button type="button" aria-label={`Remover assinatura: ${label}`} onClick={() => set("")} className="italic">{value}</button> : <Button size="sm" variant="ghost" icon={PenLine} aria-label={`Assinar: ${label}`} onClick={() => set(ME)}>Assinar</Button>;
    case "files": return <label className="flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action"><Paperclip size={13} aria-hidden />{many.length ? `${many.length} arquivo(s)` : "Anexar"}<input type="file" multiple aria-label={label} className="sr-only" onChange={(e) => set(Array.from(e.target.files ?? []).map((f) => f.name).join("\n"))} /></label>;
    default: return input("text");
  }
}
