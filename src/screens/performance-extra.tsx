"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { Table } from "@/components/blocks";
import { useApp } from "@/components/shell/app-context";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { brl, CLIENTS, clientOf, nf, series } from "@/lib/example";
import { useStored } from "@/lib/store";
import { copyText } from "./cliente";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const NOMES_DOS_MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
type Lancamento = { faturamento: number; vendas: number | null };
const vezes = (n: number) => `${n.toFixed(1).replace(".", ",")}x`;

function mesDe(semente: number, i: number, escala: number) {
  const meta = series(semente + i, 1, 1400 * escala)[0], google = series(semente + i + 3, 1, 700 * escala)[0];
  const leads = Math.max(1, series(semente + i + 5, 1, 120 * escala)[0]), organicos = series(semente + i + 7, 1, 22 * escala)[0];
  return { meta, google, leads, organicos, perfil: series(semente + i + 11, 1, 90 * escala)[0], bio: series(semente + i + 13, 1, 140 * escala)[0], faturamento: series(semente + i + 15, 1, 9800 * escala)[0], vendas: Math.max(1, series(semente + i + 17, 1, 18 * escala)[0]) };
}

function TabelaMeses({ rotulo, linhas, onOpen }: { rotulo: string; linhas: ({ id: string; nome: string } & ReturnType<typeof mesDe>)[]; onOpen?: (id: string) => void }) {
  return <Table label={rotulo} rows={linhas} onOpen={onOpen ? (r) => onOpen(r.id) : undefined} columns={[
    { id: "n", name: rotulo, render: (r) => r.nome }, { id: "t", name: "Investido total", align: "right", render: (r) => brl(r.meta + r.google), sort: (r) => r.meta + r.google },
    { id: "m", name: "Meta", align: "right", render: (r) => brl(r.meta) }, { id: "g", name: "Google", align: "right", render: (r) => brl(r.google) },
    { id: "l", name: "Leads pagos", align: "right", render: (r) => nf(r.leads), sort: (r) => r.leads }, { id: "p", name: "Cliques perfil IG", align: "right", render: (r) => nf(r.perfil) }, { id: "b", name: "Cliques na bio", align: "right", render: (r) => nf(r.bio) },
    { id: "o", name: "Leads orgânicos", align: "right", render: (r) => nf(r.organicos) }, { id: "c", name: "CPL", align: "right", render: (r) => brl((r.meta + r.google) / r.leads) },
    { id: "f", name: "Faturamento", align: "right", render: (r) => brl(r.faturamento), sort: (r) => r.faturamento }, { id: "v", name: "Vendas", align: "right", render: (r) => nf(r.vendas) }, { id: "r", name: "ROAS", align: "right", render: (r) => vezes(r.faturamento / Math.max(1, r.meta + r.google)) },
  ]} />;
}

export function PanoramaMensal({ mes }: { mes: number }) {
  const app = useApp();
  return <Card title={`Panorama de ${NOMES_DOS_MESES[mes]}`}><TabelaMeses rotulo="Cliente" onOpen={(id) => app.setClient(id)} linhas={CLIENTS.map((c, i) => ({ id: c.id, nome: c.name, ...mesDe(i + 2, mes, 1) }))} /></Card>;
}

export function MesAMes({ cliente }: { cliente: string }) {
  const semente = clientOf(cliente)?.name.length ?? 2;
  return <Card title="Mês a mês"><TabelaMeses rotulo="Mês" linhas={MESES.map((m, i) => ({ id: m, nome: m, ...mesDe(semente, i, 1) })).reverse()} /></Card>;
}

const CANAIS: [string, string, [string, string][]][] = [
  ["meta", "Meta Ads", [["Investido", "R$ 1.420"], ["Leads", "96"], ["CPL", "R$ 14,79"]]], ["google", "Google Ads", [["Investido", "R$ 710"], ["Conversões", "31"], ["Custo por conversão", "R$ 22,90"]]],
  ["organico", "Orgânico (Instagram)", [["Alcance", "18.400"], ["Interações", "1.120"], ["Seguidores ganhos", "112"]]], ["gmn", "Google Meu Negócio", [["Nota", "★ 4,8"], ["Avaliações", "214"], ["Posição média no mapa", "3º"]]],
  ["biolytics", "Biolytics · link da bio", [["Cliques", "486"], ["Leads do quiz", "23"], ["Botão mais tocado", "WhatsApp"]]], ["campanhas", "Campanhas do período", [["Mensagens no WhatsApp", "R$ 920"], ["Pesquisa em Belém", "R$ 610"]]],
];

export function CanaisDoCliente({ verAba }: { verAba: (aba: string) => void }) {
  const app = useApp();
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CANAIS.map(([id, nome, linhas]) => (
          <Card key={id} title={nome}>
            <dl className="flex flex-col gap-1">{linhas.map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => (id === "biolytics" ? app.navigate("biolytics") : verAba(id === "campanhas" ? "meta" : id))}>Ver detalhes</Button>
          </Card>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Destaques do período"><ul className="flex flex-col gap-1.5"><li className="rounded-lg bg-ok-bg px-2 py-1 text-ok">Custo por contato caiu 6% (exemplo).</li><li className="rounded-lg bg-ok-bg px-2 py-1 text-ok">Alcance orgânico 14% acima (exemplo).</li></ul></Card>
        <Card title="Pontos de atenção (só para a equipe)"><ul className="flex flex-col gap-1.5"><li className="rounded-lg bg-warn-bg px-2 py-1 text-warn">3 comentários sem resposta há mais de um dia (exemplo).</li></ul></Card>
      </div>
    </>
  );
}

export function Funis() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {[["Funil de captação", [["Impressões", "32.400"], ["Cliques", "910"], ["Leads", "96"]]], ["Funil de reconhecimento", [["Impressões", "41.800"], ["Cliques no link", "620"], ["Visitas ao perfil", "410"], ["Seguidores", "112"]]]].map(([titulo, etapas]) => (
        <Card key={titulo as string} title={titulo as string}>
          {(etapas as string[][]).map(([n, v], i) => <div key={n} className="mx-auto mb-1 flex justify-between rounded-lg bg-tint px-3 py-1.5 text-tint-ink" style={{ width: `${100 - i * 14}%` }}><span>{n}</span><strong>{v}</strong></div>)}
        </Card>
      ))}
    </div>
  );
}

export function Projecao({ cliente }: { cliente: string }) {
  const base = mesDe(clientOf(cliente)?.name.length ?? 2, 11, cliente === "all" ? 5 : 1);
  const [a, setA] = useState({ inv: 20, org: 15, conv: 10 });
  const inv = base.meta + base.google, ticket = base.faturamento / base.vendas, conv = base.vendas / (base.leads + base.organicos);
  const cenario = (nome: string, i: number, o: number, c: number) => {
    const investimento = inv * (1 + i / 100) * 3, leads = (base.leads * (1 + i / 100) + base.organicos * (1 + o / 100)) * 3, vendas = leads * conv * (1 + c / 100), faturamento = vendas * ticket;
    return { id: nome, nome, investimento, leads, vendas, faturamento };
  };
  const cenarios = [cenario("Manter o ritmo", 0, 0, 0), cenario("Investir mais", a.inv, 0, 0), cenario("Mais orgânico", 0, a.org, 0), cenario("Converter melhor", 0, 0, a.conv), cenario("Fazer tudo junto", a.inv, a.org, a.conv)];
  return (
    <>
      <Card title="Os próximos 3 meses">
        <form className="mb-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setA({ inv: Number(f.get("inv")), org: Number(f.get("org")), conv: Number(f.get("conv")) }); }}>
          {([["inv", "Investir a mais (%)"], ["org", "Leads orgânicos a mais (%)"], ["conv", "Conversão melhor (%)"]] as const).map(([k, n]) => <Field key={k} label={n}>{(p) => <Input {...p} name={k} type="number" defaultValue={a[k]} className="!w-32" />}</Field>)}
          <Button type="submit">Recalcular</Button>
        </form>
        <Table label="Cenários" rows={cenarios} columns={[
          { id: "n", name: "Cenário", render: (r) => r.nome }, { id: "i", name: "Investimento", align: "right", render: (r) => brl(r.investimento) }, { id: "l", name: "Leads", align: "right", render: (r) => nf(r.leads) }, { id: "v", name: "Vendas", align: "right", render: (r) => nf(r.vendas) },
          { id: "f", name: "Faturamento", align: "right", render: (r) => brl(r.faturamento) }, { id: "r", name: "ROAS", align: "right", render: (r) => vezes(r.faturamento / r.investimento) }, { id: "c", name: "CPA", align: "right", render: (r) => brl(r.investimento / Math.max(1, r.vendas)) },
          { id: "d", name: "Diferença", align: "right", render: (r) => brl(r.faturamento - cenarios[0].faturamento) },
        ]} />
      </Card>
      <Card title="Insights e recomendações"><p>Fazendo tudo junto, o faturamento em 3 meses fica {brl(cenarios[4].faturamento - cenarios[0].faturamento)} acima de manter o ritmo (estimativa sobre dados de exemplo).</p></Card>
    </>
  );
}

export function LancarMes({ cliente, mes }: { cliente: string; mes: number }) {
  const toast = useToast();
  const [l, setL] = useStored<Record<string, Lancamento>>("performance:lancamentos", {});
  const c = clientOf(cliente);
  if (!c) return <Card title="Lançar o mês"><p className="text-muted">Escolha um cliente para lançar o faturamento do mês.</p></Card>;
  const chave = `${cliente}:${mes}`, atual = l[chave];
  return (
    <Card title={`Lançar o mês · ${NOMES_DOS_MESES[mes]}`}>
      <form key={chave} className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setL((a) => ({ ...a, [chave]: { faturamento: Number(f.get("fat")), vendas: f.get("vendas") ? Number(f.get("vendas")) : null } })); toast("Mês lançado (exemplo)."); }}>
        <Field label="Faturamento (obrigatório)">{(p) => <Input {...p} name="fat" type="number" min={0} required defaultValue={atual?.faturamento} />}</Field>
        <Field label="Vendas (opcional)">{(p) => <Input {...p} name="vendas" type="number" min={0} defaultValue={atual?.vendas ?? ""} />}</Field>
        <Button type="submit" variant="primary">Salvar o mês</Button>
      </form>
      <p className="mt-2 text-xs text-faint">{atual ? `Lançado: ${brl(atual.faturamento)}${atual.vendas === null ? "" : ` e ${atual.vendas} vendas`}.` : "Ainda não lançado."} Só a equipe vê.</p>
    </Card>
  );
}

export function EnviarAoCliente({ cliente, mes }: { cliente: string; mes: number }) {
  const toast = useToast();
  const [aberto, setAberto] = useState(false);
  const c = clientOf(cliente);
  const link = `https://app.example/r/${cliente}-${mes + 1}`;
  const texto = `Olá! Segue o relatório de ${NOMES_DOS_MESES[mes].toLowerCase()} da ${c?.name ?? "sua empresa"}: ${link}`;
  if (!c) return null;
  return (
    <>
      <Button icon={Send} onClick={() => setAberto(true)}>Enviar ao cliente</Button>
      <Dialog open={aberto} onClose={() => setAberto(false)} title={`Enviar relatório · ${c.name}`} footer={<><Button onClick={() => copyText(link, toast)}>Copiar link</Button><Button onClick={() => copyText(texto, toast)}>Copiar texto</Button><Button variant="primary" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noreferrer")}>Abrir no WhatsApp</Button></>}>
        <Field label="Texto do WhatsApp">{(p) => <Textarea {...p} rows={4} defaultValue={texto} />}</Field>
      </Dialog>
    </>
  );
}

export function SeletorMes({ mes, onChange }: { mes: number; onChange: (m: number) => void }) {
  return <Select aria-label="Mês" value={mes} onChange={(e) => onChange(Number(e.target.value))} className="!w-36">{NOMES_DOS_MESES.map((n, i) => <option key={n} value={i}>{n}</option>)}</Select>;
}
