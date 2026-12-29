"use client";

import { DeleteButton } from "@/components/blocks";
import { Mail, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { addDays, dm, TODAY } from "@/lib/example";
import { assinarBlog, noBlogPublico } from "@/lib/dados-publicos";
import { useStored } from "@/lib/store";
import { download, toCsv } from "@/lib/files";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, SearchInput, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { Confirm, FormDialog, Grid, Table, Toolbar } from "@/components/blocks";

type Subscriber = { id: string; name: string; email: string; origin: string; since: string };
type Issue = { id: string; subject: string; message: string; status: "Enviada" | "Agendada" | "Rascunho"; date: string; time: string; total: number };

const SUBSCRIBERS: Subscriber[] = ["Lia", "Caio", "Rita", "João", "Nina", "Paulo", "Bia", "Davi"].map((n, i) => ({ id: `s${i}`, name: `${n} Exemplo`, email: `${n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}@exemplo.com.br`, origin: i % 3 === 0 ? "Formulário" : "Blog", since: addDays(TODAY, -i * 4 - 1) }));
const ISSUES: Issue[] = [
  { id: "n2", subject: "Retrospectiva de 2026", message: "Os artigos mais lidos do ano.", status: "Enviada", date: "2026-12-18", time: "09:00", total: 208 },
  { id: "n1", subject: "Ofertas de Natal", message: "Separamos as novidades de fim de ano.", status: "Enviada", date: "2026-12-04", time: "09:00", total: 196 },
];

export function Newsletter() {
  const toast = useToast();
  const [people, setPeople] = useStored("assinantes", SUBSCRIBERS);
  const [issues, setIssues] = useStored("envios", ISSUES);
  const [draft, setDraft] = useStored("edicao", { id: "", subject: "Novidades de janeiro (exemplo)", message: "Olá! Separamos os artigos do mês para você." });
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [open, setOpen] = useState<Issue | null>(null);
  const ready = !!draft.subject.trim() && !!draft.message.trim();
  const keep = (status: Issue["status"], date: string, time: string) => {
    const issue: Issue = { id: draft.id || `n${Date.now()}`, subject: draft.subject.trim(), message: draft.message, status, date, time, total: status === "Rascunho" ? 0 : people.length };
    setIssues((l) => [issue, ...l.filter((x) => x.id !== issue.id)]);
    setDraft(status === "Rascunho" ? { ...draft, id: issue.id } : { id: "", subject: "", message: "" });
  };
  const shown = people.filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="flex flex-col gap-3">
      <Grid min="11rem"><Stat label="Assinantes" value={String(people.length)} /><Stat label="Edições enviadas" value={String(issues.filter((i) => i.status === "Enviada").length)} /><Stat label="Agendadas" value={String(issues.filter((i) => i.status === "Agendada").length)} /><Stat label="Taxa de abertura (exemplo)" value="41%" /></Grid>
      <Grid min="22rem">
        <Card title={draft.id ? "Editar edição" : "Nova edição"}>
          <div className="flex flex-col gap-3">
            <Field label="Assunto">{(p) => <Input {...p} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />}</Field>
            <Field label="Mensagem">{(p) => <Textarea {...p} rows={6} value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} />}</Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={Send} disabled={!ready || !people.length} onClick={() => setConfirm(true)}>Enviar agora</Button>
              <Button disabled={!ready} onClick={() => setSchedule(true)}>Agendar</Button>
              <Button disabled={!ready} onClick={() => toast("Teste de exemplo: nenhum e-mail é enviado.")}>Enviar teste</Button>
              <Button variant="ghost" disabled={!ready} onClick={() => { keep("Rascunho", TODAY, ""); toast("Rascunho guardado."); }}>Guardar rascunho</Button>
            </div>
          </div>
        </Card>
        <Card title="Edições">
          {!issues.length ? <EmptyState icon={Mail} title="Nenhuma edição" text="Escreva a primeira ao lado." /> : <ul className="divide-y divide-line">{issues.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-2 py-2">
              <button type="button" onClick={() => setOpen(i)} className="min-w-40 flex-1 text-left font-medium hover:text-link">{i.subject}<span className="block text-xs font-normal text-faint">{dm(i.date)} {i.time}{i.total ? `, ${i.total} destinatários` : ""}</span></button>
              <Badge tone={i.status === "Enviada" ? "ok" : i.status === "Agendada" ? "info" : "neutral"}>{i.status}</Badge>
              {i.status !== "Enviada" ? <><Button size="sm" onClick={() => setDraft({ id: i.id, subject: i.subject, message: i.message })}>Editar</Button><DeleteButton label={`Excluir ${i.subject}`} onConfirm={() => setIssues((l) => l.filter((x) => x.id !== i.id))} /></> : null}
            </li>
          ))}</ul>}
        </Card>
      </Grid>
      <Toolbar><h2 className="text-base font-semibold">Assinantes</h2><Button size="sm" onClick={() => download("inscritos.csv", "\ufeff" + toCsv([["Nome", "E-mail"], ...shown.map((x) => [String((x as { name?: string }).name ?? ""), String((x as { email?: string }).email ?? "")])]), "text/csv;charset=utf-8")}>Baixar CSV</Button><SearchInput aria-label="Buscar assinante" placeholder="Buscar assinante" className="w-56 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} /><Button className="ml-auto" onClick={() => setAdding(true)}>Adicionar assinante</Button></Toolbar>
      <Table label="Assinantes" rows={shown} empty="Nenhum assinante com esse nome." columns={[
        { id: "n", name: "Nome", render: (p) => p.name, sort: (p) => p.name }, { id: "e", name: "E-mail", render: (p) => p.email, sort: (p) => p.email }, { id: "o", name: "Origem", render: (p) => p.origin, sort: (p) => p.origin },
        { id: "d", name: "Desde", render: (p) => dm(p.since), sort: (p) => p.since }, { id: "x", name: "Ações", align: "right", render: (p) => <DeleteButton label={`Remover ${p.name}`} onConfirm={() => setPeople((l) => l.filter((x) => x.id !== p.id))} /> },
      ]} />
      <FormDialog open={adding} title="Adicionar assinante" onClose={() => setAdding(false)} initial={{}} fields={[{ key: "name", label: "Nome", required: true }, { key: "email", label: "E-mail", required: true }]}
        onSave={(v) => setPeople((l) => [{ id: `s${Date.now()}`, name: v.name, email: v.email, origin: "Manual", since: TODAY }, ...l])} />
      <FormDialog open={schedule} title="Agendar envio" saveLabel="Agendar" onClose={() => setSchedule(false)} initial={{ date: addDays(TODAY, 7), time: "09:00" }} fields={[{ key: "date", label: "Data", type: "date", required: true }, { key: "time", label: "Hora (hh:mm)", required: true }]}
        onSave={(v) => { keep("Agendada", v.date, v.time); toast("Edição agendada (exemplo)."); }} />
      <Confirm open={confirm} title="Enviar agora" text={`Enviar “${draft.subject}” para ${people.length} assinantes? Nesta demonstração nenhum e-mail sai.`} action="Enviar" onClose={() => setConfirm(false)} onConfirm={() => { keep("Enviada", TODAY, "agora"); toast("Edição enviada (exemplo)."); }} />
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open?.subject ?? "Edição"}><p className="whitespace-pre-wrap">{open?.message}</p></Dialog>
    </div>
  );
}

/** Caixa de assinatura do blog público. */
export function SubscribeBox() {
  const [, setPeople] = useStored("assinantes", SUBSCRIBERS);
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  return (
    <section aria-label="Newsletter" className="mt-6 rounded-xl border border-line bg-surface p-4">
      <h2 className="text-base font-semibold">Receba os próximos artigos</h2>
      {done ? <p role="status" className="text-ok">{noBlogPublico() ? "Inscrição feita." : "Inscrição feita (exemplo)."}</p> : (
        <form noValidate className="mt-2 flex flex-wrap items-start gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (!/\S+@\S+\.\S+/.test(email)) { setError("Informe um e-mail válido."); return; }
          if (noBlogPublico()) { void assinarBlog(email.trim()).then((erro) => (erro ? setError(erro) : setDone(true))); return; }
          setPeople((l) => [{ id: `s${Date.now()}`, name: email.split("@")[0], email, origin: "Blog", since: TODAY }, ...l]);
          setDone(true);
        }}>
          <span className="min-w-52 flex-1"><Field label="Seu e-mail" error={error || undefined}>{(p) => <Input {...p} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} />}</Field></span>
          <Button type="submit" variant="primary" className="mt-5">Assinar</Button>
        </form>
      )}
    </section>
  );
}
