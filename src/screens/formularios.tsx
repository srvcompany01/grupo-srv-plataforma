"use client";

import { DeleteButton } from "@/components/blocks";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BarChart3, Copy, CopyPlus, ExternalLink, GripVertical, Monitor, PencilLine, Play, Plus, Smartphone, Trash2,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { clientOf, CLIENTS, dm, nf, PEOPLE, TODAY } from "@/lib/example";
import { block, BLOCKS, defaultTheme, inputs, item, reportOf, step, TEMPLATES, uid, type Block, type BlockType, type FieldType, type FormDoc, type FormTheme, type Item, type Step } from "@/lib/forms";
import { real } from "@/lib/dados-reais";
import { FormRunner, FormView } from "@/components/forms/FormView";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, SearchInput, Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useStored } from "@/lib/store";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Confirm, Grid, Toolbar } from "@/components/blocks";
import { copyText } from "./cliente";
import { Answers, Report } from "./formulario-relatorio";
import { linkOf, liveOnly, routeOf, useEvents, useForms, useSubmissions } from "./formularios-dados";
import { BotaoCor } from "@/components/ui/seletor-cor";
import { Incompletos, RegrasDoFormulario } from "./formulario-extra";

const ownerName = (id: string) => clientOf(id)?.name ?? "Grupo SRV (interno)";

/* ---------- Lista ---------- */
function FormCard({ form, onDuplicate, onDrop, arquivado, onArquivar, onAtivar }: { form: FormDoc; onDuplicate: () => void; onDrop: () => void; arquivado: boolean; onArquivar: () => void; onAtivar: (v: boolean) => void }) {
  const app = useApp();
  const toast = useToast();
  const [subs] = useSubmissions(form);
  const [events] = useEvents(form.id);
  const r = reportOf(form, events, liveOnly(subs));
  return (
    <article aria-label={form.name} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <button type="button" aria-label={`Editar ${form.name}`} onClick={() => app.navigate("formularios", form.id)} className="flex h-24 items-end justify-between p-3 text-left text-white" style={{ background: `linear-gradient(135deg, ${form.theme.color}, #1c1d22 140%)` }}>
        <span className="text-base font-semibold leading-tight">{form.name}</span><PencilLine size={16} aria-hidden />
      </button>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1.5"><Badge tone={form.status === "Publicado" ? "ok" : "neutral"}>{form.status}</Badge>{form.bio && form.client ? <Badge tone="tint">No Biolytics</Badge> : null}<span className="ml-auto text-xs text-faint">{dm(form.updated)}</span></div>
        <p className="text-muted">{ownerName(form.client)}, {form.steps.length} {form.steps.length === 1 ? "etapa" : "etapas"}</p>
        <dl className="grid grid-cols-3 gap-1 border-y border-line py-2 text-center">{[["Visitas", nf(r.views)], ["Leads", nf(r.leads)], ["Conversão", `${Math.round(r.rate)}%`]].map(([k, v]) => <div key={k}><dt className="text-xs text-faint">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>
        <div className="flex items-center gap-1"><Switch label={form.status === "Publicado" ? "Ativo" : "Inativo"} checked={form.status === "Publicado"} onChange={onAtivar} /><Button size="sm" variant="ghost" className="ml-auto" onClick={onArquivar}>{arquivado ? "Desarquivar" : "Arquivar"}</Button></div>
        <div className="mt-auto flex items-center gap-1">
          <Button size="sm" variant="primary" onClick={() => app.navigate("formularios", form.id)}>Editar</Button>
          <Button size="sm" icon={BarChart3} onClick={() => app.navigate("formularios", `${form.id}|relatorio`)}>Relatório</Button>
          <IconButton icon={Copy} label={`Copiar link de ${form.name}`} className="ml-auto" onClick={() => copyText(linkOf(form), toast)} />
          <IconButton icon={CopyPlus} label={`Duplicar ${form.name}`} onClick={onDuplicate} />
          <IconButton icon={Trash2} label={`Excluir ${form.name}`} onClick={onDrop} />
        </div>
      </div>
    </article>
  );
}

function CreateForm({ open, onClose, client }: { open: boolean; onClose: () => void; client: string }) {
  const app = useApp();
  const [forms, setForms] = useForms();
  const [name, setName] = useState("");
  const [owner, setOwner] = useState(client);
  const [template, setTemplate] = useState("captacao");
  const [tried, setTried] = useState(false);
  const create = () => {
    if (!name.trim()) { setTried(true); return; }
    const id = uid("form");
    setForms([{ id, name: name.trim(), client: owner, status: "Rascunho", updated: TODAY, steps: TEMPLATES.find((t) => t.id === template)!.make(), theme: defaultTheme(clientOf(owner)?.color), thanks: "Recebemos suas respostas. Vamos falar com você em breve.", pixel: "", gtag: "", utm: true, bio: false, bioLabel: name.trim(), lead: { task: false, list: "Funil comercial", owner: "Bruno Exemplo" }, base: 0 }, ...forms]);
    app.navigate("formularios", id);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Novo formulário" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={create}>Criar e construir</Button></>}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <Field label="Nome do formulário" error={tried && !name.trim() ? "Dê um nome ao formulário." : undefined}>{(p) => <Input {...p} autoFocus value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Para quem">{(p) => <Select {...p} value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">Grupo SRV (interno)</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <fieldset><legend className="mb-1 text-xs font-medium text-muted">Começar com</legend><div className="flex flex-col gap-2">{TEMPLATES.map((t) => <label key={t.id} className={cn("flex cursor-pointer items-start gap-2 rounded-lg border p-2", template === t.id ? "border-action bg-tint" : "border-line")}><input type="radio" name="modelo" checked={template === t.id} onChange={() => setTemplate(t.id)} className="mt-1 accent-[var(--action)]" /><span><strong className="block">{t.name}</strong><span className="text-muted">{t.hint}</span></span></label>)}</div></fieldset>
        <button type="submit" className="sr-only" tabIndex={-1}>Criar e construir</button>
      </form>
    </Dialog>
  );
}

function List({ creating }: { creating: string | null }) {
  const app = useApp();
  const toast = useToast();
  const [forms, setForms] = useForms();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(creating !== null);
  const [drop, setDrop] = useState<FormDoc | null>(null);
  const [status, setStatus] = useState("todos");
  const [arquivados, setArquivados] = useStored<string[]>("formularios:arquivados", []);
  const shown = forms.filter((f) => (app.client === "all" || f.client === app.client) && f.name.toLowerCase().includes(q.toLowerCase()) && (status === "arquivados" ? arquivados.includes(f.id) : !arquivados.includes(f.id) && (status === "todos" || (status === "ativos") === (f.status === "Publicado"))));
  const duplicate = (f: FormDoc) => { setForms([{ ...structuredClone(f), id: uid("form"), name: `${f.name} (cópia)`, status: "Rascunho", bio: false, base: 0, updated: TODAY }, ...forms]); toast("Formulário duplicado como rascunho."); };
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><SearchInput aria-label="Buscar formulário" placeholder="Buscar formulário" className="w-56 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} /><Select aria-label="Filtrar por status" value={status} onChange={(e) => setStatus(e.target.value)} className="!w-44"><option value="todos">Todos os status</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="arquivados">Arquivados</option></Select><span className="text-xs text-muted">{shown.length} de {forms.length} · {forms.filter((f) => f.status === "Publicado").length} ativos</span><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setOpen(true)}>Novo formulário</Button></Toolbar>
      {!shown.length ? <Card><EmptyState title="Nenhum formulário" text="Crie o primeiro formulário ou mude o cliente." action={<Button variant="primary" onClick={() => setOpen(true)}>Novo formulário</Button>} /></Card> : null}
      <Grid min="17rem">{shown.map((f) => <FormCard key={f.id} form={f} onDuplicate={() => duplicate(f)} onDrop={() => setDrop(f)} arquivado={arquivados.includes(f.id)} onArquivar={() => { const esta = arquivados.includes(f.id); setArquivados(esta ? arquivados.filter((x) => x !== f.id) : [...arquivados, f.id]); toast(esta ? "Formulário desarquivado." : "Formulário arquivado."); }} onAtivar={(v) => setForms(forms.map((x) => (x.id === f.id ? { ...x, status: v ? "Publicado" : "Rascunho" } : x)))} />)}</Grid>
      {open ? <CreateForm open onClose={() => setOpen(false)} client={creating || (app.client === "all" ? "" : app.client)} /> : null}
      <Confirm open={!!drop} title="Excluir formulário" text={`Excluir “${drop?.name ?? ""}” e as respostas? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => setForms(forms.filter((f) => f.id !== drop?.id))} />
    </div>
  );
}

/* ---------- Propriedades do bloco ---------- */
const readImage = (file: File | undefined, done: (url: string) => void) => { if (!file) return; const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(file); };
const Upload = ({ label, onPick }: { label: string; onPick: (url: string) => void }) => <label className="inline-flex min-h-8 cursor-pointer items-center justify-center rounded-lg border border-line-strong bg-surface px-3 text-xs font-medium hover:bg-hover focus-within:outline-2 focus-within:outline-action">{label}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { readImage(e.target.files?.[0], onPick); e.target.value = ""; }} /></label>;

const ITEM_NAMES: Partial<Record<BlockType, string>> = { escolha: "Opção", multipla: "Opção", depoimentos: "Depoimento", carrossel: "Slide", faixa: "Frase", beneficios: "Benefício", faq: "Pergunta", carregando: "Mensagem", resultado: "Faixa de resultado" };

function ItemsEditor({ b, steps, onChange }: { b: Block; steps: Step[]; onChange: (items: Item[]) => void }) {
  const name = ITEM_NAMES[b.type]!;
  const set = (id: string, patch: Partial<Item>) => onChange(b.items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => { const l = [...b.items]; [l[i], l[i + d]] = [l[i + d], l[i]]; onChange(l); };
  return (
    <div className="flex flex-col gap-2">
      {b.items.map((x, i) => (
        <div key={x.id} className="flex flex-col gap-1.5 rounded-lg border border-line p-2">
          <div className="flex items-center gap-1">
            {["escolha", "multipla", "beneficios"].includes(b.type) ? <Input aria-label={`Emoji da ${name} ${i + 1}`} value={x.emoji} onChange={(e) => set(x.id, { emoji: e.target.value })} placeholder="🙂" className="!w-12 text-center" /> : null}
            <Input aria-label={`${name} ${i + 1}`} value={x.title} onChange={(e) => set(x.id, { title: e.target.value })} />
          </div>
          {b.type === "depoimentos" || b.type === "faq" || b.type === "resultado" ? <Textarea aria-label={`Texto de ${name} ${i + 1}`} rows={2} className="!min-h-0" value={x.text} onChange={(e) => set(x.id, { text: e.target.value })} /> : null}
          {b.type === "escolha" || b.type === "multipla" ? (
            <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-1.5">
              <label className="text-xs text-faint">Pontos<Input type="number" aria-label={`Pontos da opção ${i + 1}`} value={x.points} onChange={(e) => set(x.id, { points: Number(e.target.value) })} /></label>
              {b.type === "escolha" ? <label className="text-xs text-faint">Depois desta resposta<Select aria-label={`Destino da opção ${i + 1}`} value={x.go} onChange={(e) => set(x.id, { go: e.target.value })}><option value="">Próxima etapa</option>{steps.map((s, k) => <option key={s.id} value={s.id}>Ir para {k + 1}. {s.name}</option>)}</Select></label> : null}
            </div>
          ) : null}
          {b.type === "resultado" ? <label className="text-xs text-faint">A partir de quantos pontos<Input type="number" aria-label={`Pontuação mínima ${i + 1}`} value={x.points} onChange={(e) => set(x.id, { points: Number(e.target.value) })} /></label> : null}
          {b.type === "depoimentos" ? <label className="text-xs text-faint">Estrelas<Select aria-label={`Estrelas ${i + 1}`} value={x.points} onChange={(e) => set(x.id, { points: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</Select></label> : null}
          <div className="flex items-center gap-0.5">
            {b.type === "carrossel" ? <><Upload label={x.image ? "Trocar imagem" : "Enviar imagem"} onPick={(image) => set(x.id, { image })} />{x.image ? <Button size="sm" variant="ghost" onClick={() => set(x.id, { image: "" })}>Tirar</Button> : null}</> : null}
            <IconButton icon={ArrowUp} label={`Subir ${name} ${i + 1}`} size={14} className="ml-auto" disabled={!i} onClick={() => move(i, -1)} /><IconButton icon={ArrowDown} label={`Descer ${name} ${i + 1}`} size={14} disabled={i === b.items.length - 1} onClick={() => move(i, 1)} /><IconButton icon={Trash2} label={`Excluir ${name} ${i + 1}`} size={14} onClick={() => onChange(b.items.filter((y) => y.id !== x.id))} />
          </div>
        </div>
      ))}
      <Button size="sm" icon={Plus} onClick={() => onChange([...b.items, item(`${name} ${b.items.length + 1}`, b.type === "depoimentos" ? { points: 5 } : {})])}>Adicionar {name.toLowerCase()}</Button>
    </div>
  );
}

function BlockPanel({ b, steps, onChange, onMove, onCopy, onDrop }: { b: Block; steps: Step[]; onChange: (p: Partial<Block>) => void; onMove: (d: number) => void; onCopy: () => void; onDrop: () => void }) {
  const text = (label: string, long?: boolean) => <Field label={label}>{(p) => long ? <Textarea {...p} rows={3} value={b.text} onChange={(e) => onChange({ text: e.target.value })} /> : <Input {...p} value={b.text} onChange={(e) => onChange({ text: e.target.value })} />}</Field>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-0.5"><h3 className="min-w-0 flex-1 truncate font-semibold">{BLOCKS[b.type].name}</h3><IconButton icon={ArrowUp} label="Subir bloco" size={15} onClick={() => onMove(-1)} /><IconButton icon={ArrowDown} label="Descer bloco" size={15} onClick={() => onMove(1)} /><IconButton icon={CopyPlus} label="Duplicar bloco" size={15} onClick={onCopy} /><DeleteButton label="Excluir bloco" size={15} onConfirm={onDrop} /></div>
      {b.type === "titulo" || b.type === "texto" ? text("Texto", true) : null}
      {["escolha", "multipla", "nota"].includes(b.type) ? text("Pergunta", true) : null}
      {["campo", "botao", "depoimentos", "contador", "faq", "carregando", "imagem"].includes(b.type) ? text(b.type === "botao" ? "Texto do botão" : b.type === "campo" ? "Nome do campo" : b.type === "imagem" ? "Descrição da imagem" : "Título") : null}
      {b.type === "campo" ? <><Field label="Tipo de dado">{(p) => <Select {...p} value={b.field} onChange={(e) => onChange({ field: e.target.value as FieldType })}>{[["texto", "Texto"], ["longo", "Texto longo"], ["telefone", "WhatsApp ou telefone"], ["email", "E-mail"], ["numero", "Número"], ["data", "Data"]].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select>}</Field><Field label="Exemplo dentro do campo">{(p) => <Input {...p} value={b.placeholder} onChange={(e) => onChange({ placeholder: e.target.value })} />}</Field></> : null}
      {["escolha", "multipla", "campo", "nota"].includes(b.type) ? <Switch label="Obrigatória" checked={b.required} onChange={(required) => onChange({ required })} /> : null}
      {b.type === "escolha" || b.type === "multipla" ? <Field label="Visual das opções">{(p) => <Select {...p} value={b.layout} onChange={(e) => onChange({ layout: e.target.value as Block["layout"] })}><option value="lista">Lista</option><option value="cartoes">Cartões com emoji</option></Select>}</Field> : null}
      {b.type === "botao" ? <><Field label="Ao clicar">{(p) => <Select {...p} value={b.action} onChange={(e) => onChange({ action: e.target.value as Block["action"] })}><option value="proxima">Ir para a próxima etapa</option><option value="enviar">Enviar o lead e continuar</option><option value="link">Abrir um link</option><option value="whatsapp">Abrir o WhatsApp</option></Select>}</Field>{b.action === "link" || b.action === "whatsapp" ? <Field label={b.action === "link" ? "Endereço do link" : "Número com DDD"}>{(p) => <Input {...p} value={b.url} onChange={(e) => onChange({ url: e.target.value })} />}</Field> : null}</> : null}
      {b.type === "video" ? <Field label="Endereço do vídeo">{(p) => <Input {...p} value={b.url} placeholder="https://youtube.com/..." onChange={(e) => onChange({ url: e.target.value })} />}</Field> : null}
      {b.type === "imagem" ? <div className="flex gap-2"><Upload label={b.image ? "Trocar imagem" : "Enviar imagem"} onPick={(image) => onChange({ image })} />{b.image ? <Button size="sm" variant="ghost" onClick={() => onChange({ image: "" })}>Tirar</Button> : null}</div> : null}
      {b.type === "contador" ? <Field label="Duração em minutos">{(p) => <Input {...p} type="number" min={1} value={Math.round(b.seconds / 60)} onChange={(e) => onChange({ seconds: Math.max(1, Number(e.target.value)) * 60 })} />}</Field> : null}
      {b.type === "carregando" ? <Field label="Duração em segundos">{(p) => <Input {...p} type="number" min={1} max={20} value={b.seconds} onChange={(e) => onChange({ seconds: Math.max(1, Number(e.target.value)) })} />}</Field> : null}
      {ITEM_NAMES[b.type] ? <ItemsEditor b={b} steps={steps} onChange={(items) => onChange({ items })} /> : null}
    </div>
  );
}

/* ---------- Construtor ---------- */
function Build({ form, update }: { form: FormDoc; update: (p: Partial<FormDoc>) => void }) {
  const [at, setAt] = useState(0);
  const [selected, setSelected] = useState("");
  const [palette, setPalette] = useState(false);
  const [device, setDevice] = useState("celular");
  const [side, setSide] = useState("previa");
  const [drag, setDrag] = useState<number | null>(null);
  const index = Math.min(at, form.steps.length - 1);
  const current = form.steps[index];
  const chosen = current.blocks.find((b) => b.id === selected);
  const setSteps = (steps: Step[]) => update({ steps });
  const setStep = (patch: Partial<Step>) => setSteps(form.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const setBlocks = (blocks: Block[]) => setStep({ blocks });
  const moveStep = (from: number, to: number) => { if (to < 0 || to >= form.steps.length) return; const l = [...form.steps]; const [s] = l.splice(from, 1); l.splice(to, 0, s); setSteps(l); setAt(to); };
  const add = (type: BlockType) => { const b = block(type); const i = current.blocks.findIndex((x) => x.id === selected); const l = [...current.blocks]; l.splice(i < 0 ? l.length : i + 1, 0, b); setBlocks(l); setSelected(b.id); setPalette(false); setSide("previa"); };
  const moveBlock = (d: number) => { const i = current.blocks.findIndex((x) => x.id === selected), j = i + d; if (j < 0 || j >= current.blocks.length) return; const l = [...current.blocks]; [l[i], l[j]] = [l[j], l[i]]; setBlocks(l); };
  const groups = [...new Set(Object.values(BLOCKS).map((b) => b.group))];
  const hidden = (name: string) => (side === name ? "" : "max-lg:hidden");
  return (
    <div className="flex flex-col gap-3">
      <div className="lg:hidden"><Segmented label="Área do construtor" value={side} onChange={setSide} items={[{ id: "etapas", name: "Etapas" }, { id: "previa", name: "Prévia" }, { id: "ajustes", name: "Ajustes" }]} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[13rem_minmax(0,1fr)_18rem]">
        <section aria-label="Etapas" className={cn("rounded-xl border border-line bg-surface p-2", hidden("etapas"))}>
          <h2 className="px-1 pb-1 font-semibold">Etapas</h2>
          <ol className="flex flex-col gap-1">{form.steps.map((s, i) => (
            <li key={s.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) moveStep(drag, i); setDrag(null); }}
              className={cn("rounded-lg border", i === index ? "border-action bg-tint" : "border-line")}>
              <button type="button" aria-current={i === index ? "step" : undefined} onClick={() => { setAt(i); setSelected(""); }} className="flex min-h-10 w-full items-center gap-1.5 px-1.5 text-left"><GripVertical size={14} aria-hidden className="shrink-0 cursor-grab text-faint" /><span className="text-xs text-faint">{i + 1}</span><span className="min-w-0 flex-1 truncate font-medium">{s.name}</span></button>
              {i === index ? <div className="flex justify-end gap-0.5 px-1 pb-1"><IconButton icon={ArrowUp} label="Subir etapa" size={14} disabled={!i} onClick={() => moveStep(i, i - 1)} /><IconButton icon={ArrowDown} label="Descer etapa" size={14} disabled={i === form.steps.length - 1} onClick={() => moveStep(i, i + 1)} /><IconButton icon={CopyPlus} label="Duplicar etapa" size={14} onClick={() => { const l = [...form.steps]; l.splice(i + 1, 0, { ...structuredClone(s), id: uid("s"), name: `${s.name} (cópia)`, blocks: s.blocks.map((b) => ({ ...structuredClone(b), id: uid("b") })) }); setSteps(l); setAt(i + 1); }} /><DeleteButton label="Excluir etapa" size={14} disabled={form.steps.length < 2} onConfirm={() => { setSteps(form.steps.filter((x) => x.id !== s.id).map((x) => ({ ...x, blocks: x.blocks.map((b) => ({ ...b, items: b.items.map((o) => (o.go === s.id ? { ...o, go: "" } : o)) })) }))); setAt(Math.max(0, i - 1)); setSelected(""); }} /></div> : null}
            </li>
          ))}</ol>
          <Button size="sm" icon={Plus} className="mt-2 w-full" onClick={() => { setSteps([...form.steps, step(`Etapa ${form.steps.length + 1}`, [])]); setAt(form.steps.length); setSelected(""); }}>Adicionar etapa</Button>
        </section>

        <section aria-label="Prévia" className={cn("min-w-0", hidden("previa"))}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Segmented label="Tamanho da prévia" value={device} onChange={setDevice} items={[{ id: "celular", name: "Celular", icon: Smartphone }, { id: "computador", name: "Computador", icon: Monitor }]} />
            <Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setPalette(true)}>Adicionar bloco</Button>
          </div>
          <div className="rounded-xl border border-line bg-subtle p-3">
            <div className={cn("mx-auto overflow-hidden border border-line-strong shadow-pop", device === "celular" ? "max-w-[23rem] rounded-[28px]" : "max-w-full rounded-xl")}>
              <div style={device === "computador" ? { background: "var(--raised)" } : undefined}>
                <div className={device === "computador" ? "mx-auto max-w-xl" : ""}>
                  <FormView form={form} index={index} answers={{}} score={0} onAnswer={() => {}} onButton={() => {}} selected={selected} onSelect={(id) => setSelected(id)} />
                </div>
              </div>
              {!current.blocks.length ? <p className="bg-surface p-6 text-center text-muted">Etapa vazia. Use “Adicionar bloco”.</p> : null}
            </div>
          </div>
          <p className="mt-1 text-xs text-faint">Clique num bloco da prévia para editar.</p>
        </section>

        <section aria-label="Ajustes" className={cn("rounded-xl border border-line bg-surface p-3 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto", hidden("ajustes"))}>
          {chosen ? <BlockPanel key={chosen.id} b={chosen} steps={form.steps} onChange={(p) => setBlocks(current.blocks.map((b) => (b.id === chosen.id ? { ...b, ...p } : b)))} onMove={moveBlock}
            onCopy={() => { const i = current.blocks.indexOf(chosen); const l = [...current.blocks]; const copy = { ...structuredClone(chosen), id: uid("b") }; l.splice(i + 1, 0, copy); setBlocks(l); setSelected(copy.id); }}
            onDrop={() => { setBlocks(current.blocks.filter((b) => b.id !== chosen.id)); setSelected(""); }} /> : (
            <div className="flex flex-col gap-3">
              <Field label="Nome desta etapa">{(p) => <Input {...p} value={current.name} onChange={(e) => setStep({ name: e.target.value })} />}</Field>
              <p className="text-muted">Blocos desta etapa</p>
              {current.blocks.length ? <ul className="flex flex-col gap-1">{current.blocks.map((b) => <li key={b.id}><button type="button" onClick={() => setSelected(b.id)} className="flex min-h-9 w-full items-center gap-2 rounded-lg border border-line px-2 text-left hover:bg-hover"><strong className="shrink-0">{BLOCKS[b.type].name}</strong><span className="min-w-0 truncate text-muted">{b.text}</span></button></li>)}</ul> : <p className="text-faint">Nenhum bloco.</p>}
            </div>
          )}
          {chosen ? <Button size="sm" variant="ghost" icon={ArrowLeft} className="mt-3" onClick={() => setSelected("")}>Voltar para a etapa</Button> : null}
        </section>
      </div>
      <Dialog open={palette} onClose={() => setPalette(false)} title="Adicionar bloco" variant="wide">
        {groups.map((g) => <section key={g} aria-label={g} className="mb-4"><h3 className="mb-2 font-semibold">{g}</h3><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(Object.keys(BLOCKS) as BlockType[]).filter((t) => BLOCKS[t].group === g).map((t) => <button key={t} type="button" onClick={() => add(t)} className="rounded-lg border border-line p-2 text-left hover:border-action hover:bg-tint"><strong className="block">{BLOCKS[t].name}</strong><span className="text-xs text-muted">{BLOCKS[t].hint}</span></button>)}</div></section>)}
      </Dialog>
    </div>
  );
}

/* ---------- Lógica ---------- */
function Logic({ form, update }: { form: FormDoc; update: (p: Partial<FormDoc>) => void }) {
  const setOption = (blockId: string, id: string, patch: Partial<Item>) => update({ steps: form.steps.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.id === blockId ? { ...b, items: b.items.map((o) => (o.id === id ? { ...o, ...patch } : o)) } : b)) })) });
  const max = form.steps.flatMap((s) => s.blocks).filter((b) => b.type === "escolha" || b.type === "multipla").reduce((a, b) => a + (b.type === "escolha" ? Math.max(0, ...b.items.map((o) => o.points)) : b.items.reduce((x, o) => x + o.points, 0)), 0);
  return (
    <div className="flex max-w-4xl flex-col gap-3">
      <p className="text-muted">Cada resposta pode somar pontos e levar para uma etapa diferente. Pontuação máxima possível: <strong className="text-ink">{max}</strong>.</p>
      <ol className="flex flex-col gap-2">{form.steps.map((s, i) => (
        <li key={s.id}>
          <Card title={`${i + 1}. ${s.name}`}>
            {s.blocks.filter((b) => b.type === "escolha" || b.type === "multipla").map((b) => (
              <div key={b.id} className="mb-2"><p className="mb-1 font-medium">{b.text}</p>
                <ul className="flex flex-col gap-1">{b.items.map((o) => <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_5rem_minmax(0,14rem)] items-center gap-2 max-sm:grid-cols-[minmax(0,1fr)_5rem]"><span className="truncate">{o.emoji} {o.title}</span><Input type="number" aria-label={`Pontos de ${o.title}`} value={o.points} onChange={(e) => setOption(b.id, o.id, { points: Number(e.target.value) })} />{b.type === "escolha" ? <span className="max-sm:col-span-2"><Select aria-label={`Destino de ${o.title}`} value={o.go} onChange={(e) => setOption(b.id, o.id, { go: e.target.value })}><option value="">→ Próxima etapa</option>{form.steps.map((x, k) => <option key={x.id} value={x.id}>→ {k + 1}. {x.name}</option>)}</Select></span> : <span className="text-xs text-faint">soma os marcados</span>}</li>)}</ul>
              </div>
            ))}
            {!s.blocks.some((b) => b.type === "escolha" || b.type === "multipla") ? <p className="flex items-center gap-1 text-muted">Sem decisão aqui: segue <ArrowRight size={13} aria-hidden /> {form.steps[i + 1]?.name ?? "agradecimento"}</p> : null}
          </Card>
        </li>
      ))}</ol>
    </div>
  );
}

/* ---------- Design ---------- */
function Design({ form, update }: { form: FormDoc; update: (p: Partial<FormDoc>) => void }) {
  const [at, setAt] = useState(0);
  const t = form.theme;
  const set = (p: Partial<FormTheme>) => update({ theme: { ...t, ...p } });
  const pick = <K extends keyof FormTheme>(label: string, key: K, options: [string, string][]) => <Field label={label}>{(p) => <Select {...p} value={t[key]} onChange={(e) => set({ [key]: e.target.value })}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select>}</Field>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <Card title="Aparência e animações">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cor principal" hint="Use uma cor escura: o texto do botão é branco.">{(p) => <BotaoCor semEfeito rotulo="Cor principal" cor={t.color} aoMudar={(color) => set({ color })} />}</Field>
          {pick("Fundo", "background", [["claro", "Claro"], ["suave", "Tom suave da cor"], ["escuro", "Escuro"]])}
          {pick("Cantos", "radius", [["reto", "Retos"], ["medio", "Arredondados"], ["redondo", "Pílula"]])}
          {pick("Barra de progresso", "progress", [["barra", "Barra contínua"], ["etapas", "Dividida por etapas"], ["nenhuma", "Sem barra"]])}
          {pick("Animação entre etapas", "animation", [["subir", "Subir"], ["deslizar", "Deslizar"], ["surgir", "Surgir"], ["nenhuma", "Sem animação"]])}
          {pick("Letra", "font", [["padrao", "Padrão"], ["serifa", "Com serifa"]])}
          <div className="flex items-end gap-2"><Upload label={t.logo ? "Trocar logo" : "Enviar logo"} onPick={(logo) => set({ logo })} />{t.logo ? <Button size="sm" variant="ghost" onClick={() => set({ logo: "" })}>Tirar logo</Button> : null}</div>
          <Field label="Mensagem depois do envio">{(p) => <Textarea {...p} value={form.thanks} onChange={(e) => update({ thanks: e.target.value })} />}</Field>
        </div>
      </Card>
      <div className="flex min-w-0 flex-col gap-2">
        <Select aria-label="Etapa da prévia" value={at} onChange={(e) => setAt(Number(e.target.value))}>{form.steps.map((s, i) => <option key={s.id} value={i}>Prévia: {i + 1}. {s.name}</option>)}</Select>
        <div className="overflow-hidden rounded-[28px] border border-line-strong"><FormView key={`${at}-${t.animation}`} form={form} index={Math.min(at, form.steps.length - 1)} answers={{}} score={0} onAnswer={() => {}} onButton={() => {}} /></div>
      </div>
    </div>
  );
}

/* ---------- Compartilhar e rastreamento ---------- */
function Share({ form, update }: { form: FormDoc; update: (p: Partial<FormDoc>) => void }) {
  const app = useApp();
  const toast = useToast();
  const link = (title: string, url: string, route: string, note: string) => (
    <div className="flex flex-col gap-1.5">
      <p className="font-semibold">{title}</p>
      <p className="break-all rounded-lg bg-subtle px-2.5 py-1.5 tabular-nums">{url}</p>
      <div className="flex flex-wrap gap-2"><Button size="sm" icon={Copy} onClick={() => copyText(url, toast)}>Copiar</Button><Button size="sm" icon={ExternalLink} onClick={() => app.navigate("link/formulario", route)}>Abrir</Button></div>
      <p className="text-xs text-faint">{note}</p>
    </div>
  );
  const lists = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
  const embed = `<iframe src="${linkOf(form)}" width="100%" height="720" style="border:0"></iframe>`;
  return (
    <Grid min="20rem">
      {form.status !== "Publicado" ? <p role="note" className="col-span-full rounded-lg bg-warn-bg px-3 py-2 text-warn">Este formulário está em rascunho: os links só funcionam para os visitantes depois de publicar.</p> : null}
      <Card title="Link comum da plataforma">{link("Link direto", linkOf(form), routeOf(form), "Para mandar no WhatsApp, e-mail ou usar em qualquer lugar.")}<div className="mt-3 border-t border-line pt-3">{link("Link para anúncios", linkOf(form, "Anúncios"), routeOf(form, "Anúncios"), "O relatório separa quem veio dos anúncios.")}</div></Card>
      <Card title="Biolytics">
        {!form.client ? <p className="text-muted">O link com o Biolytics é por cliente. Escolha um cliente no alto do construtor para usar.</p> : (
          <div className="flex flex-col gap-3">
            <Switch label="Mostrar na página da bio" checked={form.bio} onChange={(bio) => update({ bio })} />
            <Field label="Texto do botão na bio">{(p) => <Input {...p} value={form.bioLabel} onChange={(e) => update({ bioLabel: e.target.value })} />}</Field>
            {link("Link do Biolytics", linkOf(form, "Biolytics"), routeOf(form, "Biolytics"), "O relatório separa quem veio da bio.")}
            <Button className="self-start" onClick={() => app.navigate("link/bio", form.client)}>Ver a página da bio de {clientOf(form.client)?.name}</Button>
          </div>
        )}
      </Card>
      <Card title="Quando chegar um lead">
        <div className="flex flex-col gap-3">
          <Switch label="Criar uma tarefa na plataforma" checked={form.lead.task} onChange={(task) => update({ lead: { ...form.lead, task } })} />
          {form.lead.task ? <><Field label="Na lista">{(p) => <Select {...p} value={form.lead.list} onChange={(e) => update({ lead: { ...form.lead, list: e.target.value } })}>{lists.map((l) => <option key={l}>{l}</option>)}</Select>}</Field><Field label="Responsável">{(p) => <Select {...p} value={form.lead.owner} onChange={(e) => update({ lead: { ...form.lead, owner: e.target.value } })}>{PEOPLE.map((x) => <option key={x}>{x}</option>)}</Select>}</Field></> : null}
          <p className="text-xs text-faint">As respostas sempre ficam na aba Respostas, completas ou parciais.</p>
        </div>
      </Card>
      <Card title="Colocar dentro de um site">
        <p className="break-all rounded-lg bg-subtle px-2.5 py-1.5 text-xs">{embed}</p>
        <Button size="sm" icon={Copy} className="mt-2" onClick={() => copyText(embed, toast)}>Copiar código</Button>
      </Card>
    </Grid>
  );
}

function Tracking({ form, update }: { form: FormDoc; update: (p: Partial<FormDoc>) => void }) {
  const toast = useToast();
  return (
    <Card title="Rastreamento" className="max-w-2xl">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); toast(real() ? "Guardado só nesta tela. Nenhum código é instalado." : "Guardado nesta sessão. Nenhum código é instalado."); }}>
        <Field label="ID do Pixel da Meta">{(p) => <Input {...p} value={form.pixel} placeholder="Ex.: 000000000000000" onChange={(e) => update({ pixel: e.target.value })} />}</Field>
        <Field label="ID da tag do Google">{(p) => <Input {...p} value={form.gtag} placeholder="Ex.: G-EXEMPLO" onChange={(e) => update({ gtag: e.target.value })} />}</Field>
        <Switch label="Guardar parâmetros UTM junto com a resposta" checked={form.utm} onChange={(utm) => update({ utm })} />
        <p className="text-muted">Eventos que serão enviados: <strong>visualizou</strong> (abriu), <strong>iniciou</strong> (passou da primeira etapa) e <strong>lead</strong> (enviou).</p>
        <Button type="submit" variant="primary" className="self-start">Salvar</Button>
      </form>
    </Card>
  );
}

/* ---------- Tela ---------- */
function Builder({ form, initial }: { form: FormDoc; initial: string }) {
  const app = useApp();
  const toast = useToast();
  const [, setForms] = useForms();
  const [tab, setTab] = useState(initial);
  const [test, setTest] = useState(false);
  const update = (patch: Partial<FormDoc>) => setForms((all) => all.map((f) => (f.id === form.id ? { ...f, ...patch, updated: TODAY } : f)));
  const published = form.status === "Publicado";
  const publish = () => {
    if (!published && !inputs(form).length) { toast("Adicione ao menos uma pergunta ou um campo antes de publicar."); return; }
    update({ status: published ? "Rascunho" : "Publicado" });
    toast(published ? "Formulário voltou para rascunho." : real() ? "Formulário publicado." : "Formulário publicado nesta demonstração.");
  };
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Toolbar>
        <Button variant="ghost" icon={ArrowLeft} onClick={() => app.navigate("formularios")}>Todos os formulários</Button>
        <Input aria-label="Nome do formulário" value={form.name} onChange={(e) => update({ name: e.target.value })} className="!w-72 font-semibold max-sm:!w-full" />
        <span className="w-52"><Select aria-label="Cliente do formulário" value={form.client} onChange={(e) => update({ client: e.target.value, bio: e.target.value ? form.bio : false })}><option value="">Grupo SRV (interno)</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></span>
        <Badge tone={published ? "ok" : "neutral"}>{form.status}</Badge>
        <span className="ml-auto flex flex-wrap gap-2"><Button icon={Play} onClick={() => setTest(true)}>Testar</Button><Button icon={ExternalLink} onClick={() => app.navigate("link/formulario", routeOf(form))}>Ver formulário</Button><Button variant="primary" onClick={publish}>{published ? "Despublicar" : "Publicar"}</Button></span>
      </Toolbar>
      <Tabs label="Seções do formulário" value={tab} onChange={setTab} items={[["construir", "Construir"], ["logica", "Lógica e pontos"], ["regras", "Recebimento e regras"], ["design", "Design"], ["compartilhar", "Compartilhar"], ["rastreamento", "Rastreamento"], ["respostas", "Respostas"], ["incompletos", "Incompletos"], ["relatorio", "Relatório"]].map(([id, name]) => ({ id, name }))} />
      {tab === "construir" ? <Build form={form} update={update} /> : null}
      {tab === "logica" ? <Logic form={form} update={update} /> : null}
      {tab === "design" ? <Design form={form} update={update} /> : null}
      {tab === "compartilhar" ? <Share form={form} update={update} /> : null}
      {tab === "rastreamento" ? <Tracking form={form} update={update} /> : null}
      {tab === "respostas" ? <Answers form={form} /> : null}
      {tab === "relatorio" ? <Report form={form} /> : null}
      {tab === "regras" ? <RegrasDoFormulario form={form} /> : null}
      {tab === "incompletos" ? <Incompletos /> : null}
      <Dialog open={test} onClose={() => setTest(false)} title="Testar formulário (não conta no relatório)">
        <div className="overflow-hidden rounded-2xl border border-line"><FormRunner form={form} onNotice={toast} /></div>
      </Dialog>
    </div>
  );
}

export function FormsScreen() {
  const app = useApp();
  const [forms] = useForms();
  const [head, extra = ""] = app.param.split("|");
  const form = forms.find((f) => f.id === head);
  if (form) return <Builder key={form.id} form={form} initial={extra || "construir"} />;
  return <List creating={head === "novo" ? extra : null} />;
}
