"use client";

/** Páginas institucionais e de venda. Os textos são modelos para o Grupo SRV revisar. */
import { ME } from "@/lib/profile";
import { Calculator, Check, CircleCheck, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { brl, nf } from "@/lib/example";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card, Stat } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { decisaoClaude } from "@/lib/dados-publicos";
import { Frame } from "./externas-moldura";

const LINKS: [string, string][] = [["maquina-de-vendas", "Máquina de Vendas"], ["calculadora-roi", "Calculadora de ROI"], ["sobre", "Sobre"], ["privacidade", "Privacidade"], ["exclusao-de-dados", "Exclusão de dados"]];

function Site({ screen, width = "max-w-3xl", children }: { screen: string; width?: string; children: ReactNode }) {
  const app = useApp();
  return (
    <Frame screen={screen} empty="Esta página ainda não tem conteúdo." denied="Esta página não está disponível.">
      <header className="border-b border-line bg-surface">
        <div className={`mx-auto flex ${width} flex-wrap items-center gap-2 px-4 py-2`}>
          <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-action text-xs font-bold text-white">SRV</span><strong>Grupo SRV</strong>
          <nav aria-label="Páginas" className="ml-auto flex flex-wrap gap-x-3">{LINKS.map(([id, n]) => <button key={id} type="button" aria-current={screen === id ? "page" : undefined} onClick={() => app.navigate(id)} className="min-h-8 rounded text-muted hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-ink max-md:min-h-10">{n}</button>)}</nav>
        </div>
      </header>
      <main className={`mx-auto w-full ${width} p-4`}>{children}</main>
    </Frame>
  );
}

/** Formulário de contato das páginas de venda. */
function Contact({ id }: { id: string }) {
  const [v, setV] = useState({ name: "", phone: "" });
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <section id={id} aria-label="Falar com o Grupo SRV" className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-xl font-semibold">Quero conversar sobre o meu negócio</h2>
      {sent ? <p role="status" className="mt-2 flex items-center gap-2 text-ok"><CircleCheck size={18} aria-hidden />Recebemos seu contato. Nada é enviado nesta demonstração.</p> : (
        <form noValidate className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); setTried(true); if (v.name.trim() && v.phone.replace(/\D/g, "").length >= 10) setSent(true); }}>
          <Field label="Seu nome" error={tried && !v.name.trim() ? "Informe seu nome." : undefined}>{(p) => <Input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
          <Field label="WhatsApp" error={tried && v.phone.replace(/\D/g, "").length < 10 ? "Informe o número com DDD." : undefined}>{(p) => <Input {...p} type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />}</Field>
          <Button type="submit" variant="primary" className="self-end">Enviar</Button>
        </form>
      )}
    </section>
  );
}

const STAGES: [string, string][] = [["Público", "Quem compra, o que dói e o que a pessoa quer."], ["Jornada de compra", "Da descoberta à indicação, etapa por etapa."], ["Conteúdo", "O que publicar em cada momento da jornada."], ["Tráfego pago", "Anúncios para as pessoas certas, com verba acompanhada."], ["Comercial", "Atendimento e proposta sem deixar contato esfriar."], ["Treinamento de vendas", "A equipe preparada para fechar."]];
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

export function SalesMachine() {
  const app = useApp();
  return (
    <Site screen="maquina-de-vendas" width="max-w-4xl">
      <div className="rail-gradient rounded-2xl p-6 text-white md:p-10">
        <h1 className="max-w-xl text-3xl font-semibold leading-tight md:text-4xl">Máquina de Vendas: do primeiro contato à recompra</h1>
        <p className="mt-3 max-w-lg text-base text-white/90">Marketing e comercial trabalhando no mesmo funil, de ponta a ponta.</p>
        <div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => scrollTo("contato-v1")}>Quero conversar</Button><Button onClick={() => app.navigate("calculadora-roi")}>Calcular meu retorno</Button></div>
      </div>
      <h2 className="mb-3 mt-6 text-xl font-semibold">As seis partes da máquina</h2>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{STAGES.map(([t, d], i) => <li key={t} className="rounded-xl border border-line bg-surface p-3"><span className="text-xs text-faint">Parte {i + 1}</span><strong className="block text-base">{t}</strong><p className="text-muted">{d}</p></li>)}</ol>
      <Card title="Investimento" className="my-4"><p className="text-muted">Sob consulta. Defina aqui o valor e o que está incluído antes de publicar.</p></Card>
      <Contact id="contato-v1" />
    </Site>
  );
}

export function SalesMachineV2() {
  const app = useApp();
  return (
    <Site screen="maquina-de-vendas-v2" width="max-w-4xl">
      <div className="grid items-center gap-5 py-4 md:grid-cols-[1.1fr_.9fr]">
        <div>
          <h1 className="text-3xl font-semibold leading-tight md:text-4xl">Onde a sua venda está escapando?</h1>
          <p className="mt-3 text-base text-muted">A Máquina de Vendas mostra em qual etapa o cliente desiste e o que fazer em cada uma.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Button variant="primary" onClick={() => scrollTo("contato-v2")}>Pedir um diagnóstico</Button><Button onClick={() => app.navigate("calculadora-roi")}>Fazer a conta</Button></div>
        </div>
        <ol aria-label="Funil" className="flex flex-col gap-2">{["Descoberta", "Atração", "Consideração", "Ação", "Apologia"].map((s, i) => <li key={s} className="mx-auto flex justify-center rounded-lg bg-action py-2.5 font-semibold text-white" style={{ width: `${100 - i * 11}%` }}>{s}</li>)}</ol>
      </div>
      <Card title="Antes e depois de organizar o funil" className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className="mb-1 font-semibold">Sem a máquina</p><ul className="list-disc pl-5 text-muted"><li>Anúncio sem acompanhamento</li><li>Contato sem resposta</li><li>Ninguém sabe o custo por venda</li></ul></div>
          <div><p className="mb-1 font-semibold">Com a máquina</p><ul className="flex flex-col gap-1">{["Cada etapa com responsável", "Todo lead vira tarefa", "Custo por lead e por venda à vista"].map((x) => <li key={x} className="flex items-center gap-2"><Check size={15} aria-hidden className="text-ok" />{x}</li>)}</ul></div>
        </div>
      </Card>
      <Contact id="contato-v2" />
    </Site>
  );
}

export function RoiCalculator() {
  const [v, setV] = useState({ invest: "3000", cpl: "12", close: "8", ticket: "450", margin: "40" });
  const n = (k: keyof typeof v) => Math.max(0, Number(v[k]) || 0);
  const leads = n("cpl") ? Math.floor(n("invest") / n("cpl")) : 0;
  const sales = Math.floor((leads * Math.min(100, n("close"))) / 100);
  const revenue = sales * n("ticket"), profit = revenue * (Math.min(100, n("margin")) / 100) - n("invest");
  const roi = n("invest") ? (profit / n("invest")) * 100 : 0;
  const input = (k: keyof typeof v, label: string) => <Field label={label}>{(p) => <Input {...p} type="number" min={0} inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>;
  return (
    <Site screen="calculadora-roi">
      <h1 className="flex items-center gap-2 text-2xl font-semibold"><Calculator size={22} aria-hidden />Calculadora de ROI</h1>
      <p className="mb-3 text-muted">Uma estimativa a partir dos seus números. Não é promessa de resultado.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Seus números"><div className="flex flex-col gap-3">{input("invest", "Investimento em anúncios por mês (R$)")}{input("cpl", "Custo por contato (R$)")}{input("close", "Contatos que compram (%)")}{input("ticket", "Ticket médio (R$)")}{input("margin", "Margem sobre a venda (%)")}</div></Card>
        <div className="grid grid-cols-2 content-start gap-3"><Stat label="Contatos" value={nf(leads)} /><Stat label="Vendas" value={nf(sales)} /><Stat label="Receita" value={brl(revenue)} /><Stat label="Lucro após anúncios" value={brl(profit)} delta={profit >= 0 ? "Positivo" : "Negativo"} good={profit >= 0} /><div className="col-span-2"><Stat label="ROI" value={`${Math.round(roi)}%`} /></div></div>
      </div>
    </Site>
  );
}

export function About() {
  return (
    <Site screen="sobre">
      <h1 className="text-2xl font-semibold">Sobre o Grupo SRV</h1>
      <p className="mt-2 text-base leading-7">O Grupo SRV é uma empresa de marketing e estratégias de vendas de Belém (PA). Cuida do funil de ponta a ponta: público, jornada de compra, conteúdo, tráfego pago, comercial e treinamento de vendas.</p>
      <h2 className="mb-2 mt-5 text-base font-semibold">Como trabalhamos</h2>
      <ol className="flex flex-col gap-2">{STAGES.map(([t, d]) => <li key={t} className="rounded-xl border border-line bg-surface p-3"><strong>{t}.</strong> <span className="text-muted">{d}</span></li>)}</ol>
      <p className="mt-4 text-muted">Atuação em marketing digital desde 2020.</p>
    </Site>
  );
}

const PRIVACY: [string, string][] = [
  ["Quais dados tratamos", "Nome, contato e respostas enviadas em formulários; dados de acesso dos usuários da plataforma; e métricas das contas de anúncios e redes que o cliente conectar."],
  ["Para que usamos", "Atender pedidos, executar os serviços contratados, gerar relatórios e proteger o acesso à plataforma."],
  ["Com quem compartilhamos", "Com os serviços que o cliente conectar, como Meta e Google, e com fornecedores necessários para operar a plataforma. Não vendemos dados."],
  ["Por quanto tempo", "Pelo tempo do contrato e pelos prazos que a lei exigir. Depois, os dados são apagados ou tornados anônimos."],
  ["Seus direitos", "Pela LGPD, você pode pedir acesso, correção, portabilidade e exclusão, e retirar o consentimento."],
  ["Contato", "privacidade@exemplo.com.br (troque pelo endereço real antes de publicar)."],
];
export function Privacy() {
  const app = useApp();
  return (
    <Site screen="privacidade">
      <h1 className="text-2xl font-semibold">Política de privacidade</h1>
      <p role="note" className="my-3 rounded-lg bg-warn-bg px-3 py-2 text-warn">Modelo de texto. Um advogado precisa revisar antes de publicar.</p>
      {PRIVACY.map(([t, d]) => <section key={t} className="mb-3"><h2 className="text-base font-semibold">{t}</h2><p className="text-muted">{d}</p></section>)}
      <Button onClick={() => app.navigate("exclusao-de-dados")}>Pedir exclusão dos meus dados</Button>
    </Site>
  );
}

export function DataDeletion() {
  const [v, setV] = useState({ name: "", email: "", what: "Todos os meus dados", note: "" });
  const [ok, setOk] = useState(false);
  const [tried, setTried] = useState(false);
  const [protocol, setProtocol] = useState("");
  const emailOk = /\S+@\S+\.\S+/.test(v.email);
  return (
    <Site screen="exclusao-de-dados" width="max-w-xl">
      <h1 className="text-2xl font-semibold">Exclusão de dados</h1>
      {protocol ? (
        <div role="status" className="mt-3 flex flex-col gap-2 rounded-xl border border-line bg-surface p-4"><p className="flex items-center gap-2 font-semibold"><CircleCheck size={18} aria-hidden className="text-ok" />Pedido registrado</p><p>Protocolo <strong>{protocol}</strong>. Guarde este número. A equipe confirma pelo e-mail informado.</p><p className="text-xs text-faint">Demonstração: nada é apagado nem enviado.</p></div>
      ) : (
        <form noValidate className="mt-3 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" onSubmit={(e) => { e.preventDefault(); setTried(true); if (v.name.trim() && emailOk && ok) setProtocol(`SRV-${String(Date.now()).slice(-6)}`); }}>
          <Field label="Nome" error={tried && !v.name.trim() ? "Informe seu nome." : undefined}>{(p) => <Input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
          <Field label="E-mail usado no cadastro" error={tried && !emailOk ? "Informe um e-mail válido." : undefined}>{(p) => <Input {...p} type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />}</Field>
          <Field label="O que apagar">{(p) => <Select {...p} value={v.what} onChange={(e) => setV({ ...v, what: e.target.value })}>{["Todos os meus dados", "Só respostas de formulários", "Só o acesso por rede social", "Só meu cadastro de newsletter"].map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
          <Field label="Observação">{(p) => <Textarea {...p} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />}</Field>
          <Checkbox label="Entendo que a exclusão não pode ser desfeita" checked={ok} onChange={setOk} />
          {tried && !ok ? <p role="alert" className="text-bad">Marque a confirmação para continuar.</p> : null}
          <Button type="submit" variant="primary">Enviar pedido</Button>
        </form>
      )}
    </Site>
  );
}

const SCOPES = [["tarefas", "Ler e criar tarefas e clientes"], ["conteudo", "Ler posts, documentos e estratégia"], ["metricas", "Ler métricas de anúncios e redes"], ["publicar", "Preparar publicações e campanhas, sempre com a sua confirmação"]];
export function ClaudeConsent() {
  const app = useApp();
  const toast = useToast();
  const [allow, setAllow] = useState<string[]>(["tarefas", "conteudo", "metricas"]);
  const [result, setResult] = useState<"" | "sim" | "nao">("");
  const decidir = decisaoClaude();
  const responder = (sim: boolean) => { void decidir?.(sim, allow.some((x) => x === "tarefas" || x === "publicar")).catch(() => toast("Não foi possível responder ao pedido agora.")); };
  return (
    <Frame screen="autorizar-claude" empty="Não há pedido de acesso." denied="Este pedido de acesso expirou.">
      <main className="mx-auto w-full max-w-md p-4">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <ShieldCheck size={32} aria-hidden className="text-action" />
          {result ? (
            <div role="status" className="mt-2 flex flex-col gap-3"><h1 className="text-xl font-semibold">{result === "sim" ? "Acesso autorizado" : "Acesso negado"}</h1><p className="text-muted">{result === "sim" ? "Você pode retirar o acesso em Configurações, em Integrações." : "Nada foi liberado."} Demonstração: nenhuma conexão é criada.</p><Button onClick={() => app.navigate("integracoes")}>Voltar para a plataforma</Button></div>
          ) : (
            <>
              <h1 className="mt-2 text-xl font-semibold">O Claude quer acessar a plataforma do Grupo SRV</h1>
              <p className="text-muted">Entrando como {ME}. Escolha o que liberar.</p>
              <div className="my-3 flex flex-col divide-y divide-line">{SCOPES.map(([id, n]) => <div key={id} className="py-2"><Checkbox label={n} checked={allow.includes(id)} onChange={(v) => setAllow(v ? [...allow, id] : allow.filter((x) => x !== id))} /></div>)}</div>
              <div className="flex justify-end gap-2"><Button onClick={() => decidir ? responder(false) : setResult("nao")}>Negar</Button><Button variant="primary" disabled={!allow.length} onClick={() => { if (decidir) { responder(true); return; } setResult("sim"); toast("Acesso de demonstração autorizado."); }}>Autorizar</Button></div>
            </>
          )}
        </div>
      </main>
    </Frame>
  );
}

export const SITE_LIST: [string, string][] = [["maquina-de-vendas", "Máquina de Vendas"], ["maquina-de-vendas-v2", "Máquina de Vendas V2"], ["calculadora-roi", "Calculadora de ROI"], ["sobre", "Sobre"], ["privacidade", "Privacidade"], ["exclusao-de-dados", "Exclusão de dados"], ["autorizar-claude", "Autorização de acesso do Claude"]];
export const SITE_VIEWS = { "maquina-de-vendas": SalesMachine, "maquina-de-vendas-v2": SalesMachineV2, "calculadora-roi": RoiCalculator, sobre: About, privacidade: Privacy, "exclusao-de-dados": DataDeletion, "autorizar-claude": ClaudeConsent };
