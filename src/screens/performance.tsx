"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { brl, clientOf, nf, series, TODAY } from "@/lib/example";
import { Checkbox, Field, Select } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { copyText } from "./cliente";
import { Card, Stat } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Crud, Grid, Table, Toolbar } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { CanaisDoCliente, EnviarAoCliente, Funis, LancarMes, MesAMes, PanoramaMensal, Projecao, SeletorMes } from "./performance-extra";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const pct = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;

function Campaigns({ seed, names, scale }: { seed: number; names: string[]; scale: number }) {
  const rows = names.map((name, i) => { const spend = series(seed + i, 1, 900 * scale)[0], clicks = series(seed + i + 9, 1, 620 * scale)[0], leads = Math.max(1, series(seed + i + 4, 1, 45 * scale)[0]); return { id: name, name, spend, impressions: clicks * 38, clicks, leads }; });
  return <Table label="Campanhas" rows={rows} columns={[
    { id: "n", name: "Campanha", render: (r) => r.name, sort: (r) => r.name }, { id: "s", name: "Investimento", align: "right", render: (r) => brl(r.spend), sort: (r) => r.spend },
    { id: "i", name: "Impressões", align: "right", render: (r) => nf(r.impressions), sort: (r) => r.impressions }, { id: "c", name: "Cliques", align: "right", render: (r) => nf(r.clicks), sort: (r) => r.clicks },
    { id: "ctr", name: "CTR", align: "right", render: (r) => pct((r.clicks / r.impressions) * 100) }, { id: "l", name: "Contatos", align: "right", render: (r) => nf(r.leads), sort: (r) => r.leads },
    { id: "cpl", name: "Custo por contato", align: "right", render: (r) => brl(r.spend / r.leads), sort: (r) => r.spend / r.leads },
  ]} />;
}

export function PerformanceScreen() {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState("resumo");
  const [days, setDays] = useState(30);
  const [exporting, setExporting] = useState(false);
  const [mes, setMes] = useState(11);
  const [format, setFormat] = useState("pdf");
  const [parts, setParts] = useState(["Resumo", "Meta Ads", "Google Ads", "Orgânico"]);
  const c = clientOf(app.client);
  const seed = c ? c.name.length : 2, scale = c ? 1 : 5;
  const labels = Array.from({ length: days }, (_, i) => `D${i + 1}`);
  const leads = series(seed, days, 8 * scale), spend = series(seed + 1, days, 90 * scale), organic = series(seed + 2, days, 700 * scale), paid = series(seed + 3, days, 1100 * scale);
  const revenue = sum(leads) * 45, cost = sum(spend);
  const months = ["Jul", "Ago", "Set", "Out", "Nov", "Dez", "Jan", "Fev", "Mar"];
  const monthly = series(seed + 5, 9, 210 * scale, 0.1);
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        <span className="w-44"><Select aria-label="Período" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option></Select></span>
        <SeletorMes mes={mes} onChange={setMes} />
        <span className="ml-auto flex gap-2"><EnviarAoCliente cliente={app.client} mes={mes} /><Button icon={Download} onClick={() => setExporting(true)}>Exportar</Button></span>
      </Toolbar>
      <Dialog open={exporting} onClose={() => setExporting(false)} title="Exportar performance" footer={<><Button onClick={() => setExporting(false)}>Cancelar</Button><Button variant="primary" disabled={!parts.length} onClick={() => {
        setExporting(false);
        if (format === "pdf") { window.setTimeout(() => window.print(), 100); return; }
        const rows = [["Indicador", "Valor"], ["Cliente", c?.name ?? "Todos"], ["Período", `${days} dias`], ["Seções", parts.join(", ")], ["Investimento", brl(cost)], ["Contatos", nf(sum(leads))], ["Custo por contato", brl(cost / sum(leads))], ["Receita estimada", brl(revenue)]];
        copyText(rows.map((r) => r.join(";")).join("\n"), toast);
      }}>{format === "pdf" ? "Imprimir ou salvar PDF" : "Copiar CSV"}</Button></>}>
        <div className="flex flex-col gap-3">
          <p className="text-muted">{c?.name ?? "Todos os clientes"}, últimos {days} dias.</p>
          <Field label="Formato">{(p) => <Select {...p} value={format} onChange={(e) => setFormat(e.target.value)}><option value="pdf">PDF (impressão)</option><option value="csv">CSV (planilha)</option></Select>}</Field>
          <fieldset className="flex flex-col gap-1.5"><legend className="mb-1 text-xs font-medium text-muted">Seções</legend>{["Resumo", "Evolução", "Projeção", "Meta Ads", "Google Ads", "Orgânico", "Google Meu Negócio", "Lançamentos"].map((x) => <Checkbox key={x} label={x} checked={parts.includes(x)} onChange={(v) => setParts(v ? [...parts, x] : parts.filter((y) => y !== x))} />)}</fieldset>
        </div>
      </Dialog>
      <Tabs label="Seções de performance" value={tab} onChange={setTab} items={[["resumo", "Resumo"], ["evolucao", "Evolução"], ["projecao", "Projeção"], ["meta", "Meta Ads"], ["google", "Google Ads"], ["organico", "Orgânico"], ["gmn", "Google Meu Negócio"], ["lancamentos", "Lançamentos"]].map(([id, name]) => ({ id, name }))} />
      {tab === "resumo" ? (
        <>
          <Grid min="11rem"><Stat label="Investimento" value={brl(cost)} delta="4% acima do plano" /><Stat label="Contatos" value={nf(sum(leads))} delta="11% acima" good /><Stat label="Custo por contato" value={brl(cost / sum(leads))} delta="6% menor" good /><Stat label="Receita estimada" value={brl(revenue)} delta="8% acima" good /><Stat label="Retorno (ROAS)" value={`${(revenue / cost).toFixed(1).replace(".", ",")}x`} delta="0,3 acima" good /></Grid>
          <Grid min="24rem">
            <Card title="Contatos por dia"><Chart title="Contatos por dia" labels={labels} series={[{ name: "Contatos", values: leads }]} /></Card>
            <Card title="Contatos por origem"><HBars rows={[{ label: "Meta Ads", value: Math.round(sum(leads) * 0.52) }, { label: "Google Ads", value: Math.round(sum(leads) * 0.27) }, { label: "Orgânico", value: Math.round(sum(leads) * 0.14) }, { label: "Google Meu Negócio", value: Math.round(sum(leads) * 0.07) }]} /></Card>
          </Grid>
          {c ? <CanaisDoCliente verAba={setTab} /> : <PanoramaMensal mes={mes} />}
        </>
      ) : null}
      {tab === "evolucao" ? <><Card title="Alcance orgânico e pago"><Chart title="Alcance por dia" height={240} labels={labels} series={[{ name: "Pago", values: paid }, { name: "Orgânico", values: organic }]} /></Card><Grid min="24rem"><Card title="Investimento por dia"><Chart title="Investimento por dia" format={brl} type="bar" labels={labels} series={[{ name: "Investimento", values: spend }]} /></Card><Card title="Custo por contato"><Chart title="Custo por contato por dia" format={brl} labels={labels} series={[{ name: "Custo por contato", values: spend.map((s, i) => Math.round(s / Math.max(1, leads[i]))) }]} /></Card></Grid><MesAMes cliente={app.client} /></> : null}
      {tab === "projecao" ? <Projecao key={app.client} cliente={app.client} /> : null}
      {tab === "projecao" ? (
        <Card title="Projeção de contatos">
          <Chart title="Contatos por mês com projeção" height={240} labels={months} dashedFrom={6} series={[{ name: "Contatos por mês", values: monthly }]} />
          <p className="mt-2 text-muted">A linha tracejada é a projeção de janeiro a março, mantido o ritmo dos últimos seis meses. É uma estimativa sobre dados de exemplo.</p>
        </Card>
      ) : null}
      {tab === "meta" ? <><Grid min="11rem"><Stat label="Investimento" value={brl(cost * 0.65)} /><Stat label="Alcance" value={nf(sum(paid) * 0.7)} /><Stat label="Contatos" value={nf(sum(leads) * 0.52)} delta="9% acima" good /></Grid><Campaigns seed={seed} scale={scale} names={["Mensagens no WhatsApp", "Remarketing 30 dias", "Alcance local"]} /><Funis />{c ? null : <PanoramaMensal mes={mes} />}</> : null}
      {tab === "google" ? <><Grid min="11rem"><Stat label="Investimento" value={brl(cost * 0.35)} /><Stat label="Cliques" value={nf(sum(paid) * 0.03)} /><Stat label="Contatos" value={nf(sum(leads) * 0.27)} delta="3% abaixo" /></Grid><Campaigns seed={seed + 20} scale={scale * 0.7} names={["Pesquisa: marca", "Pesquisa: serviço em Belém", "Performance Max"]} /></> : null}
      {tab === "organico" ? <><Grid min="11rem"><Stat label="Alcance" value={nf(sum(organic))} delta="14% acima" good /><Stat label="Interações" value={nf(sum(organic) * 0.06)} delta="5% acima" good /><Stat label="Novos seguidores" value={nf(sum(organic) * 0.004)} delta="2% abaixo" /></Grid><Card title="Alcance orgânico por dia"><Chart title="Alcance orgânico" type="bar" labels={labels} series={[{ name: "Alcance", values: organic }]} /></Card></> : null}
      {tab === "gmn" ? <><Grid min="11rem"><Stat label="Visualizações do perfil" value={nf(sum(organic) * 0.3)} delta="7% acima" good /><Stat label="Ligações" value={nf(sum(leads) * 0.2)} /><Stat label="Pedidos de rota" value={nf(sum(leads) * 0.35)} /><Stat label="Cliques no site" value={nf(sum(leads) * 0.6)} /></Grid><Card title="Ações no perfil por dia"><Chart title="Ações no perfil" labels={labels} series={[{ name: "Ligações", values: series(seed + 8, days, 3 * scale) }, { name: "Rotas", values: series(seed + 9, days, 5 * scale) }]} /></Card></> : null}
      {tab === "lancamentos" ? (
        <>
          <LancarMes cliente={app.client} mes={mes} />
          <p className="text-muted">Registro manual de vendas e resultados que não chegam sozinhos das plataformas.</p>
          <Crud noun="lançamento" fields={[{ key: "data", label: "Data", type: "date", required: true }, { key: "tipo", label: "Tipo", type: "select", options: ["Venda", "Contato", "Agendamento", "Investimento"] }, { key: "origem", label: "Origem", type: "select", options: ["Meta Ads", "Google Ads", "Orgânico", "Indicação", "Loja"] }, { key: "valor", label: "Valor (R$)", type: "number", required: true }]}
            initial={[{ data: TODAY, tipo: "Venda", origem: "Meta Ads", valor: "1900" }, { data: "2026-12-23", tipo: "Venda", origem: "Indicação", valor: "740" }, { data: "2026-12-20", tipo: "Agendamento", origem: "Orgânico", valor: "0" }]} />
        </>
      ) : null}
    </div>
  );
}
