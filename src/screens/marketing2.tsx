"use client";

import { DeleteButton } from "@/components/blocks";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { brl, clientOf, CLIENTS, dm, nf, series } from "@/lib/example";
import { Badge, ClientTag, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Dialog } from "@/components/ui/dialog";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Check, Confirm, DeleteAction, FormDialog, Grid, NeedClient, Table, Toolbar } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { copyText } from "./cliente";
import { bioSeed, exampleLeads, type BioEvents, type BioOrigin, type BioPage, type QuizLead } from "@/lib/bio";
import { download, toCsv } from "@/lib/files";
import { Download } from "lucide-react";
import { reportOf, type FormDoc } from "@/lib/forms";
import { liveOnly, useEvents, useForms, useSubmissions } from "./formularios-dados";
import { touch, useStored } from "@/lib/store";
import { real } from "@/lib/dados-reais";
import { FunilMapa } from "./funil-mapa";
import { CardDeAvaliacao, NovaVarredura } from "./gmn-extra";
import { FUNIL_MODELO, type DadosFunil, type TipoNo } from "@/dominio/funil";
import { Segmented } from "@/components/ui/tabs";
import { avaliacoesDoGoogle, bioVazia, enderecoDaBio, gradeDoGoogle, numerosDaBio, perfisDoGoogle, termoDoGoogle } from "@/lib/dados-marketing";

const ClientBar = ({ children }: { children?: React.ReactNode }) => <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span>{children}</Toolbar>;

type Prospect = { id: string; name: string; category: string; area: string; gap: string; score: number; stage: string; phone: string; notes: string };
const STAGES_P = ["A contatar", "Contatado", "Reunião marcada", "Descartado"];
const PROSPECTS = (): Prospect[] => [["Mercadinho Exemplo", "Mercado", "Marco", "Sem fotos", 3.6], ["Pet Shop Modelo", "Pet shop", "Umarizal", "Sem horário", 4.1], ["Oficina Amostra", "Oficina", "Pedreira", "Poucas avaliações", 3.9], ["Restaurante Teste", "Restaurante", "Nazaré", "Sem site", 4.4], ["Salão Demonstração", "Beleza", "Marco", "Sem descrição", 4.2], ["Academia Piloto", "Academia", "Umarizal", "Sem publicações", 3.8]]
  .map(([name, category, area, gap, score], i) => ({ id: `pr${i}`, name: String(name), category: String(category), area: String(area), gap: String(gap), score: Number(score), stage: "A contatar", phone: `(91) 90000-01${String(i).padStart(2, "0")}`, notes: "" }));

function Prospects() {
  const [items, setItems] = useStored("prospeccao", PROSPECTS);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const shown = items.filter((x) => (!category || x.category === category) && (!area || x.area === area) && x.name.toLowerCase().includes(q.toLowerCase()));
  const one = items.find((x) => x.id === open);
  const set = (p: Partial<Prospect>) => setItems(items.map((x) => (x.id === open ? { ...x, ...p } : x)));
  const select = (label: string, value: string, on: (v: string) => void, options: string[], all: string) => <span className="w-44"><Select aria-label={label} value={value} onChange={(e) => on(e.target.value)}><option value="">{all}</option>{options.map((o) => <option key={o}>{o}</option>)}</Select></span>;
  return (
    <Card title="Negócios próximos com perfil fraco (exemplo)" action={<Button size="sm" icon={Plus} onClick={() => setAdding(true)}>Adicionar negócio</Button>}>
      <Toolbar className="mb-2"><Input type="search" aria-label="Buscar negócio" placeholder="Buscar negócio" value={q} onChange={(e) => setQ(e.target.value)} className="!w-52 max-sm:!w-full" />{select("Categoria", category, setCategory, [...new Set(items.map((x) => x.category))], "Todas as categorias")}{select("Bairro", area, setArea, [...new Set(items.map((x) => x.area))], "Todos os bairros")}</Toolbar>
      <Table label="Prospecção" rows={shown} onOpen={(r) => setOpen(r.id)} empty="Nenhum negócio com esses filtros." columns={[{ id: "n", name: "Negócio", render: (r) => r.name, sort: (r) => r.name }, { id: "c", name: "Categoria", render: (r) => r.category }, { id: "b", name: "Bairro", render: (r) => r.area }, { id: "g", name: "Falha no perfil", render: (r) => r.gap }, { id: "s", name: "Nota", align: "right", render: (r) => String(r.score).replace(".", ","), sort: (r) => r.score }, { id: "e", name: "Etapa", render: (r) => r.stage }]} />
      <Dialog open={!!one} onClose={() => setOpen(null)} title={one?.name ?? "Negócio"} footer={<><DeleteAction onConfirm={() => { setItems(items.filter((x) => x.id !== open)); setOpen(null); }}>Excluir da lista</DeleteAction><Button variant="primary" onClick={() => setOpen(null)}>Concluir</Button></>}>
        {one ? <div className="flex flex-col gap-3">
          <p className="text-muted">{one.category}, {one.area}. Nota {String(one.score).replace(".", ",")}. Falha principal: {one.gap.toLowerCase()}.</p>
          <Field label="Telefone">{(p) => <Input {...p} value={one.phone} onChange={(e) => set({ phone: e.target.value })} />}</Field>
          <Field label="Etapa">{(p) => <Select {...p} value={one.stage} onChange={(e) => set({ stage: e.target.value })}>{STAGES_P.map((s) => <option key={s}>{s}</option>)}</Select>}</Field>
          <Field label="Anotações">{(p) => <Textarea {...p} value={one.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
        </div> : null}
      </Dialog>
      <FormDialog open={adding} title="Adicionar negócio" onClose={() => setAdding(false)} initial={{}} fields={[{ key: "name", label: "Nome", required: true }, { key: "category", label: "Categoria" }, { key: "area", label: "Bairro" }, { key: "gap", label: "Falha no perfil" }]} onSave={(v) => setItems([...items, { id: `pr${Date.now()}`, name: v.name, category: v.category || "Outros", area: v.area || "Belém", gap: v.gap || "A conferir", score: 0, stage: "A contatar", phone: "", notes: "" }])} />
    </Card>
  );
}

function Profile({ id }: { id: string }) {
  const toast = useToast();
  const c = clientOf(id)!;
  const [tab, setTab] = useState("perfil");
  const [term, setTerm] = useState(termoDoGoogle(id) ?? c.segment.toLowerCase());
  const [checks, setChecks] = useStored<Record<string, boolean>>(`saude:${id}`, { "Nome, categoria e telefone": true, "Horário atualizado": true, "Fotos deste mês": false, "Descrição com serviços": true, "Avaliações respondidas": false, "Publicação nos últimos 7 dias": true });
  const [replies, setReplies] = useStored<Record<string, string>>(`avaliacoes:${id}`, {});
  const [reply, setReply] = useState<string | null>(null);
  const [data, setData] = useStored<Record<string, string>>(`perfilGoogle:${id}`, { Nome: c.name, Categoria: c.segment, "Endereço": "Travessa de Exemplo, 100, Belém, PA", "Horário": "Seg a sáb, das 8h às 18h", "Descrição": "Descrição de exemplo do negócio." });
  const health = Math.round((Object.values(checks).filter(Boolean).length / Object.keys(checks).length) * 100);
  const size = c.name.length + term.length;
  const grade = gradeDoGoogle(id, term);
  const grid: (number | null)[] = grade?.pontos ?? Array.from({ length: 25 }, (_, i) => { const d = Math.abs((i % 5) - 2) + Math.abs(Math.floor(i / 5) - 2); return Math.min(20, Math.max(1, d * 3 + ((i * size) % 4) - 1)); });
  const tone = (p: number | null) => (p === null ? "bg-bad-bg text-bad" : p <= 3 ? "bg-ok-bg text-ok" : p <= 10 ? "bg-warn-bg text-warn" : "bg-bad-bg text-bad");
  return (
    <div className="flex flex-col gap-3">
      <Tabs label="Seções do Google Meu Negócio" value={tab} onChange={setTab} items={[{ id: "perfil", name: "Perfil e saúde" }, { id: "mapa", name: "Posição no mapa" }, { id: "prospeccao", name: "Prospecção" }]} />
      {tab === "perfil" ? <Grid min="22rem">
        <Card title={`Saúde do perfil: ${health}%`}><Progress value={health} label="Saúde do perfil" /><div className="mt-2 flex flex-col">{Object.entries(checks).map(([k, v]) => <Check key={k} label={k} checked={v} onChange={(x) => setChecks({ ...checks, [k]: x })} />)}</div></Card>
        <Card title="Dados do perfil (exemplo)">
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); toast("Perfil guardado nesta sessão. Nada é enviado ao Google."); }}>
            {Object.entries(data).map(([k, v]) => <Field key={k} label={k}>{(p) => k === "Descrição" ? <Textarea {...p} value={v} onChange={(e) => setData({ ...data, [k]: e.target.value })} /> : <Input {...p} value={v} onChange={(e) => setData({ ...data, [k]: e.target.value })} />}</Field>)}
            <Button type="submit" variant="primary" className="self-start">Salvar perfil</Button>
          </form>
        </Card>
        <Card title="Avaliações recentes"><ul className="divide-y divide-line">{(avaliacoesDoGoogle(id) ?? [["5", "Atendimento ótimo."], ["4", "Gostei, mas demorou um pouco."], ["5", "Voltarei com certeza."]]).map(([n, t]) => <li key={t} className="flex items-center gap-2 py-2"><Badge tone={n === "5" ? "ok" : "warn"}>{n} estrelas</Badge><span className="min-w-0 flex-1">{t}{replies[t] ? <span className="mt-1 block rounded-lg bg-subtle px-2 py-1 text-muted">Resposta: {replies[t]}</span> : null}</span><Button size="sm" onClick={() => setReply(t)}>{replies[t] ? "Editar resposta" : "Responder"}</Button></li>)}</ul></Card>
        <CardDeAvaliacao id={id} />
      </Grid> : null}
      {tab === "mapa" ? <NovaVarredura /> : null}
      {tab === "mapa" ? <Grid min="22rem">
        <Card title="Grade de posição">
          <Field label="Termo buscado">{(p) => <Input {...p} value={term} onChange={(e) => setTerm(e.target.value)} />}</Field>
          <div className="relative mx-auto mt-3 aspect-square w-full max-w-sm rounded-lg border border-line bg-subtle p-3" style={{ backgroundImage: "linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)", backgroundSize: "40px 40px" }}>
            <ol className="grid h-full grid-cols-5 place-items-center">{grid.map((p, i) => <li key={i} title={p === null ? `Ponto ${i + 1}: sem posição` : `Ponto ${i + 1}: ${p}ª posição`} className={cn("flex size-9 items-center justify-center rounded-full border border-current font-semibold tabular-nums", tone(p), i === 12 && "ring-2 ring-action")}><span className="sr-only">Ponto {i + 1}{i === 12 ? ", endereço do negócio" : ""}: posição </span>{p ?? "—"}</li>)}</ol>
          </div>
          <p className="mt-2 text-xs text-muted">Cada círculo é um ponto da cidade. O número é a posição na busca do mapa (exemplo, sem mapa real).</p>
        </Card>
        <Card title="Resumo da grade"><div className="grid grid-cols-2 gap-2"><Stat label="Posição média" value={grade ? (grade.media === null ? "—" : grade.media.toFixed(1).replace(".", ",")) : (grid.reduce<number>((a, b) => a + (b ?? 0), 0) / 25).toFixed(1).replace(".", ",")} /><Stat label="Pontos no top 3" value={grade?.top3 ?? `${grid.filter((p) => p !== null && p <= 3).length} de 25`} /></div><div className="mt-3"><Chart title="Posição média por semana" labels={grade?.semanas ?? ["S1", "S2", "S3", "S4", "S5", "S6"]} series={[{ name: "Posição média (menor é melhor)", values: grade?.medias ?? [11, 10, 9, 9, 7, 6] }]} /></div></Card>
      </Grid> : null}
      {tab === "prospeccao" ? <Prospects /> : null}
      <FormDialog open={reply !== null} title="Responder avaliação" saveLabel="Responder" onClose={() => setReply(null)} initial={{ text: replies[reply ?? ""] ?? "" }} fields={[{ key: "text", label: "Resposta", type: "textarea", required: true }]} onSave={(v) => { setReplies({ ...replies, [reply!]: v.text }); toast("Resposta registrada. Nada é enviado ao Google."); }} />
    </div>
  );
}
function AllProfiles() {
  const app = useApp();
  const rows = perfisDoGoogle() ?? CLIENTS.map((c) => { const n = c.name.length; return { id: c.id, name: c.name, health: 50 + ((n * 7) % 45), position: 3 + ((n * 3) % 70) / 10, rating: 4 + (n % 9) / 10, reviews: 20 + ((n * 11) % 90), pending: n % 5 }; });
  return (
    <div className="flex flex-col gap-3">
      <Grid min="11rem"><Stat label="Perfis" value={String(rows.length)} /><Stat label="Saúde média" value={`${Math.round(rows.reduce((a, r) => a + r.health, 0) / Math.max(1, rows.length))}%`} /><Stat label="Avaliações sem resposta" value={String(rows.reduce((a, r) => a + r.pending, 0))} /></Grid>
      <Table label="Perfis de todos os clientes" rows={rows} onOpen={(r) => app.setClient(r.id)} columns={[{ id: "n", name: "Cliente", render: (r) => r.name, sort: (r) => r.name }, { id: "h", name: "Saúde do perfil", align: "right", render: (r) => `${r.health}%`, sort: (r) => r.health }, { id: "p", name: "Posição média", align: "right", render: (r) => r.position.toFixed(1).replace(".", ","), sort: (r) => r.position }, { id: "r", name: "Nota", align: "right", render: (r) => r.rating.toFixed(1).replace(".", ","), sort: (r) => r.rating }, { id: "a", name: "Avaliações", align: "right", render: (r) => r.reviews, sort: (r) => r.reviews }, { id: "s", name: "Sem resposta", align: "right", render: (r) => r.pending, sort: (r) => r.pending }]} />
    </div>
  );
}
export function BusinessScreen() {
  const app = useApp();
  return <div className="flex flex-col gap-3"><ClientBar />{app.client === "all" ? <AllProfiles /> : <Profile key={app.client} id={app.client} />}</div>;
}

function BioForm({ form }: { form: FormDoc }) {
  const app = useApp();
  const [, setForms] = useForms();
  const [subs] = useSubmissions(form);
  const [events] = useEvents(form.id);
  const r = reportOf(form, events, liveOnly(subs));
  const set = (patch: Partial<FormDoc>) => setForms((all) => all.map((f) => (f.id === form.id ? { ...f, ...patch } : f)));
  return (
    <Card title={form.name} action={<Badge tone={form.status === "Publicado" ? "ok" : "neutral"}>{form.status}</Badge>}>
      <div className="flex flex-col gap-2">
        <Switch label="Mostrar na página da bio" checked={form.bio} onChange={(bio) => set({ bio })} />
        <Field label="Texto do botão">{(p) => <Input {...p} value={form.bioLabel} onChange={(e) => set({ bioLabel: e.target.value })} />}</Field>
        {form.bio && form.status !== "Publicado" ? <p className="text-warn">Só aparece na bio depois de publicado.</p> : null}
        <p className="text-muted">{nf(r.views)} visitas, {nf(r.leads)} leads, {nf(r.origins.find((o) => o.label === "Biolytics")?.value ?? 0)} visitas pela bio</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="primary" onClick={() => app.navigate("formularios", form.id)}>Editar formulário</Button><Button size="sm" onClick={() => app.navigate("formularios", `${form.id}|relatorio`)}>Relatório</Button></div>
      </div>
    </Card>
  );
}
/** Os formulários do cliente, ligados à página da bio. */
function BioForms({ id }: { id: string }) {
  const app = useApp();
  const [forms] = useForms();
  const mine = forms.filter((f) => f.client === id);
  return (
    <div className="flex flex-col gap-3">
      <Button variant="primary" icon={Plus} className="self-start" onClick={() => app.navigate("formularios", `novo|${id}`)}>Novo formulário para este cliente</Button>
      {mine.length ? <Grid min="18rem">{mine.map((f) => <BioForm key={f.id} form={f} />)}</Grid> : <Card><EmptyState title="Sem formulários" text="Crie um formulário e ligue à bio deste cliente." /></Card>}
    </div>
  );
}

function BioReport({ id, page }: { id: string; page: BioPage }) {
  const toast = useToast();
  const [leads] = useStored<QuizLead[]>(`quiz:${id}`, () => (real() ? [] : exampleLeads()));
  const [events] = useStored<BioEvents>(`bio-eventos:${id}`, { visits: 0, clicks: {} });
  const live = leads.filter((l) => !l.id.startsWith("ex")).length;
  const origins: BioOrigin[] = ["Instagram", "Link direto", "Anúncios"];
  const numeros = numerosDaBio(id);
  const visits = numeros?.visitas ?? 1840 + events.visits;
  const clicks = page.links.map((l, i) => ({ label: l.title, value: numeros ? numeros.porLink(l, i) : Math.round(520 / (i + 1)) + (events.clicks[l.title] ?? 0) }));
  const exportCsv = () => { download(`quiz-leads-${id}.csv`, toCsv([["Data", "Origem", ...page.questions.map((q) => q.text)], ...leads.map((l) => [dm(l.date), l.origin, ...page.questions.map((_, i) => l.answers[i] ?? "")])]), "text/csv;charset=utf-8"); toast("Arquivo CSV gerado."); };
  return (
    <div className="flex flex-col gap-3">
      <Grid min="10rem"><Stat label="Visitas" value={nf(visits)} /><Stat label="Cliques" value={nf(numeros?.cliques ?? clicks.reduce((a, c) => a + c.value, 0))} /><Stat label="Quiz concluído" value={nf(numeros?.quiz ?? 212 + live)} /><Stat label="Leads" value={nf(leads.length)} /></Grid>
      <Grid min="22rem">
        <Card title="Origem das visitas"><HBars rows={numeros?.origens ?? origins.map((o, i) => ({ label: o, value: Math.round(1840 * [0.62, 0.2, 0.18][i]) + leads.filter((l) => l.origin === o && !l.id.startsWith("ex")).length }))} /></Card>
        <Card title="Cliques por link"><HBars rows={clicks} /></Card>
        {page.questions.filter((q) => q.options).map((q) => { const i = page.questions.indexOf(q); return <Card key={q.text} title={`Respostas: ${q.text}`}><HBars rows={q.options.split("\n").filter(Boolean).map((o) => ({ label: o, value: leads.filter((l) => l.answers[i] === o).length }))} /></Card>; })}
      </Grid>
      <Toolbar><h3 className="text-base font-semibold">Leads do quiz</h3><Button icon={Download} className="ml-auto" onClick={exportCsv}>Exportar CSV</Button></Toolbar>
      <Table label="Leads do quiz" rows={leads} empty="Nenhum lead ainda." columns={[{ id: "d", name: "Data", render: (l) => dm(l.date), sort: (l) => l.date }, { id: "o", name: "Origem", render: (l) => l.origin, sort: (l) => l.origin }, ...page.questions.map((q, i) => ({ id: `q${i}`, name: q.text, render: (l: QuizLead) => l.answers[i] ?? "—" }))]} />
    </div>
  );
}

function Bio({ id }: { id: string }) {
  const app = useApp();
  const toast = useToast();
  const c = clientOf(id)!;
  const [tab, setTab] = useState("visao");
  const [page, setPage] = useStored<BioPage>(`bio:${id}`, () => (real() ? bioVazia() : bioSeed(c.name)));
  const numeros = numerosDaBio(id);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const { links, questions } = page;
  const setLinks = (next: BioPage["links"]) => setPage({ ...page, links: next });
  const setQuestions = (next: BioPage["questions"]) => setPage({ ...page, questions: next });
  const move = (i: number, d: number) => { const l = [...links]; [l[i], l[i + d]] = [l[i + d], l[i]]; setLinks(l); };
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><Button icon={ExternalLink} onClick={() => { if (!real()) { app.navigate("link/bio", id); return; } const url = enderecoDaBio(id); if (url) window.open(url, "_blank", "noopener"); }}>Abrir página da bio</Button><Button icon={Copy} onClick={() => { const url = real() ? enderecoDaBio(id) : `https://exemplo.com.br/bio/${id}`; if (url) copyText(url, toast); }}>Copiar link</Button><span className="text-xs text-faint">As mudanças aparecem na hora na página pública.</span></Toolbar>
      <Tabs label="Seções do Biolytics" value={tab} onChange={setTab} items={[{ id: "visao", name: "Visão geral" }, { id: "bio", name: "Link da bio" }, { id: "quiz", name: "Quiz do WhatsApp" }, { id: "formularios", name: "Formulários" }, { id: "relatorio", name: "Relatório" }]} />
      {tab === "visao" ? <><Grid min="11rem"><Stat label="Visitas" value={nf(numeros?.visitas ?? 1840)} delta={numeros ? undefined : "12% acima"} good /><Stat label="Cliques" value={nf(numeros?.cliques ?? 930)} /><Stat label="Quiz concluído" value={numeros ? nf(numeros.quiz) : "212"} delta={numeros ? undefined : "5% acima"} good /><Stat label="Conversas no WhatsApp" value={numeros ? nf(numeros.quiz) : "164"} /></Grid>
        <Grid min="24rem"><Card title="Visitas por dia"><Chart title="Visitas por dia" labels={numeros?.dias ?? Array.from({ length: 25 }, (_, i) => `${i + 1}/12`)} series={[{ name: "Visitas", values: numeros?.porDia ?? series(c.name.length, 25, 70) }]} /></Card><Card title="Cliques por link"><HBars rows={links.map((l, i) => ({ label: l.title, value: numeros ? numeros.porLink(l, i) : Math.round(520 / (i + 1)) }))} /></Card></Grid></> : null}
      {tab === "bio" ? <Card title="Links da página" className="max-w-2xl">
        <ul className="flex flex-col gap-2">{links.map((l, i) => (
          <li key={i} className="flex flex-col gap-1.5 rounded-lg border border-line p-2">
            <div className="flex items-center gap-1"><Input aria-label={`Título do link ${i + 1}`} value={l.title} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} /><IconButton icon={ArrowUp} label="Subir" disabled={i === 0} onClick={() => move(i, -1)} /><IconButton icon={ArrowDown} label="Descer" disabled={i === links.length - 1} onClick={() => move(i, 1)} /><DeleteButton label={`Remover ${l.title}`} onConfirm={() => setLinks(links.filter((_, j) => j !== i))} /></div>
            {i === 0 ? <p className="text-xs text-faint">O primeiro link abre o quiz do WhatsApp.</p> : <Input type="url" aria-label={`Endereço do link ${i + 1}`} placeholder="https://" value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />}
          </li>
        ))}</ul>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { setLinks([...links, { title: title.trim(), url: url.trim() }]); setTitle(""); setUrl(""); } }}><Input aria-label="Novo link" placeholder="Título do novo link" value={title} onChange={(e) => setTitle(e.target.value)} className="!w-auto min-w-40 flex-1" /><Input aria-label="Endereço do novo link" type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} className="!w-auto min-w-40 flex-1" /><Button type="submit" icon={Plus}>Adicionar</Button></form>
      </Card> : null}
      {tab === "formularios" ? <BioForms id={id} /> : null}
      {tab === "relatorio" ? <BioReport id={id} page={page} /> : null}
      {tab === "quiz" ? <Card title="Perguntas do quiz" className="max-w-2xl">
        <ol className="flex flex-col gap-3">{questions.map((q, i) => <li key={i} className="flex flex-col gap-2 rounded-lg border border-line p-2"><div className="flex items-center gap-2"><span className="w-5 text-right text-muted">{i + 1}.</span><Input aria-label={`Pergunta ${i + 1}`} value={q.text} onChange={(e) => setQuestions(questions.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} /><DeleteButton label={`Remover pergunta ${i + 1}`} onConfirm={() => setQuestions(questions.filter((_, j) => j !== i))} /></div><Textarea aria-label={`Respostas da pergunta ${i + 1}`} rows={3} placeholder="Uma resposta por linha. Vazio: a pessoa escreve." value={q.options} onChange={(e) => setQuestions(questions.map((x, j) => (j === i ? { ...x, options: e.target.value } : x)))} /></li>)}</ol>
        <Button icon={Plus} className="mt-3" onClick={() => setQuestions([...questions, { text: "Nova pergunta", options: "" }])}>Adicionar pergunta</Button>
        <div className="mt-3"><Field label="Número do WhatsApp que recebe" hint="Com DDD.">{(p) => <Input {...p} type="tel" value={page.phone} onChange={(e) => setPage({ ...page, phone: e.target.value })} />}</Field></div>
        <div className="mt-3"><Button icon={Copy} onClick={() => { const url = real() ? enderecoDaBio(id) : `https://exemplo.com.br/quiz/${id}`; if (url) copyText(url, toast); }}>Copiar link do quiz</Button> <Button icon={ExternalLink} onClick={() => { if (!real()) { app.navigate("link/quiz", id); return; } const url = enderecoDaBio(id); if (url) window.open(url, "_blank", "noopener"); }}>Abrir o quiz</Button></div>
        <div className="mt-3"><Field label="Mensagem final enviada ao WhatsApp">{(p) => <Textarea {...p} value={page.final} onChange={(e) => setPage({ ...page, final: e.target.value })} />}</Field></div>
      </Card> : null}
    </div>
  );
}
export function BiolyticsScreen() {
  return <div className="flex flex-col gap-3"><ClientBar /><NeedClient>{(id) => <Bio key={id} id={id} />}</NeedClient></div>;
}

export type Stage = { id: number; name: string; people: number; cost: number; revenue: number; kind?: "lead" | "venda" };
export const FUNNELS = [
  { id: "f1", name: "Captação pelo WhatsApp", client: "horizonte", stages: [["Anúncio visto", 24000, 1200, 0], ["Clique", 960, 0, 0], ["Conversa", 310, 180, 0], ["Orçamento", 92, 0, 0], ["Venda", 21, 0, 8400]] },
  { id: "f2", name: "Matrículas de janeiro", client: "bemviver", stages: [["Visita à página", 3100, 1800, 0], ["Cadastro", 420, 0, 0], ["Avaliação agendada", 118, 250, 0], ["Matrícula", 37, 0, 14060]] },
  { id: "f3", name: "Simulação de economia", client: "solar", stages: [["Anúncio visto", 41000, 2600, 0], ["Simulação", 530, 0, 0], ["Visita técnica", 74, 900, 0], ["Contrato", 9, 0, 126000]] },
].map((f) => ({ ...f, stages: f.stages.map(([name, people, cost, revenue], i) => ({ id: i, name, people, cost, revenue }) as Stage) }));
const totals = (s: Stage[]) => { const cost = s.reduce((a, x) => a + x.cost, 0), revenue = s.reduce((a, x) => a + x.revenue, 0); return { cost, revenue, roas: cost ? revenue / cost : 0, conv: s.length && s[0].people ? (s[s.length - 1].people / s[0].people) * 100 : 0 }; };
const brl2 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dec = (n: number, d = 1) => n.toFixed(d).replace(".", ",");
/** A etapa marcada como lead ou venda; sem marca, vale o nome e a posição. */
const stageOf = (s: Stage[], kind: "lead" | "venda") => s.find((x) => x.kind === kind) ?? (kind === "venda" ? s[s.length - 1] : s.find((x) => /conversa|cadastro|simula|lead|contato/i.test(x.name)) ?? s[Math.min(1, s.length - 1)]);

export function FunnelsScreen() {
  const app = useApp();
  const toast = useToast();
  const [form, setForm] = useState(false);
  const [drop, setDrop] = useState<(typeof FUNNELS)[number] | null>(null);
  const items = FUNNELS;
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Button className="ml-auto" onClick={() => { const id = `modelo-${Date.now()}`; FUNNELS.push({ id, name: "Funil de modelo", client: app.client === "all" ? CLIENTS[0].id : app.client, stages: FUNIL_MODELO.nos.map((n, i) => ({ id: i, name: n.nome, people: [5000, 5000, 600, 420, 168, 50][i], cost: n.custo, revenue: n.tipo === "venda" ? 50 * n.valor : 0 })) }); touch(); toast("Funil criado a partir do modelo."); app.navigate("editor-de-funil", id); }}>Começar de um modelo</Button><Button variant="primary" icon={Plus} onClick={() => setForm(true)}>Novo funil</Button></ClientBar>
      <Table label="Funis" rows={items.filter((f) => app.client === "all" || f.client === app.client)} onOpen={(f) => app.navigate("editor-de-funil", f.id)} empty="Nenhum funil para este cliente."
        columns={[{ id: "n", name: "Funil", render: (f) => f.name, sort: (f) => f.name }, { id: "c", name: "Cliente", render: (f) => <ClientTag id={f.client} /> }, { id: "e", name: "Etapas", align: "right", render: (f) => f.stages.length }, { id: "v", name: "Conversão total", align: "right", render: (f) => `${dec(totals(f.stages).conv, 2)}%` }, { id: "cu", name: "Custo", align: "right", render: (f) => brl(totals(f.stages).cost) }, { id: "r", name: "Receita", align: "right", render: (f) => brl(totals(f.stages).revenue) }, { id: "ro", name: "ROAS", align: "right", render: (f) => `${dec(totals(f.stages).roas)}x`, sort: (f) => totals(f.stages).roas }, { id: "x", name: "Ações", align: "right", render: (f) => <IconButton icon={Trash2} label={`Excluir ${f.name}`} onClick={() => setDrop(f)} /> }]} />
      <Confirm open={!!drop} title="Excluir funil" text={`Excluir “${drop?.name ?? ""}”?`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => { FUNNELS.splice(FUNNELS.indexOf(drop!), 1); touch(); }} />
      <FormDialog open={form} title="Novo funil" onClose={() => setForm(false)} initial={{}} fields={[{ key: "name", label: "Nome", required: true }, { key: "client", label: "Cliente", type: "select", options: CLIENTS.map((c) => c.name) }]} onSave={(v) => { const id = `f${Date.now()}`; FUNNELS.push({ id, name: v.name, client: CLIENTS.find((c) => c.name === v.client)!.id, stages: [{ id: 0, name: "Entrada", people: 0, cost: 0, revenue: 0 }] }); touch(); toast("Funil de exemplo criado."); app.navigate("editor-de-funil", id); }} />
    </div>
  );
}

const emMapa = (stages: Stage[]): DadosFunil => ({
  nos: stages.map((s, i) => ({ id: `n${s.id}`, tipo: (i === 0 ? "trafego" : s.revenue || s.kind === "venda" ? "venda" : /conversa|whats/i.test(s.name) ? "whatsapp" : /cadastro|simula|formul/i.test(s.name) ? "formulario" : i === 1 ? "pagina" : "outro") as TipoNo, nome: s.name, x: i * 280, y: 120, visitantes: i === 0 ? s.people : 0, custo: s.cost, valor: s.revenue && s.people ? Math.round(s.revenue / s.people) : 0 })),
  ligacoes: stages.slice(1).map((s, i) => ({ id: `l${s.id}`, de: `n${stages[i].id}`, para: `n${s.id}`, taxa: stages[i].people ? Math.min(100, Math.round((s.people / stages[i].people) * 1000) / 10) : 0 })),
});

export function FunnelEditor() {
  const app = useApp();
  const toast = useToast();
  const found = FUNNELS.find((f) => f.id === app.param) ?? FUNNELS[0];
  const funnel = found ?? { id: "", name: "", client: "", stages: [{ id: 0, name: "Entrada", people: 0, cost: 0, revenue: 0 }] };
  const [rename, setRename] = useState(false);
  const [modo, setModo] = useState("etapas");
  const [stages, setStages] = useState(funnel.stages);
  const [at, setAt] = useState(0);
  const [loaded, setLoaded] = useState(funnel.id);
  if (loaded !== funnel.id) { setLoaded(funnel.id); setStages(funnel.stages); setAt(0); }
  const t = totals(stages), s = stages[Math.min(at, stages.length - 1)];
  const set = (p: Partial<Stage>) => setStages(stages.map((x) => (x.id === s.id ? { ...x, ...p } : x)));
  const swap = (d: number) => { const i = stages.indexOf(s), l = [...stages]; [l[i], l[i + d]] = [l[i + d], l[i]]; setStages(l); setAt(i + d); };
  const num = (label: string, key: "people" | "cost" | "revenue") => <Field label={label}>{(p) => <Input {...p} type="number" min={0} value={s[key]} onChange={(e) => set({ [key]: Number(e.target.value) })} />}</Field>;
  if (!found) return <Card><EmptyState title="Nenhum funil" text="Crie o primeiro funil." action={<Button onClick={() => app.navigate("funis")}>Ir para Funis</Button>} /></Card>;
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-72 max-sm:w-full"><Select aria-label="Funil aberto" value={funnel.id} onChange={(e) => app.navigate("editor-de-funil", e.target.value)}>{FUNNELS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></span><ClientTag id={funnel.client} /><IconButton icon={Pencil} label="Renomear funil" onClick={() => setRename(true)} /><Button className="ml-auto" onClick={() => app.navigate("funis")}>Todos os funis</Button><Button variant="primary" onClick={() => { funnel.stages = stages; touch(); toast("Funil guardado nesta sessão."); }}>Salvar</Button></Toolbar>
      <span><Segmented label="Modo de ver o funil" value={modo} onChange={setModo} items={[{ id: "etapas", name: "Etapas" }, { id: "mapa", name: "Mapa (ligações)" }]} /></span>
      {modo === "mapa" ? <FunilMapa key={funnel.id} id={funnel.id} inicial={funnel.id.startsWith("modelo") ? FUNIL_MODELO : emMapa(stages)} /> : null}
      <div className={modo === "mapa" ? "hidden" : "contents"}>
      <FormDialog open={rename} title="Renomear funil" onClose={() => setRename(false)} initial={{ name: funnel.name }} fields={[{ key: "name", label: "Nome", required: true }]} onSave={(v) => { funnel.name = v.name; touch(); }} />
      <Grid min="11rem"><Stat label="Conversão total" value={`${dec(t.conv, 2)}%`} /><Stat label="Custo" value={brl(t.cost)} /><Stat label="Receita" value={brl(t.revenue)} /><Stat label="ROAS" value={t.cost ? `${dec(t.roas)}x` : "—"} /><Stat label="Custo por lead" value={stageOf(stages, "lead")?.people ? brl2(t.cost / stageOf(stages, "lead")!.people) : "—"} /><Stat label="Custo por venda" value={stageOf(stages, "venda")?.people ? brl2(t.cost / stageOf(stages, "venda")!.people) : "—"} /></Grid>
      <ol aria-label="Etapas do funil" className="flex items-stretch gap-0 overflow-x-auto rounded-xl border border-line bg-surface p-3 max-md:flex-col">
        {stages.map((x, i) => (
          <li key={x.id} className="flex items-center max-md:flex-col">
            {i > 0 ? <span className="flex w-16 shrink-0 flex-col items-center text-xs text-muted max-md:h-10 max-md:justify-center"><span className="font-semibold text-ink">{stages[i - 1].people ? dec((x.people / stages[i - 1].people) * 100) : "0"}%</span><span aria-hidden className="h-px w-full bg-line-strong max-md:hidden" /></span> : null}
            <button type="button" aria-pressed={s.id === x.id} onClick={() => setAt(i)} className={cn("flex w-44 shrink-0 flex-col rounded-lg border p-2.5 text-left max-md:w-full", s.id === x.id ? "border-action bg-tint" : "border-line hover:bg-hover")}>
              <span className="truncate font-semibold">{x.name}</span><span className="text-xl font-semibold tabular-nums">{nf(x.people)}</span><span className="text-xs text-muted">{x.cost ? `custo ${brl(x.cost)}` : x.revenue ? `receita ${brl(x.revenue)}` : "pessoas"}</span>
            </button>
          </li>
        ))}
        <li className="flex items-center pl-3 max-md:pt-3"><Button icon={Plus} onClick={() => { setStages([...stages, { id: Date.now(), name: "Nova etapa", people: 0, cost: 0, revenue: 0 }]); setAt(stages.length); }}>Etapa</Button></li>
      </ol>
      <Card title={`Etapa: ${s.name}`} className="max-w-3xl" action={<><IconButton icon={ArrowLeft} label="Mover etapa para antes" disabled={stages.indexOf(s) === 0} onClick={() => swap(-1)} /><IconButton icon={ArrowRight} label="Mover etapa para depois" disabled={stages.indexOf(s) === stages.length - 1} onClick={() => swap(1)} /><DeleteAction size="sm" disabled={stages.length < 2} onConfirm={() => { setStages(stages.filter((x) => x.id !== s.id)); setAt(0); }}>Excluir etapa</DeleteAction></>}>
        <div className="grid gap-3 sm:grid-cols-5"><Field label="Conta como">{(p) => <Select {...p} value={stageOf(stages, "lead")?.id === s.id ? "lead" : stageOf(stages, "venda")?.id === s.id ? "venda" : ""} onChange={(e) => { const kind = e.target.value as "lead" | "venda" | ""; setStages(stages.map((x) => (x.id === s.id ? { ...x, kind: kind || undefined } : kind && x.kind === kind ? { ...x, kind: undefined } : x))); }}><option value="">Etapa comum</option><option value="lead">Lead</option><option value="venda">Venda</option></Select>}</Field><Field label="Nome">{(p) => <Input {...p} value={s.name} onChange={(e) => set({ name: e.target.value })} />}</Field>{num("Pessoas", "people")}{num("Custo (R$)", "cost")}{num("Receita (R$)", "revenue")}</div>
      </Card>
      {stages.length === 0 ? <EmptyState title="Sem etapas" text="Adicione a primeira etapa." /> : null}
      </div>
    </div>
  );
}
