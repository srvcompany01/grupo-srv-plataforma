"use client";

import { CalendarDays, ChevronRight, PlugZap, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { FormDialog, Table, Toolbar } from "@/components/blocks";
import { HBars } from "@/components/blocks/chart";
import { useApp } from "@/components/shell/app-context";
import { ClientTag } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { brl, CLIENTS, clientOf, nf } from "@/lib/example";
import { useStored } from "@/lib/store";

export type Campanha = { id: string; name: string; client: string; net: "Meta" | "Google"; objective: string; budget: number; spend: number; leads: number; on: boolean };

/* ---------- Período ---------- */
export const PERIODOS: [string, string, number][] = [["hoje", "Hoje", 0.04], ["ontem", "Ontem", 0.04], ["semana", "Esta semana", 0.25], ["7", "Últimos 7 dias", 0.28], ["30", "Últimos 30 dias", 1], ["personalizado", "Período personalizado", 0.6]];
export const fatorDoPeriodo = (p: string) => PERIODOS.find(([id]) => id === p)?.[2] ?? 1;

export function Periodo({ value, onChange }: { value: string; onChange: (p: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [de, setDe] = useState("2026-12-01"), [ate, setAte] = useState("2026-12-25");
  return (
    <span className="flex flex-wrap items-center gap-2">
      <CalendarDays size={15} aria-hidden className="text-muted" />
      <Select aria-label="Período" value={value} onChange={(e) => { onChange(e.target.value); setAberto(e.target.value === "personalizado"); }} className="!w-48">{PERIODOS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
      {value === "personalizado" && !aberto ? <Button size="sm" variant="ghost" onClick={() => setAberto(true)}>{de.split("-").reverse().join("/")} a {ate.split("-").reverse().join("/")}</Button> : null}
      <Dialog open={aberto} onClose={() => setAberto(false)} title="Período personalizado" footer={<><Button onClick={() => setAberto(false)}>Cancelar</Button><Button variant="primary" disabled={!de || !ate || de > ate} onClick={() => setAberto(false)}>Aplicar</Button></>}>
        <div className="grid grid-cols-2 gap-2"><Field label="De">{(p) => <Input {...p} type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} />}</Field><Field label="Até">{(p) => <Input {...p} type="date" value={ate} min={de} onChange={(e) => setAte(e.target.value)} />}</Field></div>
      </Dialog>
    </span>
  );
}

/* ---------- Aprovações de mudanças nas campanhas ---------- */
type Proposta = { id: number; client: string; acao: string; alvo: string; de: string; para: string; por: string; status: "pendente" | "aprovada" | "recusada" };
const PROPOSTAS: Proposta[] = [
  { id: 1, client: CLIENTS[0].id, acao: "Ativar campanha", alvo: "Mensagens no WhatsApp", de: "Pausada", para: "Ativa", por: "Emma (IA)", status: "pendente" },
  { id: 2, client: CLIENTS[1].id, acao: "Ajustar orçamento", alvo: "Mensagens no WhatsApp", de: "R$ 45,00 por dia", para: "R$ 60,00 por dia", por: "Carla Exemplo", status: "pendente" },
];
export const usePropostas = () => useStored<Proposta[]>("anuncios:propostas", PROPOSTAS);

export function Aprovacoes({ resumo, verTodas }: { resumo?: boolean; verTodas?: () => void }) {
  const app = useApp();
  const toast = useToast();
  const [itens, setItens] = usePropostas();
  const meus = itens.filter((p) => app.client === "all" || p.client === app.client);
  const pendentes = meus.filter((p) => p.status === "pendente");
  const decidir = (id: number, status: "aprovada" | "recusada") => { setItens((l) => l.map((p) => (p.id === id ? { ...p, status } : p))); toast(`Solicitação ${status} (exemplo).`); };
  return (
    <Card title={resumo ? "Aguardando sua decisão" : "Aprovações"}>
      <p className="mb-2 text-xs text-muted">{pendentes.length} {pendentes.length === 1 ? "solicitação pendente" : "solicitações pendentes"}</p>
      <ul className="divide-y divide-line">
        {(resumo ? pendentes.slice(0, 2) : meus).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
            <div className="min-w-40 flex-1"><p className="font-medium">{p.acao}: {p.alvo}</p><p className="flex flex-wrap items-center gap-2 text-xs text-muted"><ClientTag id={p.client} /><span>{p.de} → {p.para}</span><span>pedido por {p.por}</span></p></div>
            {p.status === "pendente" ? <><Button size="sm" variant="primary" onClick={() => decidir(p.id, "aprovada")}>Aprovar</Button><Button size="sm" onClick={() => decidir(p.id, "recusada")}>Recusar</Button></> : <span className="text-xs text-muted">{p.status === "aprovada" ? "Aprovada" : "Recusada"}</span>}
          </li>
        ))}
      </ul>
      {resumo ? <Button size="sm" variant="ghost" className="mt-2" onClick={verTodas}>{pendentes.length ? "Revisar solicitações" : "Ver aprovações"}</Button> : null}
    </Card>
  );
}

export function PorCliente({ campaigns }: { campaigns: Campanha[] }) {
  const app = useApp();
  const rows = CLIENTS.map((c) => { const l = campaigns.filter((x) => x.client === c.id); return { id: c.id, gasto: l.reduce((a, x) => a + x.spend, 0), meta: l.filter((x) => x.net === "Meta").reduce((a, x) => a + x.leads, 0), google: l.filter((x) => x.net === "Google").reduce((a, x) => a + x.leads, 0), n: l.length }; }).filter((r) => r.n).sort((a, b) => b.gasto - a.gasto);
  return (
    <Card title={app.client === "all" ? "Resultados por cliente" : "Resultados do cliente"}>
      <Table label="Resultados por cliente" rows={rows} onOpen={(r) => app.setClient(r.id)} columns={[
        { id: "c", name: "Cliente", render: (r) => clientOf(r.id)?.name ?? r.id }, { id: "g", name: "Investido", align: "right", render: (r) => brl(r.gasto), sort: (r) => r.gasto },
        { id: "m", name: "Leads Meta", align: "right", render: (r) => nf(r.meta), sort: (r) => r.meta }, { id: "go", name: "Conv. Google", align: "right", render: (r) => nf(r.google), sort: (r) => r.google }, { id: "n", name: "Campanhas", align: "right", render: (r) => r.n, sort: (r) => r.n },
      ]} />
    </Card>
  );
}

export function FunilEAnalise() {
  return (
    <details className="rounded-xl border border-line bg-surface p-3">
      <summary className="cursor-pointer font-semibold">Funil, insights e recomendações</summary>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div><h3 className="mb-2 text-xs font-semibold">Funil Meta, anúncios ativos (exemplo)</h3><HBars rows={[{ label: "Impressões", value: 48200 }, { label: "Cliques", value: 1310 }, { label: "Leads ou mensagens", value: 118 }]} /></div>
        <div className="flex flex-col gap-1.5"><h3 className="text-xs font-semibold">Recomendações (exemplo)</h3><p>O custo por contato caiu: vale subir a verba da campanha de mensagens em 15%.</p><p>O criativo em vídeo tem o dobro de cliques da imagem: produzir mais um corte.</p></div>
      </div>
    </details>
  );
}

const HISTORICO = [["Mensagens no WhatsApp", "Meta · pausar · Carla Exemplo", "Ativa → Pausada", "23/12"], ["Pesquisa em Belém", "Google · orçamento · Emma · IA", "R$ 30,00 → R$ 38,00", "20/12"], ["Mensagens no WhatsApp", "Meta · ativar · Carla Exemplo", "Pausada → Ativa", "14/12"]];
export function Historico() {
  return (
    <details className="rounded-xl border border-line bg-surface p-3">
      <summary className="cursor-pointer font-semibold">Histórico de alterações</summary>
      <ul className="mt-2 divide-y divide-line">{HISTORICO.map(([nome, quem, mudou, dia]) => <li key={dia} className="flex flex-wrap justify-between gap-2 py-1.5"><span><strong>{nome}</strong><span className="ml-2 text-xs text-muted">{quem}</span></span><span className="text-xs text-muted">{mudou} · {dia}</span></li>)}</ul>
    </details>
  );
}

export function RodapeAnuncios() {
  const toast = useToast();
  const [google, setGoogle] = useState(true);
  return (
    <div className="flex flex-col gap-2">
      <details className="rounded-xl border border-line bg-surface p-3">
        <summary className="flex cursor-pointer items-center gap-2"><PlugZap size={15} aria-hidden className={google ? "text-ok" : "text-muted"} />{google ? "Google da agência conectado" : "Conectar Google da agência"}<span className="ml-auto flex items-center text-xs text-muted">Gerenciar conexão<ChevronRight size={13} aria-hidden /></span></summary>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-muted"><p>A conexão libera os resultados e o controle do Google Ads dos clientes.</p><Button size="sm" onClick={() => { setGoogle(!google); toast(google ? "Google desconectado (exemplo)." : "Google conectado (exemplo)."); }}>{google ? "Desconectar" : "Conectar"}</Button></div>
      </details>
      <p className="flex items-center gap-1.5 text-xs text-faint"><ShieldCheck size={13} aria-hidden />Alterações e aprovações ficam registradas na plataforma. Horário de Belém.</p>
    </div>
  );
}

/** Conjuntos e anúncios de uma campanha, com ligar/pausar e orçamento. */
export function DetalheCampanha({ campanha, onClose, onMudar }: { campanha?: Campanha; onClose: () => void; onMudar: (p: Partial<Campanha>) => void }) {
  const toast = useToast();
  const [off, setOff] = useState<string[]>([]);
  return (
    <Dialog open={!!campanha} onClose={onClose} title={campanha?.name ?? "Campanha"}>
      {campanha ? <div className="flex flex-col gap-3">
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><ClientTag id={campanha.client} />{campanha.net} Ads · {campanha.objective} · {brl(campanha.spend)} investidos · {campanha.leads} contatos</p>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); onMudar({ budget: Number(new FormData(e.currentTarget).get("v")) }); toast("Orçamento alterado (exemplo)."); }}>
          <Field label="Orçamento por dia (R$)">{(p) => <Input {...p} name="v" type="number" min={1} defaultValue={campanha.budget} />}</Field><Button type="submit">Salvar orçamento</Button>
        </form>
        <Switch label={campanha.on ? "Campanha ativa" : "Campanha pausada"} checked={campanha.on} onChange={(v) => onMudar({ on: v })} />
        {[["Conjunto: Belém, 25 a 55 anos", "Anúncio em vídeo", "Anúncio em imagem"], ["Conjunto: Público parecido", "Anúncio carrossel"]].map(([conjunto, ...ads]) => (
          <div key={conjunto} className="rounded-lg border border-line p-2">
            {[conjunto, ...ads].map((n, i) => <div key={n} className={i ? "ml-4 flex items-center justify-between gap-2 py-1" : "flex items-center justify-between gap-2 py-1 font-medium"}><span>{n}</span><Switch label={off.includes(n) ? "Pausado" : "Ativo"} checked={!off.includes(n)} onChange={(v) => setOff(v ? off.filter((x) => x !== n) : [...off, n])} /></div>)}
          </div>
        ))}
      </div> : null}
    </Dialog>
  );
}

/** Pedido pronto para a Emma ou outra IA preparar a campanha. */
export function PedidoDeCampanha() {
  const app = useApp();
  const toast = useToast();
  const [aberto, setAberto] = useState(false);
  const [pedido, setPedido] = useState<string | null>(null);
  return (
    <Toolbar>
      <Button icon={Sparkles} onClick={() => setAberto(true)}>Preparar campanha com a IA</Button>
      <FormDialog open={aberto} title="Preparar campanha com a IA" saveLabel="Montar pedido" onClose={() => setAberto(false)} initial={{ client: clientOf(app.client)?.name ?? CLIENTS[0].name }}
        fields={[{ key: "client", label: "Cliente", type: "select", options: CLIENTS.map((c) => c.name) }, { key: "canal", label: "Canal", type: "select", options: ["Meta Ads", "Google Ads"] }, { key: "objetivo", label: "Objetivo", type: "select", options: ["Captação de leads", "Mensagens", "Tráfego para o site", "Vendas"] }, { key: "texto", label: "O que divulgar, público e verba", type: "textarea", required: true }]}
        onSave={(v) => setPedido(`Prepare uma campanha de ${v.objetivo.toLowerCase()} no ${v.canal} para ${v.client}.\n${v.texto.trim()}\nCrie a campanha pausada e envie uma proposta de ativação para aprovação.`)} />
      <Dialog open={pedido !== null} onClose={() => setPedido(null)} title="Pedido pronto" footer={<Button variant="primary" onClick={() => { navigator.clipboard?.writeText(pedido ?? "").catch(() => {}); toast("Pedido copiado."); setPedido(null); }}>Copiar pedido</Button>}>
        <Textarea aria-label="Pedido para a IA" rows={6} value={pedido ?? ""} onChange={(e) => setPedido(e.target.value)} />
      </Dialog>
    </Toolbar>
  );
}
