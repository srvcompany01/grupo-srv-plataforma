"use client";

import { DeleteButton } from "@/components/blocks";
import { Map as MapIcon, Palette, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { brl, clientOf, nf } from "@/lib/example";
import { DEFAULT_RATES, journeyTemplate, type Journey } from "@/lib/journey";
import { estrategiaEmBranco } from "@/lib/dados-estrategia";
import { real, soltar } from "@/lib/dados-reais";
import { read, useStored } from "@/lib/store";
import { Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { IconTile, type TileColor } from "@/components/ui/icon-tile";
import { ICONS, IconGrid } from "@/components/ui/icon-choice";
import { Popover } from "@/components/ui/menu";
import { Card } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { JourneyMapView } from "./jornada";

/* ---------- Dados ---------- */
const COLORS: [TileColor, string][] = [["blue", "Azul"], ["indigo", "Índigo"], ["violet", "Violeta"], ["pink", "Rosa"], ["red", "Vermelho"], ["orange", "Laranja"], ["amber", "Amarelo"], ["brown", "Marrom"], ["green", "Verde"], ["teal", "Turquesa"]];

type Head = { title: string; icon: string; color: TileColor };
type Item = { id: string; text: string; icon: string; stage: string };
type Persona = { id: string; name: string; icon: string; color: TileColor; fields: Record<string, string> };
type Lists = "pains" | "desires" | "objections";
export interface StrategyData {
  head: Record<string, Partial<Head>>;
  personas: Persona[];
  pains: Item[]; desires: Item[]; objections: Item[];
  text: Record<string, string>;
  traits: number[];
  colors: string[];
  map: Journey;
}
const PERSONA_FIELDS = ["Quem é", "Onde está", "O que busca", "Como decide"];
const TRAITS: [string, string][] = [["Formal", "Descontraído"], ["Sério", "Divertido"], ["Clássico", "Moderno"], ["Discreto", "Ousado"]];
const ARCHETYPES = ["Inocente", "Explorador", "Sábio", "Herói", "Fora da lei", "Mago", "Cara comum", "Amante", "Bobo da corte", "Cuidador", "Criador", "Governante"];

const item = (id: string, text: string, icon: string, stage: string): Item => ({ id, text, icon, stage });
const seed = (client: string): StrategyData => {
  const c = clientOf(client);
  if (real()) return estrategiaEmBranco(c?.color);
  return {
    head: {},
    personas: [{ id: "p1", name: "Cliente ideal (exemplo)", icon: "pessoas", color: "violet", fields: { "Quem é": `Moradores de Belém que procuram ${c?.segment.toLowerCase() ?? "o serviço"} perto de casa. (exemplo)`, "Onde está": "Instagram e busca no Google. (exemplo)" } }],
    pains: [item("d1", "Tem medo de pagar caro e não gostar", "triste", "consideracao")],
    desires: [item("s1", "Quer confiança e resposta rápida", "feliz", "acao")],
    objections: [item("o1", "“Vou pensar e depois eu volto”", "duvida", "acao")],
    text: {
      promessa: "Atendimento próximo, sem enrolação. (exemplo)", tom: "Direto e acolhedor. (exemplo)",
      forcas: "Equipe experiente. (exemplo)", ticket: client === "horizonte" ? "1900" : "",
    },
    traits: [65, 45, 60, 40],
    colors: [c?.color ?? "#d9246d", "#1c1d22", "#f8f8f9"],
    map: journeyTemplate(),
  };
};

const TRACKED = ["empatia:pensa", "empatia:ve", "empatia:ouve", "empatia:fala", "publico", "necessidade", "categoria", "beneficio", "alternativa", "promessa", "diferenciais", "tom",
  "porque", "como", "oque", "proposito", "missao", "visao", "valores", "arquetipo", "forcas", "fraquezas", "oportunidades", "ameacas", "meta", "ticket", "ofertas"];
const fillOf = (d: StrategyData) => {
  const done = [...TRACKED.map((k) => !!d.text[k]?.trim()), ...PERSONA_FIELDS.map((f) => !!d.personas[0]?.fields[f]?.trim()), ...(["pains", "desires", "objections"] as Lists[]).map((k) => d[k].length > 0)];
  return Math.round((done.filter(Boolean).length / done.length) * 100);
};
export const strategyFill = (id: string) => fillOf(read(`estrategia:${id}`, () => seed(id)));

type Api = { d: StrategyData; set: (patch: Partial<StrategyData>) => void; text: (key: string) => string; write: (key: string, value: string) => void };

/* ---------- Peças personalizáveis ---------- */
function IconChoice({ icon, color, label, onChange, size = 26 }: { icon: string; color: TileColor; label: string; onChange: (icon: string, color: TileColor) => void; size?: number }) {
  const Current = (ICONS[icon] ?? ICONS.alvo)[0];
  return (
    <Popover label={label} className="w-72 p-2" trigger={(p) => <button type="button" {...p} aria-label={label} title={label} className="flex shrink-0 rounded-lg p-0.5 hover:bg-hover"><IconTile icon={Current} color={color} size={size} /></button>}>
      {() => (
        <div className="flex flex-col gap-2">
          <IconGrid icon={icon} onChange={(id) => onChange(id, color)} />
          <div role="group" aria-label="Cor" className="flex flex-wrap gap-1.5 border-t border-line pt-2">{COLORS.map(([id, name]) => <button key={id} type="button" aria-label={name} title={name} aria-pressed={id === color} onClick={() => onChange(icon, id)} className={cn("size-6 rounded-full", id === color && "ring-2 ring-action ring-offset-2 ring-offset-[var(--raised)]")} style={{ background: `var(--tile-${id})` }} />)}</div>
        </div>
      )}
    </Popover>
  );
}

/** Cartão com ícone, cor e título editáveis. */
function Block({ api, id, title, icon, color, children, className, action }: { api: Api; id: string; title: string; icon: string; color: TileColor; children: ReactNode; className?: string; action?: ReactNode }) {
  const head: Head = { title, icon, color, ...api.d.head[id] };
  const change = (patch: Partial<Head>) => api.set({ head: { ...api.d.head, [id]: { ...api.d.head[id], ...patch } } });
  return (
    <section aria-label={head.title || title} className={cn("min-w-0 rounded-xl border border-line bg-surface", className)}>
      <header className="flex min-h-11 items-center gap-2 border-b border-line px-2">
        <IconChoice icon={head.icon} color={head.color} label={`Trocar ícone e cor de ${head.title || title}`} onChange={(i, c) => change({ icon: i, color: c })} />
        <input aria-label={`Título do bloco ${title}`} value={head.title} onChange={(e) => change({ title: e.target.value })} placeholder={title} className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1 py-1 font-semibold hover:border-line-strong focus:border-line-strong max-md:text-[16px]" />
        {action}
        <Pencil size={13} aria-hidden className="shrink-0 text-faint" />
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}

const Area = ({ api, k, label, rows = 3, placeholder = "Escreva aqui" }: { api: Api; k: string; label: string; rows?: number; placeholder?: string }) => (
  <Textarea aria-label={label} rows={rows} value={api.text(k)} placeholder={placeholder} onChange={(e) => api.write(k, e.target.value)} />
);

function Items({ api, list, add }: { api: Api; list: Lists; add: string }) {
  const [value, setValue] = useState("");
  const items = api.d[list];
  const icon = list === "pains" ? "triste" : list === "desires" ? "feliz" : "duvida";
  const color: TileColor = list === "pains" ? "red" : list === "desires" ? "green" : "amber";
  const change = (id: string, patch: Partial<Item>) => api.set({ [list]: items.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  return (
    <div className="flex flex-col gap-2">
      {items.map((x, i) => (
        <div key={x.id} className="flex flex-col gap-1.5 rounded-lg border border-line p-2">
          <div className="flex items-start gap-1.5">
            <IconChoice icon={x.icon} color={color} label={`Ícone do item ${i + 1}`} onChange={(n) => change(x.id, { icon: n })} />
            <Textarea aria-label={`Texto do item ${i + 1}`} rows={2} className="!min-h-0" value={x.text} onChange={(e) => change(x.id, { text: e.target.value })} />
            <IconButton icon={Trash2} label={`Excluir item ${i + 1}`} size={14} onClick={() => api.set({ [list]: items.filter((y) => y.id !== x.id) })} />
          </div>
          <label className="flex items-center gap-2 text-xs text-faint">Na jornada<span className="flex-1"><Select aria-label={`Etapa da jornada do item ${i + 1}`} value={api.d.map.stages.some((s) => s.id === x.stage) ? x.stage : ""} onChange={(e) => change(x.id, { stage: e.target.value })}><option value="">Sem etapa</option>{api.d.map.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></span></label>
        </div>
      ))}
      {!items.length ? <p className="text-muted">Nada anotado ainda.</p> : null}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (value.trim()) { api.set({ [list]: [...items, item(`${list}-${Date.now()}`, value.trim(), icon, api.d.map.stages.find((s) => s.id === "consideracao")?.id ?? api.d.map.stages[0].id)] }); setValue(""); } }}>
        <Input aria-label={add} placeholder={add} value={value} onChange={(e) => setValue(e.target.value)} /><Button type="submit" icon={Plus}>Adicionar</Button>
      </form>
    </div>
  );
}

/* ---------- Seções do estudo ---------- */
function Audience({ api }: { api: Api }) {
  const { personas } = api.d;
  const change = (id: string, patch: Partial<Persona>) => api.set({ personas: personas.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-2">
        {personas.map((p) => (
          <section key={p.id} aria-label={p.name} className="rounded-xl border border-line bg-surface">
            <header className="flex min-h-11 items-center gap-2 border-b border-line px-2">
              <IconChoice icon={p.icon} color={p.color} label={`Trocar ícone e cor de ${p.name}`} onChange={(icon, color) => change(p.id, { icon, color })} />
              <input aria-label="Nome da persona" value={p.name} onChange={(e) => change(p.id, { name: e.target.value })} className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1 py-1 font-semibold hover:border-line-strong focus:border-line-strong max-md:text-[16px]" />
              {personas.length > 1 ? <DeleteButton label={`Excluir ${p.name}`} size={14} onConfirm={() => api.set({ personas: personas.filter((x) => x.id !== p.id) })} /> : null}
            </header>
            <div className="flex flex-col gap-2 p-3">{PERSONA_FIELDS.map((f) => <Field key={f} label={f}>{(a) => <Textarea {...a} rows={2} className="!min-h-0" value={p.fields[f] ?? ""} onChange={(e) => change(p.id, { fields: { ...p.fields, [f]: e.target.value } })} />}</Field>)}</div>
          </section>
        ))}
      </div>
      <Button icon={Plus} className="self-start" onClick={() => api.set({ personas: [...personas, { id: `p${Date.now()}`, name: "Nova persona", icon: "pessoas", color: "blue", fields: {} }] })}>Adicionar persona</Button>
    </div>
  );
}

function Pains({ api }: { api: Api }) {
  return (
    <div className="grid items-start gap-3 lg:grid-cols-3">
      <Block api={api} id="dores" title="Dores" icon="triste" color="red"><Items api={api} list="pains" add="Nova dor" /></Block>
      <Block api={api} id="desejos" title="Desejos" icon="feliz" color="green"><Items api={api} list="desires" add="Novo desejo" /></Block>
      <Block api={api} id="objecoes" title="Objeções" icon="duvida" color="amber"><Items api={api} list="objections" add="Nova objeção" /></Block>
    </div>
  );
}

function Empathy({ api, goPains }: { api: Api; goPains: () => void }) {
  const quads: [string, string, string, TileColor][] = [["pensa", "O que pensa e sente", "mente", "violet"], ["ve", "O que vê", "olho", "blue"], ["ouve", "O que ouve", "ouvido", "teal"], ["fala", "O que fala e faz", "fala", "pink"]];
  const linked = (items: Item[]) => <><ul className="list-disc pl-5">{items.map((x) => <li key={x.id}>{x.text}</li>)}</ul><Button size="sm" variant="ghost" className="mt-2" onClick={goPains}>Editar em Dores e desejos</Button></>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {quads.map(([k, title, icon, color]) => <Block key={k} api={api} id={`empatia-${k}`} title={title} icon={icon} color={color}><Area api={api} k={`empatia:${k}`} label={title} rows={4} /></Block>)}
      <Block api={api} id="empatia-dores" title="Dores" icon="triste" color="red">{linked(api.d.pains)}</Block>
      <Block api={api} id="empatia-ganhos" title="Ganhos" icon="trofeu" color="green">{linked(api.d.desires)}</Block>
    </div>
  );
}

function Positioning({ api, client }: { api: Api; client: string }) {
  const parts: [string, string, string][] = [["publico", "Para quem", "o público"], ["necessidade", "Que precisa de", "uma necessidade"], ["categoria", "A marca é", "o tipo de negócio"], ["beneficio", "Que entrega", "o principal benefício"], ["alternativa", "Diferente de", "a alternativa"]];
  const v = (k: string, hint: string) => (api.text(k).trim() ? <strong>{api.text(k).trim()}</strong> : <span className="text-faint">[{hint}]</span>);
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Block api={api} id="frase" title="Frase de posicionamento" icon="bandeira" color="pink" className="lg:col-span-2">
        <p className="mb-3 rounded-lg bg-subtle p-3 text-base leading-7">Para {v("publico", parts[0][2])} que precisa de {v("necessidade", parts[1][2])}, a {clientOf(client)?.name} é {v("categoria", parts[2][2])} que entrega {v("beneficio", parts[3][2])}, diferente de {v("alternativa", parts[4][2])}.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{parts.map(([k, label]) => <Field key={k} label={label}>{(a) => <Textarea {...a} rows={2} className="!min-h-0" value={api.text(k)} onChange={(e) => api.write(k, e.target.value)} />}</Field>)}</div>
      </Block>
      <Block api={api} id="promessa" title="Promessa" icon="raio" color="orange"><Area api={api} k="promessa" label="Promessa" /></Block>
      <Block api={api} id="diferenciais" title="Diferenciais" icon="joia" color="indigo"><Area api={api} k="diferenciais" label="Diferenciais" /></Block>
    </div>
  );
}

function Golden({ api }: { api: Api }) {
  const rings: [string, string, string, string, TileColor][] = [["porque", "Por quê", "A razão de a marca existir", "coracao", "pink"], ["como", "Como", "O jeito de fazer que a diferencia", "bussola", "indigo"], ["oque", "O quê", "O que ela vende", "carrinho", "teal"]];
  return (
    <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div role="img" aria-label="Golden Circle: por quê no centro, como no meio e o quê por fora" className="mx-auto flex aspect-square w-full max-w-[22rem] items-end justify-center rounded-full border-2 border-[var(--tile-teal)] bg-surface">
        <div className="relative flex size-full items-center justify-center">
          <span className="absolute top-[6%] font-semibold">O quê</span>
          <div className="relative flex size-[68%] items-center justify-center rounded-full border-2 border-[var(--tile-indigo)] bg-subtle">
            <span className="absolute top-[8%] font-semibold">Como</span>
            <div className="flex size-[50%] items-center justify-center rounded-full bg-action text-center font-semibold text-white">Por quê</div>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3">{rings.map(([k, title, hint, icon, color]) => <Block key={k} api={api} id={`golden-${k}`} title={title} icon={icon} color={color}><Area api={api} k={k} label={title} rows={2} placeholder={hint} /></Block>)}</div>
    </div>
  );
}

function Brand({ api }: { api: Api }) {
  const texts: [string, string, string, TileColor][] = [["proposito", "Propósito", "coracao", "pink"], ["missao", "Missão", "alvo", "red"], ["visao", "Visão", "olho", "blue"], ["valores", "Valores", "joia", "violet"]];
  return (
    <div className="grid items-start gap-3 md:grid-cols-2">
      {texts.map(([k, title, icon, color]) => <Block key={k} api={api} id={`marca-${k}`} title={title} icon={icon} color={color}><Area api={api} k={k} label={title} /></Block>)}
      <Block api={api} id="marca-personalidade" title="Personalidade" icon="brilho" color="orange">
        <Field label="Arquétipo">{(a) => <Select {...a} value={api.text("arquetipo")} onChange={(e) => api.write("arquetipo", e.target.value)}><option value="">Escolher arquétipo</option>{ARCHETYPES.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
        <div className="mt-3 flex flex-col gap-2">{TRAITS.map(([a, b], i) => <label key={a} className="grid grid-cols-[5.5rem_minmax(0,1fr)_6.5rem] items-center gap-2 text-xs text-muted"><span>{a}</span><input type="range" min={0} max={100} aria-label={`Entre ${a} e ${b}`} value={api.d.traits[i]} onChange={(e) => api.set({ traits: api.d.traits.map((t, j) => (j === i ? Number(e.target.value) : t)) })} className="w-full accent-[var(--action)]" /><span className="text-right">{b}</span></label>)}</div>
      </Block>
      <Block api={api} id="marca-voz" title="Voz e visual" icon="megafone" color="teal">
        <div className="flex flex-col gap-2">
          {[["tom", "Tom de voz"], ["usar", "Palavras para usar"], ["evitar", "Palavras para evitar"]].map(([k, l]) => <Field key={k} label={l}>{(a) => <Textarea {...a} rows={2} className="!min-h-0" value={api.text(k)} onChange={(e) => api.write(k, e.target.value)} />}</Field>)}
          <div><p className="mb-1 flex items-center gap-1 text-xs font-medium text-muted"><Palette size={13} aria-hidden />Cores da marca</p><div className="flex gap-2">{api.d.colors.map((c, i) => <input key={i} type="color" aria-label={`Cor da marca ${i + 1}`} value={c} onChange={(e) => api.set({ colors: api.d.colors.map((x, j) => (j === i ? e.target.value : x)) })} className="h-9 w-14 cursor-pointer rounded border border-line-strong bg-surface" />)}</div></div>
        </div>
      </Block>
    </div>
  );
}

function Swot({ api }: { api: Api }) {
  const quads: [string, string, string, TileColor][] = [["forcas", "Forças", "escudo", "green"], ["fraquezas", "Fraquezas", "triste", "red"], ["oportunidades", "Oportunidades", "alta", "blue"], ["ameacas", "Ameaças", "raio", "orange"]];
  return <div className="grid gap-3 md:grid-cols-2">{quads.map(([k, title, icon, color]) => <Block key={k} api={api} id={`swot-${k}`} title={title} icon={icon} color={color}><Area api={api} k={k} label={title} rows={5} /></Block>)}</div>;
}

/** Conta de trás para frente: da meta de receita até quantas pessoas precisam descobrir a marca. */
function revenueOf(d: StrategyData) {
  const num = (v: string | number | undefined, fallback: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : fallback; };
  const stages = d.map.stages;
  const meta = num(d.text.meta, 0), ticket = num(d.text.ticket, 0);
  const rate = (i: number) => Math.min(100, num(stages[i].rate, DEFAULT_RATES[stages[i].id] ?? 10)) / 100;
  const found = stages.findIndex((s) => s.id === "acao");
  const saleAt = found >= 0 ? found : Math.max(0, stages.length - 2);
  const sales = meta && ticket ? Math.ceil(meta / ticket) : 0;
  const counts = stages.map(() => 0);
  counts[saleAt] = sales;
  for (let i = saleAt; i > 0; i--) counts[i - 1] = Math.ceil(counts[i] / rate(i));
  for (let i = saleAt + 1; i < stages.length; i++) counts[i] = Math.round(counts[i - 1] * rate(i));
  const leads = counts[Math.max(0, saleAt - 1)];
  const invest = leads * num(d.text.cpl, 12);
  return { sales, saleAt, counts, invest, roas: invest ? meta / invest : 0 };
}
const UNITS: Record<string, string> = { descoberta: "pessoas alcançadas", atracao: "interessados", consideracao: "contatos", acao: "vendas", apologia: "recomendações" };
const unit = (id: string) => UNITS[id] ?? "pessoas";

function Revenue({ api }: { api: Api }) {
  const r = revenueOf(api.d);
  const { map } = api.d;
  const input = (k: string, label: string, placeholder: string) => <Field label={label}>{(a) => <Input {...a} type="number" min={0} inputMode="decimal" value={api.text(k)} placeholder={placeholder} onChange={(e) => api.write(k, e.target.value)} />}</Field>;
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Block api={api} id="receita-meta" title="Meta e oferta" icon="dinheiro" color="green">
        <div className="grid gap-3 sm:grid-cols-2">{input("meta", "Meta mensal (R$)", "Ex.: 30000")}{input("ticket", "Ticket médio (R$)", "Ex.: 1500")}
          {map.stages.slice(1).map((s, i) => <Field key={s.id} label={`${map.stages[i].name} → ${s.name} (%)`}>{(a) => <Input {...a} type="number" min={0} max={100} value={s.rate} placeholder={String(DEFAULT_RATES[s.id] ?? 10)} onChange={(e) => api.set({ map: { ...map, stages: map.stages.map((x) => (x.id === s.id ? { ...x, rate: e.target.value } : x)) } })} />}</Field>)}
          {input("cpl", "Custo por contato (R$)", "12")}
        </div>
        <div className="mt-3"><Field label="Ofertas principais">{(a) => <Textarea {...a} rows={3} value={api.text("ofertas")} onChange={(e) => api.write("ofertas", e.target.value)} />}</Field></div>
        <p className="mt-2 text-xs text-faint">Os percentuais são os mesmos das setas do mapa da jornada. Campo vazio usa o valor de exemplo mostrado nele.</p>
      </Block>
      <Block api={api} id="receita-conta" title="O que precisa acontecer no mês" icon="alta" color="blue">
        {!r.sales ? <p className="text-muted">Preencha a meta mensal e o ticket médio para ver a conta.</p> : (
          <div className="flex flex-col gap-2">
            {map.stages.map((s, i) => <div key={s.id} className="mx-auto flex items-center justify-between gap-2 rounded-lg bg-action px-3 py-2 text-white" style={{ width: `${Math.max(64, 100 - i * 8)}%` }}><span className="truncate">{s.name}</span><strong className="whitespace-nowrap tabular-nums">{nf(r.counts[i])} {unit(s.id)}</strong></div>)}
            <p className="pt-1">Investimento estimado em anúncios: <strong>{brl(r.invest)}</strong>. Retorno esperado: <strong>{r.roas.toFixed(1).replace(".", ",")}x</strong>.</p>
          </div>
        )}
      </Block>
    </div>
  );
}

const GROUPS: [Lists, string, TileColor][] = [["pains", "Dores", "red"], ["desires", "Desejos", "green"], ["objections", "Objeções", "amber"]];

/** O que o estudo de público diz sobre uma etapa. */
function StageStudy({ api, stageId, r }: { api: Api; stageId: string; r: ReturnType<typeof revenueOf> }) {
  const i = api.d.map.stages.findIndex((s) => s.id === stageId);
  const groups = GROUPS.map(([k, label, color]) => ({ label, color, items: api.d[k].filter((x) => x.stage === stageId) })).filter((g) => g.items.length);
  return (
    <div className="flex flex-col gap-2">
      {groups.map((g) => <div key={g.label}><p className="text-xs font-semibold text-muted">{g.label}</p><ul className="mt-1 flex flex-col gap-1">{g.items.map((x) => <li key={x.id} className="flex items-start gap-1.5"><IconTile icon={(ICONS[x.icon] ?? ICONS.alvo)[0]} color={g.color} size={18} /><span className="min-w-0">{x.text}</span></li>)}</ul></div>)}
      {!groups.length ? <p className="text-faint">Nada marcado nesta etapa.</p> : null}
      {r.sales && i >= 0 ? <p className="border-t border-line pt-1.5 text-muted">Meta: <strong className="text-ink">{nf(r.counts[i])}</strong> {unit(stageId)}</p> : null}
    </div>
  );
}

/** O estudo organizado pelas etapas da jornada. */
function Bridge({ api }: { api: Api }) {
  const r = revenueOf(api.d);
  const impression = api.d.map.rows.find((x) => x.kind === "circulo");
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {api.d.map.stages.map((s) => (
        <Card key={s.id} title={s.name}>
          {impression?.text[s.id] ? <p className="mb-2 font-semibold">“{impression.text[s.id]}”</p> : null}
          <StageStudy api={api} stageId={s.id} r={r} />
        </Card>
      ))}
    </div>
  );
}

const SECTIONS = [["publico", "Público"], ["dores", "Dores e desejos"], ["empatia", "Mapa de empatia"], ["posicionamento", "Posicionamento"], ["golden", "Golden Circle"], ["marca", "Marca"], ["swot", "SWOT"], ["receita", "Engenharia de receita"], ["ligacao", "Ligação com a jornada"]];

export function Strategy({ client }: { client: string }) {
  const toast = useToast();
  const [d, setData] = useStored<StrategyData>(`estrategia:${client}`, () => seed(client));
  const [main, setMain] = useStored(`estrategiaAba:${client}`, "jornada");
  const [tab, setTab] = useState("publico");
  const set = (patch: Partial<StrategyData>) => setData((c) => ({ ...c, ...patch }));
  const api: Api = { d, set, text: (k) => d.text[k] ?? "", write: (k, v) => setData((c) => ({ ...c, text: { ...c.text, [k]: v } })) };
  const pct = fillOf(d);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
        <div className="min-w-48 flex-1"><p className="font-semibold">{pct}% do estudo preenchido</p><Progress value={pct} label="Estratégia preenchida" /></div>
        <span className="text-xs text-faint">Salvo automaticamente</span>
        <Button variant="primary" onClick={() => { soltar(`estrategia:${client}`); toast(real() ? "Estratégia salva." : "Estratégia salva nesta sessão."); }}>Salvar estratégia</Button>
      </div>
      <Tabs label="Estratégia" value={main} onChange={setMain} items={[{ id: "jornada", name: "Jornada de compra", icon: MapIcon, color: "teal" }, { id: "estudo", name: "Público e posicionamento", icon: Users, color: "violet" }]} />
      {main === "jornada" ? (
        <JourneyMapView map={d.map} onChange={(map) => set({ map })} study={(id) => <StageStudy api={api} stageId={id} r={revenueOf(d)} />} />
      ) : (
        <>
          <Tabs label="Partes do estudo" value={tab} onChange={setTab} items={SECTIONS.map(([id, name]) => ({ id, name }))} />
          {tab === "publico" ? <Audience api={api} /> : null}
          {tab === "dores" ? <Pains api={api} /> : null}
          {tab === "empatia" ? <Empathy api={api} goPains={() => setTab("dores")} /> : null}
          {tab === "posicionamento" ? <Positioning api={api} client={client} /> : null}
          {tab === "golden" ? <Golden api={api} /> : null}
          {tab === "marca" ? <Brand api={api} /> : null}
          {tab === "swot" ? <Swot api={api} /> : null}
          {tab === "receita" ? <Revenue api={api} /> : null}
          {tab === "ligacao" ? <Bridge api={api} /> : null}
        </>
      )}
    </div>
  );
}
