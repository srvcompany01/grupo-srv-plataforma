"use client";

import { DeleteButton } from "@/components/blocks";
import { Download, Copy, Trash2 } from "lucide-react";
import { download } from "@/lib/files";
import { useState } from "react";
import { dm, nf } from "@/lib/example";
import { inputs, ORIGINS, reportOf, type FormDoc, type Submission } from "@/lib/forms";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { Grid, Table, Toolbar } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { copyText } from "./cliente";
import { liveOnly, useEvents, useSubmissions } from "./formularios-dados";

const pct = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;
const csv = (f: FormDoc, list: Submission[]) => {
  const heads = inputs(f).map((b) => b.text);
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return [["Data", "Origem", "Situação", "Pontos", "Resultado", ...heads], ...list.map((s) => [dm(s.date), s.origin, s.complete ? "Completo" : "Parcial", String(s.score), s.result, ...heads.map((h) => s.answers[h] ?? "")])].map((r) => r.map(cell).join(";")).join("\n");
};

export function Report({ form }: { form: FormDoc }) {
  const toast = useToast();
  const [subs] = useSubmissions(form);
  const [events] = useEvents(form.id);
  const r = reportOf(form, events, liveOnly(subs));
  if (!r.views) return <Card><EmptyState title="Ainda sem dados" text="As métricas aparecem quando alguém abrir o formulário. Teste pelo botão “Ver formulário”." /></Card>;
  const ranges = form.steps.flatMap((s) => s.blocks).find((b) => b.type === "resultado")?.items ?? [];
  const choices = inputs(form).filter((b) => b.items.length);
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><p className="text-muted">Visitas anteriores são dados de exemplo. As respostas que você enviar agora entram na conta.</p><Button icon={Copy} className="ml-auto" onClick={() => copyText(csv(form, subs), toast)}>Copiar relatório em CSV</Button></Toolbar>
      <Grid min="10rem"><Stat label="Visitas" value={nf(r.views)} /><Stat label="Iniciaram" value={nf(r.reach[1] ?? r.reach[0] ?? 0)} /><Stat label="Leads completos" value={nf(r.leads)} /><Stat label="Leads parciais" value={nf(r.partial)} /><Stat label="Conversão" value={pct(r.rate)} /><Stat label="Tempo médio" value={r.seconds ? `${r.seconds} s` : "—"} /></Grid>
      <Card title="Funil por etapa: onde as pessoas desistem">
        <ol className="flex flex-col gap-2">{form.steps.map((s, i) => {
          const here = r.reach[i] ?? 0, before = i ? r.reach[i - 1] ?? 0 : here;
          const drop = before ? Math.max(0, 100 - (here / before) * 100) : 0;
          return <li key={s.id} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-2"><span className="truncate">{i + 1}. {s.name}</span><span className="h-5 overflow-hidden rounded bg-subtle"><span className="block h-full bg-action" style={{ width: `${r.reach[0] ? Math.min(100, (here / r.reach[0]) * 100) : 0}%` }} /></span><span className="w-32 text-right text-xs tabular-nums"><strong>{nf(here)}</strong>{i && drop >= 0.5 ? <span className="text-bad"> (−{Math.round(drop)}%)</span> : null}</span></li>;
        })}</ol>
      </Card>
      <Grid min="22rem">
        <Card title="Visitas por dia"><Chart title="Visitas por dia" type="bar" labels={r.days.map((_, i) => `${i + 1}/12`)} series={[{ name: "Visitas", values: r.days }]} /></Card>
        <Card title="De onde vieram"><HBars rows={r.origins} /></Card>
        {ranges.length ? <Card title="Resultados entregues"><HBars rows={ranges.map((x) => ({ label: x.title, value: subs.filter((s) => s.result === x.title).length }))} /></Card> : null}
        {choices.map((b) => <Card key={b.id} title={b.text}><HBars rows={b.items.map((o) => ({ label: o.title, value: subs.filter((s) => (s.answers[b.text] ?? "").split(" | ").includes(o.title)).length }))} /><p className="mt-1 text-xs text-faint">Sobre as {subs.length} respostas da aba Respostas.</p></Card>)}
      </Grid>
    </div>
  );
}

export function Answers({ form }: { form: FormDoc }) {
  const toast = useToast();
  const [subs, setSubs] = useSubmissions(form);
  const [origin, setOrigin] = useState("");
  const [state, setState] = useState("");
  const [open, setOpen] = useState<Submission | null>(null);
  const list = subs.filter((s) => (!origin || s.origin === origin) && (!state || (state === "completo") === s.complete));
  const nameOf = (s: Submission) => Object.entries(s.answers).find(([k]) => /nome/i.test(k))?.[1] ?? "Sem nome";
  const contactOf = (s: Submission) => Object.entries(s.answers).find(([k]) => /whats|telefone|e-?mail/i.test(k))?.[1] ?? "—";
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-44"><Select aria-label="Origem" value={origin} onChange={(e) => setOrigin(e.target.value)}><option value="">Todas as origens</option>{ORIGINS.map((o) => <option key={o}>{o}</option>)}</Select></span>
        <span className="w-44"><Select aria-label="Situação" value={state} onChange={(e) => setState(e.target.value)}><option value="">Completas e parciais</option><option value="completo">Só completas</option><option value="parcial">Só parciais</option></Select></span>
        <Button icon={Copy} className="ml-auto" disabled={!list.length} onClick={() => copyText(csv(form, list), toast)}>Copiar como CSV</Button><Button icon={Download} disabled={!list.length} onClick={() => download(`${form.name}.csv`, "\ufeff" + csv(form, list), "text/csv;charset=utf-8")}>Exportar CSV</Button>
      </Toolbar>
      <Table label="Respostas" rows={list} onOpen={setOpen} empty="Ainda não há respostas. Abra o formulário e envie um teste." columns={[
        { id: "n", name: "Nome", render: nameOf, sort: nameOf }, { id: "c", name: "Contato", render: contactOf }, { id: "d", name: "Data", render: (s) => dm(s.date), sort: (s) => s.date }, { id: "o", name: "Origem", render: (s) => s.origin, sort: (s) => s.origin },
        { id: "p", name: "Pontos", align: "right", render: (s) => s.score, sort: (s) => s.score }, { id: "r", name: "Resultado", render: (s) => s.result || "—" }, { id: "s", name: "Situação", render: (s) => <Badge tone={s.complete ? "ok" : "warn"}>{s.complete ? "Completa" : "Parcial"}</Badge> },
        { id: "x", name: "Ações", align: "right", render: (s) => <DeleteButton label={`Excluir resposta de ${nameOf(s)}`} onConfirm={() => setSubs((l) => l.filter((x) => x.id !== s.id))} /> },
      ]} />
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? nameOf(open) : "Resposta"}>
        {open ? <dl className="flex flex-col divide-y divide-line">{Object.entries(open.answers).map(([k, v]) => <div key={k} className="py-1.5"><dt className="text-xs text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl> : null}
      </Dialog>
    </div>
  );
}
