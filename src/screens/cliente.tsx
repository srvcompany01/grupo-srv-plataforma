"use client";

import { download, downloadFile, toCsv, type FileRef } from "@/lib/files";
import { Send } from "lucide-react";
import { DeleteButton, FilePreview } from "@/components/blocks";
import { Copy, Download, Eye, EyeOff, FileText, Link2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { brl, clientOf, dm, nf, PEOPLE, series, type Task } from "@/lib/example";
import { Avatar, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card, EmptyState, LoadingRows, Stat } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Dialog } from "@/components/ui/dialog";
import { CLIENT_FIELDS } from "@/lib/lists";
import { read, touch, useStored } from "@/lib/store";
import { Crud, FileDrop, Grid, NeedClient, PostPreview, Table, Toolbar } from "@/components/blocks";
import { Chart } from "@/components/blocks/chart";
import { Strategy, strategyFill } from "./estrategia";
import { taskColumns } from "./lista";
import { ApprovalBadge } from "./tarefa";
import { workedToday } from "./worked";
import { gravarCadastro, real } from "@/lib/dados-reais";
import { useRelatorio } from "@/lib/dados-relatorio";
import { linkWhatsapp } from "@/dominio/relatorio-compartilhado";
import type { RelatorioNaTela } from "@/dominio/relatorio-interface";

export const copyText = (text: string, toast: (m: string) => void) => { navigator.clipboard?.writeText(text).then(() => toast("Copiado."), () => toast("Não foi possível copiar.")); };

export const CLIENT_FILES: FileRef[] = [{ name: "manual-da-marca-exemplo.pdf", size: "2.4 MB" }, { name: "logo-exemplo.svg", size: "18 KB" }];

function Secret({ value }: { value: string }) {
  const [show, setShow] = useState(false);
  const toast = useToast();
  return <span className="inline-flex items-center gap-1"><span className="tabular-nums">{show ? value : "••••••••"}</span><IconButton icon={show ? EyeOff : Eye} label={show ? "Ocultar" : "Revelar"} size={14} onClick={() => setShow(!show)} /><IconButton icon={Copy} label="Copiar" size={14} onClick={() => copyText(value, toast)} /></span>;
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** Números do mês por canal (exemplo), usados na tela, no link público e na exportação. */
export function reportData(client: string) {
  const c = clientOf(client)!, k = c.name.length, budget = (c.plan || 2000) * 0.6;
  const paid = [{ name: "Meta Ads", spend: budget * 0.65, reach: sum(series(k, 25, 620)), leads: sum(series(k + 1, 25, 5)) }, { name: "Google Ads", spend: budget * 0.35, reach: sum(series(k + 2, 25, 210)), leads: sum(series(k + 3, 25, 3)) }];
  const organic = [{ name: "Instagram", reach: sum(series(k + 4, 25, 520)), actions: sum(series(k + 5, 25, 38)), leads: sum(series(k + 6, 25, 2)) }, { name: "Google Meu Negócio", reach: sum(series(k + 7, 25, 180)), actions: sum(series(k + 8, 25, 9)), leads: sum(series(k + 9, 25, 1)) }, { name: "Blog", reach: sum(series(k + 10, 25, 60)), actions: sum(series(k + 11, 25, 4)), leads: sum(series(k + 12, 25, 1, 0.5)) }];
  return { paid, organic, daily: series(k + 3, 25, 12) };
}

/** O mesmo desenho do relatório, com os números guardados do cliente. */
function RealReport({ r }: { r: RelatorioNaTela }) {
  const money = (n: number | null) => (n === null ? "—" : brl(n));
  return (
    <div className="flex flex-col gap-3">
      <div><h2 className="text-lg font-semibold">{r.titulo}</h2><p className="text-muted">{r.periodo}</p></div>
      <Grid min="10rem"><Stat label="Alcance no Instagram" value={r.alcance === null ? "—" : nf(r.alcance)} /><Stat label="Contatos" value={nf(r.contatos)} /><Stat label="Investimento" value={money(r.investido)} /><Stat label="Custo por contato pago" value={money(r.custo)} /></Grid>
      <Card title="Resultados pagos"><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="text-xs text-muted"><th className="py-1 font-medium">Canal</th><th className="text-right font-medium">Investimento</th><th className="text-right font-medium">Impressões</th><th className="text-right font-medium">Contatos</th><th className="text-right font-medium">Custo por contato</th></tr></thead><tbody>{r.pagos.map((x) => <tr key={x.name} className="border-t border-line"><td className="py-1.5">{x.name}</td><td className="text-right tabular-nums">{money(x.spend)}</td><td className="text-right tabular-nums">{nf(x.reach)}</td><td className="text-right tabular-nums">{nf(x.leads)}</td><td className="text-right tabular-nums">{money(x.cost)}</td></tr>)}</tbody></table></div></Card>
      <Card title="Resultados orgânicos"><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="text-xs text-muted"><th className="py-1 font-medium">Canal</th><th className="text-right font-medium">Alcance</th><th className="text-right font-medium">Interações</th><th className="text-right font-medium">Contatos</th></tr></thead><tbody>{r.organicos.map((x) => <tr key={x.name} className="border-t border-line"><td className="py-1.5">{x.name}</td><td className="text-right tabular-nums">{nf(x.reach)}</td><td className="text-right tabular-nums">{nf(x.actions)}</td><td className="text-right tabular-nums">{x.leads === null ? "—" : nf(x.leads)}</td></tr>)}</tbody></table></div></Card>
      {r.meses.length ? <Card><Chart title="Contatos por mês" type="bar" labels={r.meses.map((m) => m.rotulo)} series={[{ name: "Contatos por mês", values: r.meses.map((m) => m.contatos) }]} /></Card> : null}
      {r.destaques.length ? <Card title="Destaques"><ul className="list-disc pl-5">{r.destaques.map((l) => <li key={l}>{l}</li>)}</ul></Card> : null}
    </div>
  );
}

export function ReportBody({ client }: { client: string }) {
  const r = useRelatorio(client);
  if (r === "exemplo") return <SampleReport client={client} />;
  if (r === undefined) return <LoadingRows rows={6} />;
  if (!r) return <Card><EmptyState title="Nada por aqui ainda" text="O relatório deste mês ainda não foi gerado." /></Card>;
  return <RealReport r={r.tela} />;
}

function SampleReport({ client }: { client: string }) {
  const app = useApp();
  const c = clientOf(client)!;
  const { paid, organic, daily } = reportData(client);
  const [notes] = useStored(`relatorio-notas:${client}`, "8 publicações no Instagram\n2 campanhas ativas no Meta Ads\nPerfil do Google atualizado com o horário de fim de ano");
  const done = app.tasks.filter((t) => t.client === client && t.status === "publicado");
  const spend = sum(paid.map((x) => x.spend)), paidLeads = sum(paid.map((x) => x.leads)), orgLeads = sum(organic.map((x) => x.leads));
  return (
    <div className="flex flex-col gap-3">
      <div><h2 className="text-lg font-semibold">Relatório de dezembro, {c.name}</h2><p className="text-muted">De 01/12 a 25/12. Todos os números são de exemplo.</p></div>
      <Grid min="10rem"><Stat label="Alcance total" value={nf(sum([...paid, ...organic].map((x) => x.reach)))} delta="14% acima" good /><Stat label="Contatos" value={nf(paidLeads + orgLeads)} delta="9% acima" good /><Stat label="Investimento" value={brl(spend)} /><Stat label="Custo por contato pago" value={brl(spend / Math.max(1, paidLeads))} delta="5% menor" good /></Grid>
      <Card title="Resultados pagos"><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="text-xs text-muted"><th className="py-1 font-medium">Canal</th><th className="text-right font-medium">Investimento</th><th className="text-right font-medium">Alcance</th><th className="text-right font-medium">Contatos</th><th className="text-right font-medium">Custo por contato</th></tr></thead><tbody>{paid.map((x) => <tr key={x.name} className="border-t border-line"><td className="py-1.5">{x.name}</td><td className="text-right tabular-nums">{brl(x.spend)}</td><td className="text-right tabular-nums">{nf(x.reach)}</td><td className="text-right tabular-nums">{nf(x.leads)}</td><td className="text-right tabular-nums">{brl(x.spend / Math.max(1, x.leads))}</td></tr>)}</tbody></table></div></Card>
      <Card title="Resultados orgânicos"><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="text-xs text-muted"><th className="py-1 font-medium">Canal</th><th className="text-right font-medium">Alcance</th><th className="text-right font-medium">Interações</th><th className="text-right font-medium">Contatos</th></tr></thead><tbody>{organic.map((x) => <tr key={x.name} className="border-t border-line"><td className="py-1.5">{x.name}</td><td className="text-right tabular-nums">{nf(x.reach)}</td><td className="text-right tabular-nums">{nf(x.actions)}</td><td className="text-right tabular-nums">{nf(x.leads)}</td></tr>)}</tbody></table></div></Card>
      <Card><Chart title="Contatos por dia" type="bar" labels={daily.map((_, i) => `${i + 1}/12`)} series={[{ name: "Contatos por dia", values: daily }]} /></Card>
      <Card title="O que fizemos"><ul className="list-disc pl-5">{notes.split("\n").filter(Boolean).map((l) => <li key={l}>{l}</li>)}{done.map((t) => <li key={t.id}>{t.title} (concluído)</li>)}</ul></Card>
    </div>
  );
}

/** Ações do relatório: editar o texto, enviar ao cliente e exportar. */
function ReportActions({ id }: { id: string }) {
  const app = useApp();
  const toast = useToast();
  const c = clientOf(id)!;
  const [notes, setNotes] = useStored(`relatorio-notas:${id}`, "8 publicações no Instagram\n2 campanhas ativas no Meta Ads\nPerfil do Google atualizado com o horário de fim de ano");
  const [sent, setSent] = useStored<{ when: string; to: string; via: string }[]>(`relatorio-envios:${id}`, []);
  const [mode, setMode] = useState<"enviar" | "texto" | null>(null);
  const [via, setVia] = useState("E-mail");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const guardado = useRelatorio(id);
  const salvo = guardado === "exemplo" ? null : guardado;
  const semRelatorio = () => { if (!real() || salvo) return false; toast(salvo === null ? "Este cliente ainda não tem relatório gerado." : "O relatório ainda está carregando."); return true; };
  const exportCsv = () => {
    if (semRelatorio()) return;
    if (salvo) {
      const t = salvo.tela;
      download(`relatorio-${t.mes}.csv`, toCsv([["Tipo", "Canal", "Investimento", "Alcance", "Interações", "Contatos"], ...t.pagos.map((x) => ["Pago", x.name, x.spend ?? "", x.reach, "", x.leads]), ...t.organicos.map((x) => ["Orgânico", x.name, "", x.reach, x.actions, x.leads ?? ""])]), "text/csv;charset=utf-8");
      toast("Arquivo CSV gerado.");
      return;
    }
    const { paid, organic } = reportData(id);
    download(`relatorio-${id}-dezembro.csv`, toCsv([["Tipo", "Canal", "Investimento", "Alcance", "Interações", "Contatos"], ...paid.map((x) => ["Pago", x.name, Math.round(x.spend), x.reach, "", x.leads]), ...organic.map((x) => ["Orgânico", x.name, "", x.reach, x.actions, x.leads])]), "text/csv;charset=utf-8");
    toast("Arquivo CSV gerado.");
  };
  return (
    <>
      <Toolbar className="no-print">
        <Button variant="primary" icon={Send} onClick={() => { if (semRelatorio()) return; if (salvo) { setVia("WhatsApp"); setTo(salvo.whatsapp); setMessage(salvo.texto); setMode("enviar"); return; } setTo(`contato@${id}.exemplo.com.br`); setMessage(`Olá, ${c.contact || c.name}! Segue o relatório de dezembro.`); setMode("enviar"); }}>Enviar ao cliente</Button>
        <Button icon={Download} onClick={exportCsv}>Exportar dados (CSV)</Button>
        <Button onClick={() => { if (real()) { toast("Editar este texto ainda não funciona com o relatório gravado."); return; } setMode("texto"); }}>Editar “O que fizemos”</Button>
        <Button icon={Link2} onClick={() => { if (semRelatorio()) return; if (salvo) window.location.assign(`/r/${salvo.token}`); else app.navigate("link/relatorio", id); }}>Abrir link do cliente</Button>
        <Button onClick={() => window.print()}>Imprimir ou salvar em PDF</Button>
      </Toolbar>
      {sent.length ? <p className="no-print text-muted">Último envio: {sent[0].when}, por {sent[0].via}, para {sent[0].to}. {sent.length} no total.</p> : null}
      <Dialog open={mode === "enviar"} onClose={() => setMode(null)} title="Enviar relatório ao cliente" footer={<><Button onClick={() => setMode(null)}>Cancelar</Button><Button variant="primary" icon={Send} disabled={!to.trim()} onClick={() => { if (salvo) { window.open(via === "WhatsApp" ? linkWhatsapp(message, to.replace(/\D/g, "")) : `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(salvo.tela.titulo)}&body=${encodeURIComponent(message)}`, "_blank", "noopener"); setMode(null); toast(`Mensagem aberta no ${via === "WhatsApp" ? "WhatsApp" : "seu e-mail"}. Confira e envie por lá.`); return; } setSent([{ when: "26/12, agora", to, via }, ...sent]); setMode(null); toast("Envio registrado. Nada é enviado nesta demonstração."); }}>Enviar relatório</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Enviar por">{(p) => <Select {...p} value={via} onChange={(e) => { setVia(e.target.value); setTo(salvo ? (e.target.value === "WhatsApp" ? salvo.whatsapp : "") : e.target.value === "E-mail" ? `contato@${id}.exemplo.com.br` : "(91) 90000-0000"); }}><option>E-mail</option><option>WhatsApp</option></Select>}</Field>
          <Field label={via === "E-mail" ? "E-mail" : "Número"}>{(p) => <Input {...p} value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
          <Field label="Mensagem">{(p) => <Textarea {...p} value={message} onChange={(e) => setMessage(e.target.value)} />}</Field>
          <p className="text-xs text-faint">A mensagem leva o link do relatório: {salvo ? `${window.location.origin}/r/${salvo.token}` : `https://exemplo.com.br/r/${id}`}</p>
        </div>
      </Dialog>
      <Dialog open={mode === "texto"} onClose={() => setMode(null)} title="O que fizemos" footer={<Button variant="primary" onClick={() => setMode(null)}>Concluir</Button>}>
        <Field label="Uma linha por item" hint="As tarefas concluídas do cliente entram sozinhas.">{(p) => <Textarea {...p} rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      </Dialog>
    </>
  );
}

/** Cadastro: os campos vêm de Configurações, em Campos de cliente. */
function Registration({ id }: { id: string }) {
  const toast = useToast();
  const c = clientOf(id)!;
  const [fields] = useStored("cadastro:camposCliente", CLIENT_FIELDS);
  const [extra, setExtra] = useStored<Record<string, string>>(`cliente-extra:${id}`, {});
  const builtIn: Record<string, string> = { "Segmento": c.segment, "Contato": c.contact, "E-mail": extra["E-mail"] ?? (real() ? "" : `contato@${id}.exemplo.com.br`), "Cliente desde": c.since, "Plano mensal": String(c.plan) };
  const type: Record<string, string> = { "Número": "number", Moeda: "number", Data: "date", Link: "url" };
  const groups = [...new Set(fields.map((f) => f.grupo))];
  return (
    <Card title="Dados de cadastro" className="max-w-3xl">
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        gravarCadastro(id, data, { nome: c.name, segmento: c.segment, extra });
        c.name = data["Nome"].trim() || c.name;
        if ("Segmento" in data) c.segment = data["Segmento"];
        if ("Contato" in data) c.contact = data["Contato"];
        if (data["Cliente desde"]) c.since = data["Cliente desde"];
        if ("Plano mensal" in data) c.plan = Number(data["Plano mensal"]);
        setExtra(data);
        touch();
        toast(real() ? "Cadastro salvo." : "Cadastro salvo nesta sessão (exemplo).");
      }}>
        <Field label="Nome">{(p) => <Input {...p} name="Nome" required defaultValue={c.name} />}</Field>
        <Field label="Situação">{(p) => <Select {...p} name="Situação" defaultValue={extra["Situação"] ?? "Ativo"}><option>Ativo</option><option>Pausado</option><option>Encerrado</option></Select>}</Field>
        {groups.map((g) => (
          <fieldset key={g} className="contents">
            <legend className="sr-only">{g}</legend>
            <p aria-hidden className="border-t border-line pt-2 font-semibold sm:col-span-2">{g}</p>
            {fields.filter((f) => f.grupo === g).map((f) => {
              const value = builtIn[f.nome] ?? extra[f.nome] ?? "";
              return <Field key={f.id} label={f.nome + (f.obrigatorio === "Sim" ? " (obrigatório)" : "")}>{(p) => f.tipo === "Sim ou não" ? <Select {...p} name={f.nome} defaultValue={value}><option value="">—</option><option>Sim</option><option>Não</option></Select>
                : <Input {...p} name={f.nome} type={f.nome === "E-mail" ? "email" : type[f.tipo] ?? "text"} required={f.obrigatorio === "Sim"} defaultValue={value} />}</Field>;
            })}
          </fieldset>
        ))}
        <div className="sm:col-span-2"><Field label="Observações">{(p) => <Textarea {...p} name="Observações" defaultValue={extra["Observações"]} />}</Field></div>
        <Button type="submit" variant="primary" className="justify-self-start">Salvar cadastro</Button>
      </form>
    </Card>
  );
}

/** O que a página atual do cliente já tem e precisa continuar: link do cliente, capa, logo, entregas e anúncios. Dados de exemplo. */
function ExtrasDoCliente({ id }: { id: string }) {
  const app = useApp();
  const toast = useToast();
  const [on, setOn] = useStored(`link-cliente:${id}`, true);
  const link = `https://app.gruposrv.com.br/cliente/${id}`;
  const tasks = app.tasks.filter((t) => t.client === id && t.due);
  const week = (t: Task) => Math.min(4, Math.ceil(Number(t.due.slice(8, 10)) / 7));
  return (
    <Grid min="22rem">
      <Card title="Link do cliente">
        <p className="text-muted">Sem login: o cliente aprova os posts e vê anúncios e documentos por este link.</p>
        <p className="mt-2 truncate rounded-lg bg-subtle px-2 py-1.5">{on ? link : "Link desativado"}</p>
        <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" icon={Copy} disabled={!on} onClick={() => copyText(link, toast)}>Copiar link</Button><Button size="sm" disabled={!on} onClick={() => app.navigate("portal")}>Abrir portal</Button><Button size="sm" variant="ghost" onClick={() => setOn(!on)}>{on ? "Desativar link" : "Ativar link"}</Button></div>
      </Card>
      <Card title="Capa e logo">
        <p className="mb-2 text-muted">Aparecem no topo desta página e no cartão da galeria.</p>
        <FileDrop label="Trocar capa" onFiles={(f) => toast(`Capa escolhida: ${f[0]?.name ?? ""} (exemplo).`)} />
        <div className="mt-2"><FileDrop label="Trocar logo" onFiles={(f) => toast(`Logo escolhida: ${f[0]?.name ?? ""} (exemplo).`)} /></div>
      </Card>
      <Card title="Entregas por semana"><Chart title="Entregas do mês por semana" type="bar" labels={["S1", "S2", "S3", "S4"]} series={[{ name: "Planejado", values: [1, 2, 3, 4].map((n) => tasks.filter((t) => week(t) === n).length) }, { name: "Entregue", values: [1, 2, 3, 4].map((n) => tasks.filter((t) => week(t) === n && t.status === "publicado").length) }]} /></Card>
      <Card title="Anúncios ativos"><ul className="divide-y divide-line">{["Meta Ads: campanha de mensagens (exemplo)", "Meta Ads: alcance na região (exemplo)", "Google Ads: pesquisa local (exemplo)"].map((n) => <li key={n} className="py-1.5">{n}</li>)}</ul><Button size="sm" className="mt-2" onClick={() => app.navigate("anuncios")}>Abrir Anúncios</Button></Card>
    </Grid>
  );
}

function Page({ id }: { id: string }) {
  const app = useApp();
  const toast = useToast();
  const c = clientOf(id)!;
  const [tab, setTab] = useState("visao");
  const [files, setFiles] = useStored<FileRef[]>(`arquivos:${id}`, () => (real() ? [] : CLIENT_FILES));
  const [preview, setPreview] = useState<FileRef | null>(null);
  const [tags, setTags] = useStored<Record<string, string>>(`hashtags:${id}`, { "Institucional": `#${c.name.replace(/\s/g, "")} #belem #exemplo`, "Ofertas": "#promocao #exemplo" });
  const [group, setGroup] = useState("");
  const [worked, setWorked] = useState(workedToday.has(id));
  const tasks = app.tasks.filter((t) => t.client === id);
  const posts = tasks.filter((t): t is Task & { post: NonNullable<Task["post"]> } => !!t.post);
  const open = tasks.filter((t) => t.status !== "publicado");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
        <span aria-hidden className="flex size-12 items-center justify-center rounded-xl text-lg font-bold text-white" style={{ background: c.color }}>{c.name[0]}</span>
        <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">{c.name}</h2><p className="text-muted">{c.segment}, cliente desde {c.since.slice(5, 7)}/{c.since.slice(0, 4)}</p></div>
        <span className="w-56 max-sm:w-full"><ClientSelect /></span>
        <Button variant={worked ? "secondary" : "primary"} onClick={() => { workedToday[worked ? "delete" : "add"](id); setWorked(!worked); }} aria-pressed={worked}>{worked ? "Marcado hoje" : "Trabalhei hoje"}</Button>
      </div>
      <Tabs label="Seções do cliente" value={tab} onChange={setTab} items={[["visao", "Visão geral"], ["tarefas", "Tarefas"], ["posts", "Posts"], ["arquivos", "Arquivos"], ["estrategia", "Estratégia"], ["acessos", "Acessos"], ["hashtags", "Hashtags"], ["relatorio", "Relatório"], ["cadastro", "Cadastro"]].map(([i, n]) => ({ id: i, name: n }))} />
      {tab === "visao" ? (
        <>
          <Grid min="11rem"><Stat label="Tarefas abertas" value={String(open.length)} /><Stat label="Posts aguardando o cliente" value={String(posts.filter((t) => t.post.approval === "aguardando").length)} /><Stat label="Plano mensal (exemplo)" value={brl(c.plan)} /><Stat label="Estratégia preenchida" value={`${strategyFill(id)}%`} /></Grid>
          <Grid min="22rem">
            <Card title="Próximas entregas">{open.length === 0 ? <EmptyState title="Nada aberto" text="Nenhuma entrega pendente." /> : <ul className="divide-y divide-line">{[...open].sort((a, b) => (a.due || "9").localeCompare(b.due || "9")).slice(0, 5).map((t) => <li key={t.id} className="flex items-center gap-2 py-1.5"><button type="button" onClick={() => app.openTask(t.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{t.title}</button><StatusPill status={t.status} list={t.list} /><span className="tabular-nums text-muted">{dm(t.due)}</span></li>)}</ul>}</Card>
            <Card title="Contato"><dl className="flex flex-col gap-1">{[["Responsável no cliente", c.contact || "—"], ["E-mail", real() ? read<Record<string, string>>(`cliente-extra:${id}`, {})["E-mail"] || "—" : `contato@${id}.exemplo.com.br`], ["Telefone", real() ? read<Record<string, string>>(`cliente-extra:${id}`, {})["Telefone"] || "—" : "(91) 90000-0000"]].map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-40 shrink-0 text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}<div className="flex gap-2"><dt className="w-40 shrink-0 text-muted">Equipe</dt><dd className="flex gap-1">{(real() ? [...new Set(open.flatMap((t) => t.owners))] : PEOPLE).slice(0, 3).map((p) => <Avatar key={p} name={p} />)}</dd></div></dl></Card>
          </Grid>
          <ExtrasDoCliente id={id} />
        </>
      ) : null}
      {tab === "tarefas" ? <><Toolbar><Button variant="primary" icon={Plus} onClick={app.openCreate}>Nova tarefa</Button></Toolbar><Table label="Tarefas do cliente" columns={taskColumns(["status", "prioridade", "vence", "responsavel"])} rows={tasks} onOpen={(t) => app.openTask(t.id)} /></> : null}
      {tab === "posts" ? (posts.length ? <Grid min="17rem">{posts.map((t) => <div key={t.id} className="flex flex-col gap-2"><div className="flex items-center justify-between"><ApprovalBadge a={t.post.approval} /><Button size="sm" onClick={() => app.openTask(t.id)}>Abrir</Button></div><PostPreview client={id} post={t.post} title={t.title} /></div>)}</Grid> : <Card><EmptyState title="Sem posts" text="Os posts das tarefas de conteúdo aparecem aqui." /></Card>) : null}
      {tab === "arquivos" ? (
        <Card title="Arquivos">
          <ul className="divide-y divide-line">{files.map((f, i) => <li key={f.name + i} className="flex items-center gap-2 py-1.5"><FileText size={15} aria-hidden className="text-faint" /><span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-xs text-faint">{f.size}</span><IconButton icon={Eye} label={`Visualizar ${f.name}`} onClick={() => setPreview(f)} /><IconButton icon={Download} label={`Baixar ${f.name}`} onClick={() => downloadFile(f)} /><DeleteButton label={`Remover ${f.name}`} onConfirm={() => setFiles(files.filter((_, j) => j !== i))} /></li>)}</ul>
          <div className="mt-2"><FileDrop label="Enviar arquivos" onFiles={(f) => setFiles([...files, ...f])} /></div>
          <FilePreview file={preview} onClose={() => setPreview(null)} />
        </Card>
      ) : null}
      {tab === "estrategia" ? <Strategy key={id} client={id} /> : null}
      {tab === "acessos" ? <Crud key={id} store={`acessos:${id}`} noun="acesso" fields={[{ key: "servico", label: "Serviço", required: true }, { key: "usuario", label: "Usuário" }, { key: "senha", label: "Senha", type: "textarea" }]} initial={real() ? [] : [{ servico: "Instagram", usuario: `@${id}.exemplo`, senha: "senha-de-exemplo-1" }, { servico: "Google Meu Negócio", usuario: `perfil@${id}.exemplo.com.br`, senha: "senha-de-exemplo-2" }]} extra={[{ id: "senha", name: "Senha", render: (r) => <Secret value={r.senha ?? ""} /> }]} /> : null}
      {tab === "hashtags" ? (
        <Grid min="18rem">
          {Object.entries(tags).map(([name, value]) => (
            <Card key={name} title={name} action={<><IconButton icon={Copy} label={`Copiar ${name}`} onClick={() => copyText(value, toast)} /><DeleteButton label={`Excluir grupo ${name}`} onConfirm={() => setTags(Object.fromEntries(Object.entries(tags).filter(([k]) => k !== name)))} /></>}>
              <Textarea aria-label={`Hashtags do grupo ${name}`} value={value} onChange={(e) => setTags({ ...tags, [name]: e.target.value })} />
            </Card>
          ))}
          <Card title="Novo grupo"><form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (group.trim()) { setTags({ ...tags, [group.trim()]: "" }); setGroup(""); } }}><Input aria-label="Nome do grupo" placeholder="Nome do grupo" value={group} onChange={(e) => setGroup(e.target.value)} /><Button type="submit" icon={Plus}>Criar</Button></form></Card>
        </Grid>
      ) : null}
      {tab === "relatorio" ? <><ReportActions id={id} /><ReportBody client={id} /></> : null}
      {tab === "cadastro" ? <Registration id={id} /> : null}
    </div>
  );
}

export function ClientPage() {
  return <NeedClient>{(id) => <Page key={id} id={id} />}</NeedClient>;
}
