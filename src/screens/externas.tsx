"use client";

import { ArrowLeft, CircleCheck, FileText, Lock, LogIn, LogOut, MessageCircle, Moon, Sun } from "lucide-react";
import { startTransition, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { CLIENTS, clientOf, dm, TODAY, type Task } from "@/lib/example";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, SearchInput, Select, Textarea } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { Card, EmptyState, ErrorState, LoadingRows, NoPermission } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { EXTERNAL_LIST, Frame } from "./externas-moldura";
import { SITE_VIEWS } from "./externas-site";
import { PostPreview } from "@/components/blocks";
import { ReportBody } from "./cliente";
import { bioSeed, exampleLeads, type BioEvents, type BioOrigin, type BioPage, type QuizLead } from "@/lib/bio";
import { useStored } from "@/lib/store";
import { FormRunner, themeStyle } from "@/components/forms/FormView";
import type { Origin, Submission } from "@/lib/forms";
import { routeOf, useEvents, useForms, useSubmissions } from "./formularios-dados";
import { ARTICLES, DOCS, type Article } from "./gestao";
import { ApprovalBadge } from "./tarefa";
import { SubscribeBox } from "./newsletter";
import { definirSenha, entrar, enviarLink, esqueciSenha, sair } from "@/acoes/login";
import { naConta, noPortal, responder } from "@/lib/dados-portal";
import { real } from "@/lib/dados-reais";
import { bioDoAutor, useBioPublica, useFormularioPublico, useMedirLeitura } from "@/lib/dados-publicos";
import { Rastreamento } from "@/lib/rastreio-formulario";



const Brand = ({ color = "var(--action)", letter, name }: { color?: string; letter: string; name: string }) => (
  <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white" style={{ background: color }}>{letter}</span><strong className="truncate">{name}</strong></span>
);
const SRV = () => <Brand letter="SRV" name="Grupo SRV" />;

const EXEMPLO = process.env.NEXT_PUBLIC_DADOS_EXEMPLO === "1";

/* ---------- Login e nova senha ---------- */
function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid flex-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="rail-gradient flex flex-col justify-between gap-6 p-6 text-white md:p-10">
        <strong className="text-lg">Grupo SRV</strong>
        <p className="max-w-xs text-2xl font-semibold leading-tight max-md:hidden">Tarefas, conteúdo e resultados de cada cliente no mesmo lugar.</p>
        <span className="text-xs text-white/85">{EXEMPLO ? "Versão de demonstração" : "app.gruposrv.com.br"}</span>
      </aside>
      <main className="flex items-center justify-center p-5"><div className="w-full max-w-sm">{children}</div></main>
    </div>
  );
}

function Login() {
  const app = useApp();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState<{ email?: string; pass?: string }>({});
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = { email: /\S+@\S+\.\S+/.test(email) ? undefined : "Informe um e-mail válido.", pass: pass ? undefined : "Informe a senha." };
    setError(next);
    if (next.email || next.pass) return;
    setPass("");
    const form = new FormData();
    form.set("email", email);
    form.set("senha", pass);
    startTransition(async () => {
      const r = await entrar(null, form);
      if (r?.erro) setError({ pass: r.erro });
    });
  };
  // O link para criar a senha nova chega por e-mail e abre a tela "Criar nova senha".
  const forgot = () => {
    if (EXEMPLO) { app.navigate("nova-senha"); return; }
    const form = new FormData();
    form.set("email", email);
    startTransition(async () => {
      const r = await esqueciSenha(null, form);
      if (r?.erro) setError({ email: r.erro }); else if (r?.ok) toast(r.ok);
    });
  };
  // Entrar sem senha: chega um link no e-mail (só para quem já tem conta).
  const magic = () => {
    if (EXEMPLO) { app.navigate("portal"); return; }
    const form = new FormData();
    form.set("email", email);
    startTransition(async () => {
      const r = await enviarLink(null, form);
      if (r?.erro) setError({ email: r.erro }); else if (r?.ok) toast(r.ok);
    });
  };
  return (
    <Frame screen="entrar" empty="Nenhuma conta foi encontrada." denied="Sua conta foi desativada. Fale com um administrador.">
      <AuthLayout>
        <h1 className="text-2xl font-semibold">Entrar</h1>
        <p className="mb-4 text-muted">{EXEMPLO ? "Demonstração: não use sua senha verdadeira. Nada é enviado." : "Bem-vindo de volta. Use o e-mail e a senha da sua conta."}</p>
        <form noValidate onSubmit={submit} className="flex flex-col gap-3">
          <Field label="E-mail" error={error.email}>{(p) => <Input {...p} type="email" autoComplete={EXEMPLO ? "off" : "username"} placeholder="voce@empresa.com.br" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Senha" error={error.pass}>{(p) => <Input {...p} type="password" autoComplete={EXEMPLO ? "off" : "current-password"} value={pass} onChange={(e) => setPass(e.target.value)} />}</Field>
          <Button type="submit" variant="primary" icon={LogIn}>Entrar</Button>
          {EXEMPLO ? <Button onClick={() => { app.setRole("Cliente"); app.navigate("portal"); }}>Ver como cliente</Button> : null}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <button type="button" onClick={forgot} className="rounded text-link underline max-md:min-h-9">Esqueci minha senha</button>
            <button type="button" onClick={magic} className="rounded text-link underline max-md:min-h-9">Entrar com um link por e-mail</button>
          </div>
        </form>
      </AuthLayout>
    </Frame>
  );
}

function NewPassword() {
  const app = useApp();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState(false);
  const toast = useToast();
  const short = a.length < 8, differ = a !== b;
  const save = () => {
    if (EXEMPLO) { setA(""); setB(""); setDone(true); return; }
    const form = new FormData();
    form.set("senha", a);
    form.set("confirmacao", b);
    startTransition(async () => { const r = await definirSenha(null, form); if (r?.erro) toast(r.erro); });
  };
  return (
    <Frame screen="nova-senha" empty="Não há pedido de nova senha." denied="Este link de senha expirou. Peça um novo.">
      <AuthLayout>
        {done ? (
          <div role="status" className="flex flex-col items-start gap-2"><CircleCheck size={32} aria-hidden className="text-ok" /><h1 className="text-2xl font-semibold">Senha criada</h1>{EXEMPLO ? <p className="text-muted">Demonstração: nenhuma senha foi salva.</p> : null}<Button variant="primary" onClick={() => app.navigate("entrar")}>Ir para o login</Button></div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">Criar nova senha</h1>
            {EXEMPLO ? <p className="mb-4 text-muted">Demonstração: não use uma senha verdadeira.</p> : null}
            <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!short && !differ) save(); }}>
              <Field label="Nova senha" hint="Pelo menos 8 caracteres." error={tried && short ? "A senha precisa de pelo menos 8 caracteres." : undefined}>{(p) => <Input {...p} type="password" autoComplete={EXEMPLO ? "off" : "new-password"} value={a} onChange={(e) => setA(e.target.value)} />}</Field>
              <Field label="Repita a senha" error={tried && differ ? "As duas senhas precisam ser iguais." : undefined}>{(p) => <Input {...p} type="password" autoComplete={EXEMPLO ? "off" : "new-password"} value={b} onChange={(e) => setB(e.target.value)} />}</Field>
              <Button type="submit" variant="primary">Salvar nova senha</Button>
            </form>
          </>
        )}
      </AuthLayout>
    </Frame>
  );
}

/* ---------- Aprovação de post (portal e link público) ---------- */
type PostTask = Task & { post: NonNullable<Task["post"]> };
const hasPost = (t: Task): t is PostTask => !!t.post && t.post.approval !== "rascunho";

function Approve({ task }: { task: PostTask }) {
  const app = useApp();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const { post } = task;
  const sending = useRef(false);
  const answer = async (patch: Partial<Task>, note: string, said: string) => {
    if (real()) { toast("Só o cliente responde por aqui. A equipe muda o post na tarefa."); return; }
    if (noPortal()) {
      if (sending.current) return;
      sending.current = true;
      const r = await responder(task.id, patch.post?.approval === "ajustes" ? "ajuste" : "aprovado", patch.post?.feedback);
      sending.current = false;
      if (!r.ok) { toast(r.erro ?? "Não foi possível enviar a resposta."); return; }
      said = r.ok;
    }
    app.patchTask(task.id, patch, note);
    toast(said);
  };
  return (
    <div className="grid items-start gap-4 md:grid-cols-[18rem_minmax(0,1fr)]">
      <PostPreview client={task.client} post={post} title={task.title} />
      <div className="flex min-w-0 flex-col gap-3">
        <div><h1 className="text-xl font-semibold">{task.title}</h1><p className="text-muted">{post.network}, {post.format}. Previsto para {dm(post.date)} às {post.time}.</p></div>
        <span><ApprovalBadge a={post.approval} /></span>
        {post.feedback ? <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn"><strong>Seu pedido:</strong> {post.feedback}</p> : null}
        {post.approval !== "aguardando" ? <p role="status" className="text-muted">{post.approval === "ajustes" ? "A equipe vai fazer os ajustes e enviar de novo." : "Este post não precisa mais da sua resposta."}</p> : asking ? (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) { setTried(true); return; } void answer({ status: "progresso", post: { ...post, approval: "ajustes", feedback: text.trim() } }, "cliente pediu ajustes", "Pedido enviado à equipe (exemplo)."); }}>
            <Field label="O que precisa mudar?" error={tried && !text.trim() ? "Escreva o que precisa mudar." : undefined}>{(p) => <Textarea {...p} autoFocus value={text} onChange={(e) => setText(e.target.value)} />}</Field>
            <div className="flex flex-wrap gap-2"><Button type="submit" variant="primary">Enviar pedido</Button><Button onClick={() => setAsking(false)}>Cancelar</Button></div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => void answer({ post: { ...post, approval: "agendado", feedback: undefined } }, "cliente aprovou o post", "Post aprovado (exemplo).")}>Aprovar post</Button><Button onClick={() => setAsking(true)}>Pedir ajustes</Button></div>
        )}
      </div>
    </div>
  );
}

/* ---------- Portal do cliente ---------- */
function usePortalClient(taskId?: string) {
  const app = useApp();
  const fromTask = app.tasks.find((t) => t.id === taskId)?.client;
  return app.client !== "all" ? app.client : fromTask || CLIENTS[0].id;
}

function Portal({ screen, client, tab, empty, children }: { screen: string; client: string; tab: string; empty: string; children: ReactNode }) {
  const app = useApp();
  const c = clientOf(client)!;
  return (
    <Frame screen={screen} empty={empty} denied="Você só pode ver o conteúdo da sua empresa.">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-2">
          <Brand color={c.color} letter={c.name[0]} name={c.name} />
          <label className="ml-auto flex items-center gap-2 text-xs text-faint"><span className="max-sm:sr-only">{EXEMPLO ? "Cliente (demonstração)" : "Cliente"}</span><span className="w-52"><Select aria-label="Cliente" value={client} onChange={(e) => { app.setClient(e.target.value); app.navigate(tab === "documentos" ? "portal-documentos" : "portal"); }}>{CLIENTS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></span></label>
          <Button size="sm" variant="ghost" icon={LogOut} onClick={() => { if (naConta()) { startTransition(() => sair()); return; } app.setRole("Administrador"); app.navigate("entrar"); }}>Sair</Button>
        </div>
        <div className="mx-auto max-w-4xl px-4"><Tabs label="Portal do cliente" value={tab} onChange={(v) => app.navigate(v === "posts" ? "portal" : "portal-documentos")} items={[{ id: "posts", name: "Posts" }, { id: "documentos", name: "Documentos" }]} /></div>
      </header>
      <main className="mx-auto w-full max-w-4xl p-4">{children}</main>
    </Frame>
  );
}

function PortalHome() {
  const app = useApp();
  const client = usePortalClient();
  const posts = app.tasks.filter((t): t is PostTask => hasPost(t) && t.client === client);
  const waiting = posts.filter((t) => t.post.approval === "aguardando");
  const rest = posts.filter((t) => t.post.approval !== "aguardando");
  const list = (items: PostTask[]) => (
    <ul className="grid gap-3 sm:grid-cols-2">{items.map((t) => (
      <li key={t.id}><button type="button" onClick={() => app.navigate("portal-post", t.id)} className="flex w-full flex-col items-start gap-1.5 rounded-xl border border-line bg-surface p-3 text-left hover:border-line-strong hover:bg-hover">
        <ApprovalBadge a={t.post.approval} /><strong>{t.title}</strong><span className="line-clamp-2 text-muted">{t.post.caption}</span><span className="text-xs text-faint">{t.post.network}, {dm(t.post.date)} às {t.post.time}</span>
      </button></li>
    ))}</ul>
  );
  return (
    <Portal screen="portal" tab="posts" client={client} empty="Nenhum post para aprovar no momento.">
      <h1 className="mb-2 text-xl font-semibold">Posts para aprovar</h1>
      {waiting.length ? list(waiting) : <Card><EmptyState icon={CircleCheck} title="Tudo respondido" text="Quando houver um post novo, ele aparece aqui." /></Card>}
      {rest.length ? <><h2 className="mb-2 mt-5 text-base font-semibold">Outros posts</h2>{list(rest)}</> : null}
    </Portal>
  );
}

function PortalPost({ param }: { param: string }) {
  const app = useApp();
  const fallback = app.tasks.find((t) => hasPost(t) && t.client === (app.client === "all" ? CLIENTS[0].id : app.client));
  const id = param || fallback?.id;
  const client = usePortalClient(id);
  const task = app.tasks.find((t) => t.id === id);
  return (
    <Portal screen="portal-post" tab="posts" client={client} empty="Este post ainda não tem conteúdo.">
      <Button variant="ghost" icon={ArrowLeft} className="mb-3" onClick={() => app.navigate("portal")}>Todos os posts</Button>
      {task && hasPost(task) && task.client === client ? <Approve task={task} /> : <Card><NoPermission text="Este post não está disponível no seu portal." /></Card>}
    </Portal>
  );
}

function PortalDocs({ param }: { param: string }) {
  const app = useApp();
  const client = usePortalClient();
  const docs = DOCS.filter((d) => d.client === client && d.portal);
  const doc = docs.find((d) => d.id === param);
  return (
    <Portal screen="portal-documentos" tab="documentos" client={client} empty="Nenhum documento foi compartilhado com você.">
      {doc ? (
        <>
          <Button variant="ghost" icon={ArrowLeft} className="mb-3" onClick={() => app.navigate("portal-documentos")}>Todos os documentos</Button>
          <article className="rounded-xl border border-line bg-surface p-5">
            <h1 className="mb-3 text-2xl font-semibold">{doc.title}</h1>
            {doc.pages.map((p) => <section key={p.id} className="mb-4"><h2 className="border-b border-line pb-1 text-base font-semibold">{p.title}</h2><div className="rich mt-2" dangerouslySetInnerHTML={{ __html: p.html }} /></section>)}
          </article>
        </>
      ) : docs.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">{docs.map((d) => <li key={d.id}><button type="button" onClick={() => app.navigate("portal-documentos", d.id)} className="flex w-full items-center gap-2 p-3 text-left hover:bg-hover"><FileText size={16} aria-hidden className="text-muted" /><span className="min-w-0 flex-1 font-medium">{d.title}</span><span className="text-xs text-faint">Atualizado em {dm(d.updated)}</span></button></li>)}</ul>
      ) : <Card><EmptyState icon={FileText} title="Sem documentos" text="Nenhum documento foi compartilhado com você." /></Card>}
    </Portal>
  );
}

/* ---------- Links públicos ---------- */
const Public = ({ screen, empty, denied, brand, width = "max-w-3xl", children }: { screen: string; empty: string; denied?: string; brand: ReactNode; width?: string; children: ReactNode }) => (
  <Frame screen={screen} empty={empty} denied={denied}>
    <header className="border-b border-line bg-surface"><div className={`mx-auto flex ${width} items-center gap-2 px-4 py-2`}>{brand}{EXEMPLO ? <span className="ml-auto shrink-0 text-xs text-faint">Dados de exemplo</span> : null}</div></header>
    <main className={`mx-auto w-full ${width} p-4`}>{children}</main>
  </Frame>
);

function ApprovalLink({ param }: { param: string }) {
  const app = useApp();
  const task = app.tasks.find((t) => t.id === param) ?? app.tasks.find((t) => t.post?.approval === "aguardando");
  return (
    <Public screen="link/aprovacao" empty="Não há post neste link." denied="Este link expirou. Peça um novo à sua agência." brand={<SRV />}>
      {task?.post ? <Approve task={task as PostTask} /> : <Card><EmptyState title="Não há post neste link" text="Peça um novo link à sua agência." /></Card>}
    </Public>
  );
}

function ReportLink({ param }: { param: string }) {
  const app = useApp();
  const id = clientOf(param) ? param : app.client !== "all" ? app.client : CLIENTS[0].id;
  return (
    <Public screen="link/relatorio" empty="O relatório deste mês ainda não foi gerado." width="max-w-4xl" brand={<SRV />}>
      <div className="no-print mb-3 flex justify-end"><Button onClick={() => window.print()}>Imprimir ou salvar em PDF</Button></div>
      <ReportBody client={id} />
    </Public>
  );
}

function PublicForm({ id, origin }: { id: string; origin: Origin }) {
  const app = useApp();
  const toast = useToast();
  const [forms] = useForms();
  const form = forms.find((f) => f.id === id)!;
  const [, setSubs] = useSubmissions(form);
  const [, setEvents] = useEvents(form.id);
  const c = clientOf(form.client);
  const publico = useFormularioPublico(form, toast);
  return (
    <Public screen="link/formulario" empty="Este formulário ainda não tem perguntas." denied="Este formulário foi encerrado." width="max-w-lg" brand={c ? <Brand color={c.color} letter={c.name[0]} name={c.name} /> : <SRV />}>
      {form.status !== "Publicado" ? <p role="note" className="mb-3 rounded-lg bg-warn-bg px-3 py-2 text-warn">Rascunho: só a equipe vê esta página. Nada é contado no relatório.</p> : null}
      <div className="overflow-hidden rounded-2xl border border-line" style={themeStyle(form)}>
        {publico ? <Rastreamento config={publico.config} /> : null}
        <FormRunner form={publico?.form ?? form} origin={origin} onNotice={toast} reais={publico ?? undefined}
          onView={form.status === "Publicado" ? () => setEvents((e) => ({ ...e, views: { ...e.views, [origin]: (e.views[origin] ?? 0) + 1 } })) : undefined}
          onReach={form.status === "Publicado" ? (stepId) => setEvents((e) => ({ ...e, reach: { ...e.reach, [stepId]: (e.reach[stepId] ?? 0) + 1 } })) : undefined}
          onSave={form.status === "Publicado" ? (sub: Submission, finished) => {
            setSubs((list) => [sub, ...list.filter((x) => x.id !== sub.id)]);
            if (finished && form.lead.task) {
              const name = Object.entries(sub.answers).find(([k]) => /nome/i.test(k))?.[1] ?? "sem nome";
              app.addTask({ title: `Novo lead: ${name}`, client: form.client, list: form.lead.list, owners: [form.lead.owner], description: `Formulário: ${form.name}\nOrigem: ${sub.origin}\n\n${Object.entries(sub.answers).map(([k, v]) => `- ${k}: ${v}`).join("\n")}`, department: "Comercial" });
            }
          } : undefined} />
      </div>
    </Public>
  );
}

function FormLink({ param }: { param: string }) {
  const [forms] = useForms();
  const [id, from] = param.split("|");
  const form = forms.find((f) => f.id === id) ?? forms.find((f) => f.status === "Publicado");
  if (!form) return <Public screen="link/formulario" empty="Não há formulário neste link." brand={<SRV />}><Card><EmptyState title="Formulário não encontrado" text="Peça um novo link." /></Card></Public>;
  return <PublicForm key={`${form.id}|${from ?? ""}`} id={form.id} origin={from === "bio" ? "Biolytics" : from === "anuncio" ? "Anúncios" : "Link comum"} />;
}

function Bio({ param: raw, quiz }: { param: string; quiz?: boolean }) {
  const [param, from] = raw.split("|");
  const app = useApp();
  const toast = useToast();
  const c = clientOf(param) ?? clientOf(app.client !== "all" ? app.client : CLIENTS[0].id)!;
  const [page] = useStored<BioPage>(`bio:${c.id}`, () => bioSeed(c.name));
  const [step, setStep] = useState(quiz ? 0 : -1);
  const [answers, setAnswers] = useState<string[]>([]);
  const [, setLeads] = useStored<QuizLead[]>(`quiz:${c.id}`, exampleLeads);
  const [, setEvents] = useStored<BioEvents>(`bio-eventos:${c.id}`, { visits: 0, clicks: {} });
  const origin: BioOrigin = from === "anuncio" ? "Anúncios" : from === "direto" ? "Link direto" : "Instagram";
  useEffect(() => { setEvents((e) => ({ ...e, visits: e.visits + 1 })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const click = (title: string) => setEvents((e) => ({ ...e, clicks: { ...e.clicks, [title]: (e.clicks[title] ?? 0) + 1 } }));
  const [typed, setTyped] = useState("");
  const [forms] = useForms();
  const linked = forms.filter((f) => f.client === c.id && f.bio && f.status === "Publicado");
  const link = "flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-surface px-3 font-medium hover:bg-hover";
  const answer = (v: string) => { const next = [...answers.slice(0, step), v]; setAnswers(next); setTyped(""); setStep(step + 1); if (step + 1 === page.questions.length) void publica?.concluir(next); if (step + 1 === page.questions.length) setLeads((l) => [{ id: `q${Date.now()}`, date: TODAY, origin, answers: next }, ...l]); };
  const q = page.questions[step];
  const options = q?.options.split("\n").map((o) => o.trim()).filter(Boolean) ?? [];
  // O primeiro link abre o quiz; os demais são links comuns.
  const start = () => { setAnswers([]); setStep(0); };
  const publica = useBioPublica(toast);
  return (
    <Public screen="link/bio" empty="Esta página ainda não tem links." denied="Esta página está fora do ar." width="max-w-sm" brand={<SRV />}>
      <div className="flex flex-col items-center gap-3 text-center">
        <span aria-hidden className="mt-2 flex size-20 items-center justify-center rounded-full text-3xl font-bold text-white" style={{ background: c.color }}>{c.name[0]}</span>
        <div><h1 className="text-xl font-semibold">{c.name}</h1><p className="text-muted">{publica ? c.segment : `${c.segment} em Belém (exemplo)`}</p></div>
        {step === -1 ? (
          <div className="flex w-full flex-col gap-2">
            {page.links.map((l, i) => (i === 0 ? <button key={i} type="button" onClick={() => { click(l.title); if (!publica?.tocar(i)) start(); }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-action px-3 font-semibold text-white hover:bg-action-hover"><MessageCircle size={17} aria-hidden />{l.title}</button>
              : <button key={i} type="button" className={link} onClick={() => { click(l.title); if (publica?.tocar(i)) return; toast(l.url ? `Demonstração: ${l.url} não é aberto.` : "Este link ainda não tem endereço."); }}>{l.title}</button>))}
            {linked.map((f) => <button key={f.id} type="button" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 bg-surface px-3 font-semibold hover:bg-hover" style={{ borderColor: f.theme.color }} onClick={() => app.navigate("link/formulario", routeOf(f, "Biolytics"))}><FileText size={16} aria-hidden />{f.bioLabel || f.name}</button>)}
            {!page.links.length && !linked.length ? <p className="text-muted">Esta página ainda não tem links.</p> : null}
          </div>
        ) : q ? (
          <fieldset className="flex w-full flex-col gap-2">
            <legend className="mb-1 w-full text-base font-semibold">{q.text}</legend>
            <p className="text-xs text-faint">Pergunta {step + 1} de {page.questions.length}</p>
            {options.length ? options.map((o) => <button key={o} type="button" className={link} onClick={() => answer(o)}>{o}</button>) : (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) answer(typed.trim()); }}><Input aria-label={q.text} value={typed} onChange={(e) => setTyped(e.target.value)} /><Button type="submit" variant="primary">Avançar</Button></form>
            )}
            <Button variant="ghost" onClick={() => setStep(step - 1)}>Voltar</Button>
          </fieldset>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <p className="font-semibold">Sua mensagem está pronta</p>
            <p className="rounded-xl bg-ok-bg p-3 text-left text-ok">{publica ? publica.mensagem ?? answers.join(". ") : `${page.final} ${answers.join(". ")}`}</p>
            <Button variant="primary" onClick={() => publica ? void publica.abrirWhatsapp(answers) : toast(`Demonstração: a conversa com ${page.phone || "o número"} não é aberta.`)}>Enviar no WhatsApp</Button>
            <Button variant="ghost" onClick={() => setStep(-1)}>Começar de novo</Button>
          </div>
        )}
      </div>
    </Public>
  );
}

const QuizLink = ({ param }: { param: string }) => <Bio param={`${param}|direto`} quiz />;

/* ---------- Blog ---------- */
const slugOf = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function useArticles() {
  const app = useApp();
  return ARTICLES.filter((a) => a.status === "Publicado" && (app.client === "all" || a.client === app.client)).sort((a, b) => b.date.localeCompare(a.date));
}

function Blog({ screen, empty, children }: { screen: string; empty: string; children: ReactNode }) {
  const app = useApp();
  const [q, setQ] = useState("");
  return (
    <Frame screen={screen} empty={empty} denied="Este blog ainda não está no ar.">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" onClick={() => app.navigate("blog-publico")} className="mr-auto rounded text-base font-semibold max-md:min-h-9">Blog de exemplo</button>
          <span className="w-52"><Select aria-label="Cliente" value={app.client} onChange={(e) => app.setClient(e.target.value)}><option value="all">Todos os clientes</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></span>
          <form role="search" className="w-56 max-sm:w-full" onSubmit={(e) => { e.preventDefault(); app.navigate("blog-publico-busca", q.trim()); }}><SearchInput aria-label="Buscar no blog" placeholder="Buscar no blog" value={q} onChange={(e) => setQ(e.target.value)} /></form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl p-4">{children}</main>
    </Frame>
  );
}

function Cards({ items, empty }: { items: Article[]; empty: string }) {
  const app = useApp();
  if (!items.length) return <Card><EmptyState title="Nenhum artigo" text={empty} /></Card>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">{items.map((a) => (
      <li key={a.id}><button type="button" onClick={() => app.navigate("blog-publico-artigo", a.id)} className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-line bg-surface text-left hover:border-line-strong">
        {a.cover ? <img src={a.cover} alt="" className="h-24 w-full object-cover" /> : <span aria-hidden className="h-24 w-full" style={{ background: `linear-gradient(150deg, ${clientOf(a.client)?.color ?? "#a3174f"}, #1c1d22 140%)` }} />}
        <span className="flex flex-col gap-1 p-3"><span className="text-xs text-faint">{a.category}, {dm(a.date)}</span><strong className="text-base leading-snug">{a.title}</strong><span className="text-muted">{a.excerpt}</span></span>
      </button></li>
    ))}</ul>
  );
}

function Categories() {
  const app = useApp();
  const all = useArticles();
  const names = [...new Set(all.map((a) => a.category))];
  return <nav aria-label="Categorias" className="mb-3 flex flex-wrap gap-2">{names.map((n) => <button key={n} type="button" aria-current={app.param === n ? "page" : undefined} onClick={() => app.navigate("blog-publico-categoria", n)} className="min-h-8 rounded-full border border-line-strong bg-surface px-3 hover:bg-hover aria-[current=page]:border-action aria-[current=page]:bg-tint aria-[current=page]:text-tint-ink max-md:min-h-10">{n}</button>)}</nav>;
}

function BlogHome() {
  return <Blog screen="blog-publico" empty="Nenhum artigo publicado ainda."><h1 className="mb-2 text-2xl font-semibold">Últimos artigos</h1><Categories /><Cards items={useArticles()} empty="Nenhum artigo publicado para este cliente." /><SubscribeBox /></Blog>;
}

function Post({ param }: { param: string }) {
  const app = useApp();
  const all = useArticles();
  const a = all.find((x) => x.id === param) ?? all[0];
  useMedirLeitura(a?.id);
  return (
    <Blog screen="blog-publico-artigo" empty="Este artigo ainda não tem texto.">
      {!a ? <Card><EmptyState title="Artigo não encontrado" text="Escolha outro cliente ou volte ao início." /></Card> : (
        <article className="mx-auto max-w-2xl">
          <button type="button" onClick={() => app.navigate("blog-publico-categoria", a.category)} className="rounded text-link underline max-md:min-h-9">{a.category}</button>
          <h1 className="mt-1 text-3xl font-semibold leading-tight">{a.title}</h1>
          <p className="mt-2 text-muted">Por <button type="button" onClick={() => app.navigate("blog-publico-autor", a.author)} className="rounded text-link underline">{a.author}</button> em {dm(a.date)}</p>
          {a.cover ? <img src={a.cover} alt="" className="mt-3 w-full rounded-xl" /> : null}
          <div className="rich mt-4 text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: a.body ?? `<p>${a.excerpt}</p><h2>Por que isso importa</h2><p>Texto de exemplo do artigo. Ele mostra como fica a leitura no computador e no celular.</p><ul><li>Comece pelo que a pessoa quer resolver.</li><li>Dê um exemplo do dia a dia.</li><li>Termine com um convite para conversar.</li></ul>` }} />
          <h2 className="mb-2 mt-8 text-base font-semibold">Leia também</h2>
          <Cards items={all.filter((x) => x.id !== a.id).slice(0, 2)} empty="Ainda não há outros artigos." />
          <SubscribeBox />
        </article>
      )}
    </Blog>
  );
}

function Author({ param }: { param: string }) {
  const all = useArticles();
  const name = param || all[0]?.author || "Ana Exemplo";
  return (
    <Blog screen="blog-publico-autor" empty="Este autor ainda não publicou.">
      <div className="mb-3"><h1 className="text-2xl font-semibold">{name}</h1><p className="text-muted">{bioDoAutor(name) ?? "Escreve sobre marketing e negócios locais. (exemplo)"}</p></div>
      <Cards items={all.filter((a) => a.author === name)} empty="Este autor ainda não publicou." />
    </Blog>
  );
}

function Category({ param }: { param: string }) {
  const all = useArticles();
  const name = param || all[0]?.category || "Energia";
  return <Blog screen="blog-publico-categoria" empty="Nenhum artigo nesta categoria."><h1 className="mb-2 text-2xl font-semibold">Categoria: {name}</h1><Categories /><Cards items={all.filter((a) => a.category === name)} empty="Nenhum artigo nesta categoria." /></Blog>;
}

function Search({ param }: { param: string }) {
  const all = useArticles();
  const k = slugOf(param);
  const found = k ? all.filter((a) => slugOf(`${a.title} ${a.excerpt} ${a.category}`).includes(k)) : all;
  return (
    <Blog screen="blog-publico-busca" empty="Digite uma palavra para buscar.">
      <h1 className="mb-1 text-2xl font-semibold">{param ? `Resultados para “${param}”` : "Buscar no blog"}</h1>
      <p role="status" className="mb-3 text-muted">{found.length === 1 ? "1 artigo" : `${found.length} artigos`}</p>
      <Cards items={found} empty="Tente outra palavra." />
    </Blog>
  );
}

const VIEW: Record<string, ComponentType<{ param: string }>> = {
  ...SITE_VIEWS,
  entrar: Login, "nova-senha": NewPassword, portal: PortalHome, "portal-post": PortalPost, "portal-documentos": PortalDocs,
  "link/aprovacao": ApprovalLink, "link/relatorio": ReportLink, "link/formulario": FormLink, "link/bio": Bio, "link/quiz": QuizLink,
  "blog-publico": BlogHome, "blog-publico-artigo": Post, "blog-publico-autor": Author, "blog-publico-categoria": Category, "blog-publico-busca": Search,
};
export const EXTERNAL_SCREENS = EXTERNAL_LIST.map(([id, name]) => ({ id, name, view: VIEW[id] }));
