"use client";

import { ArrowRight, Video } from "lucide-react";
import { addDays, clientOf, CLIENTS, dm, EVENTS, EXEMPLO, nf, brl, series, TODAY } from "@/lib/example";
import { useStored } from "@/lib/store";
import { Avatar, Badge, ClientDot, ClientTag, Priority } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { useApp } from "@/components/shell/app-context";
import { Chart } from "@/components/blocks/chart";
import { PRIORITIES } from "./tarefa";

const todayLabel = () => { const s = new Date(`${TODAY}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }); return s[0].toUpperCase() + s.slice(1); };

export function HomeScreen() {
  const app = useApp();
  const mine = app.tasks.filter((t) => t.status !== "publicado" && (app.client === "all" || t.client === app.client));
  const priorities = [...mine].filter((t) => t.due && t.due <= addDays(TODAY, 1)).sort((a, b) => PRIORITIES.findIndex((p) => p[0] === a.priority) - PRIORITIES.findIndex((p) => p[0] === b.priority) || a.due.localeCompare(b.due)).slice(0, 6);
  const [events] = useStored("eventos", EVENTS);
  const today = events.filter((e) => e.date === TODAY && (app.client === "all" || !e.client || e.client === app.client)).sort((a, b) => a.time.localeCompare(b.time));
  const clients = CLIENTS.filter((c) => app.client === "all" || c.id === app.client);
  const attention = clients.map((c) => {
    const late = app.tasks.filter((t) => t.client === c.id && t.status !== "publicado" && t.due && t.due < TODAY).length;
    const waiting = app.tasks.filter((t) => t.client === c.id && t.post?.approval === "aguardando").length;
    const changes = app.tasks.filter((t) => t.client === c.id && t.post?.approval === "ajustes").length;
    const reasons = [late && `${late} em atraso`, changes && `${changes} com ajuste pedido`, waiting && `${waiting} aguardando aprovação`].filter(Boolean) as string[];
    return { c, reasons, score: late * 3 + changes * 2 + waiting };
  }).filter((x) => x.score).sort((a, b) => b.score - a.score);
  const seed = app.client === "all" ? 1 : app.client.length;
  const leads = series(seed, 25, app.client === "all" ? 34 : 7);
  const total = leads.reduce((a, b) => a + b, 0), spend = app.client === "all" ? 18450 : 3150;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-base text-muted">{todayLabel()}. {priorities.length ? `${priorities.length} prioridades para hoje e amanhã.` : "Nada urgente por agora."}</p>
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card title="Prioridades" action={<Button size="sm" variant="ghost" onClick={() => app.navigate("minhas-tarefas")}>Minhas tarefas<ArrowRight size={13} aria-hidden /></Button>}>
          {priorities.length === 0 ? <EmptyState title="Tudo em dia" text="Nenhuma tarefa vence até amanhã." /> : (
            <ul className="-my-1 divide-y divide-line">{priorities.map((t) => (
              <li key={t.id}><button type="button" onClick={() => app.openTask(t.id)} className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-left hover:bg-hover">
                <span className="min-w-40 flex-1 font-medium">{t.title}</span>{t.client ? <ClientTag id={t.client} /> : null}<Priority level={t.priority} />
                <Badge tone={t.due < TODAY ? "bad" : t.due === TODAY ? "warn" : "neutral"}>{t.due < TODAY ? `Atrasada ${dm(t.due)}` : t.due === TODAY ? "Hoje" : "Amanhã"}</Badge><Avatar name={t.owners[0]} size={22} />
              </button></li>
            ))}</ul>
          )}
        </Card>
        <Card title="Agenda de hoje" action={<Button size="sm" variant="ghost" onClick={() => app.navigate("agenda")}>Ver agenda</Button>}>
          {today.length === 0 ? <EmptyState title="Dia livre" text="Nenhum compromisso para hoje." /> : (
            <ul className="flex flex-col gap-2">{today.map((e) => (
              <li key={e.id} className="flex items-center gap-3"><span className="w-11 shrink-0 font-semibold tabular-nums">{e.time}</span><span className="min-w-0 flex-1 border-l-2 border-action pl-2"><span className="block">{e.title}</span><span className="text-xs text-faint">{e.category}{e.client ? `, ${clientOf(e.client)?.name}` : ""}</span></span>{e.category === "Reunião" ? <Button size="sm" icon={Video} onClick={() => app.navigate("reunioes")}>Abrir</Button> : null}</li>
            ))}</ul>
          )}
        </Card>
        {EXEMPLO ? (
          <Card title="Resultado do mês (exemplo)" action={<Button size="sm" variant="ghost" onClick={() => app.navigate("performance")}>Ver performance</Button>}>
            <div className="mb-3 grid grid-cols-3 gap-2 max-sm:grid-cols-1"><Stat label="Contatos gerados" value={nf(total)} delta="11% acima de novembro" good /><Stat label="Investimento em anúncios" value={brl(spend)} delta="4% acima do plano" /><Stat label="Custo por contato" value={brl(spend / total)} delta="6% menor" good /></div>
            <Chart title="Contatos por dia em dezembro" type="bar" height={150} labels={leads.map((_, i) => `${String(i + 1).padStart(2, "0")}/12`)} series={[{ name: "Contatos por dia", values: leads }]} />
          </Card>
        ) : (
          <Card title="Resultados" action={<Button size="sm" variant="ghost" onClick={() => app.navigate("performance")}>Ver performance</Button>}>
            <p className="text-sm text-muted">Os números de anúncios, redes e contatos de cada cliente ficam em Performance e em Insights.</p>
            <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => app.navigate("performance")}>Abrir Performance</Button><Button size="sm" onClick={() => app.navigate("insights")}>Abrir Insights</Button></div>
          </Card>
        )}
        <Card title="Clientes que precisam de atenção">
          {attention.length === 0 ? <EmptyState title="Nenhum alerta" text="Sem atrasos nem aprovações pendentes." /> : (
            <ul className="-my-1 divide-y divide-line">{attention.slice(0, 5).map(({ c, reasons }) => (
              <li key={c.id}><button type="button" onClick={() => { app.setClient(c.id); app.navigate("pagina-do-cliente", c.id); }} className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left hover:bg-hover"><ClientDot id={c.id} /><span className="min-w-0 flex-1"><span className="block font-medium">{c.name}</span><span className="text-xs text-muted">{reasons.join(", ")}</span></span><ArrowRight size={14} aria-hidden className="text-faint" /></button></li>
            ))}</ul>
          )}
        </Card>
      </div>
    </div>
  );
}
