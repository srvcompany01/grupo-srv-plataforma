"use client";

import { DeleteButton } from "@/components/blocks";
import { ArrowDown, ArrowUp, Copy, CopyPlus, Download, ExternalLink, Folder, List, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { salvarCoresAcao } from "@/acoes/config/personalizacao";
import { CORES_PADRAO, CORES_DE_FUNDO, contrasteComBranco, fundoLegivel, type Cores } from "@/dominio/cores";
import { cn } from "@/lib/cn";
import { aplicarCores, coresAtuais } from "@/lib/cores";
import { real } from "@/lib/dados-reais";
import { brl, CLIENTS, nf, PEOPLE, series, SPACES } from "@/lib/example";
import { Badge, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { CLIENT_FIELDS, STANDARD_OPTIONS, type CustomField, type FieldKind } from "@/lib/lists";
import { touch, useStored } from "@/lib/store";
import { INTEGRATIONS, integrationSeed, SYNC, type Link } from "@/lib/integrations";
import { FIELD_TYPES, FieldIcon } from "./campos";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Confirm, Crud, FormDialog, Grid, Table, Toolbar } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { copyText } from "./cliente";

const AdminOnly = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col gap-3">{children}</div>;

const USERS = () => [...PEOPLE.map((p, i) => ({ nome: p, email: `${p.split(" ")[0].toLowerCase()}@exemplo.com.br`, papel: i === 0 ? "Administrador" : i === 1 ? "Gestor" : "Membro", cliente: "Nenhum", ativo: "Sim" })), { nome: "Marina Exemplo", email: "marina@exemplo.com.br", papel: "Cliente", cliente: "Padaria Aurora", ativo: "Sim" }].map((u, i) => ({ ...u, id: String(i) }) as Record<string, string> & { id: string });
const ROLE_OPTIONS = ["Administrador", "Gestor", "Membro", "Cliente"];

export function UsersScreen() {
  const app = useApp();
  const toast = useToast();
  const [users, setUsers] = useStored("cadastro:usuário", USERS);
  const [invite, setInvite] = useState(app.param === "convidar");
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState("Membro");
  const [message, setMessage] = useState("Você foi convidado para a plataforma do Grupo SRV.");
  const list = emails.split(/[\s,;]+/).filter((e) => /\S+@\S+\.\S+/.test(e));
  const pending = users.filter((u) => u.convite === "Pendente");
  const send = () => {
    setUsers([...users, ...list.map((email, i) => ({ id: `u${Date.now()}${i}`, nome: email.split("@")[0], email, papel: role, cliente: "Nenhum", ativo: "Não", convite: "Pendente" }))]);
    setEmails(""); setInvite(false); toast(real() ? "Enviando o convite…" : "Convite registrado. Nada é enviado nesta demonstração.");
  };
  return (
    <AdminOnly>
      {pending.length ? (
        <Card title={`Convites pendentes (${pending.length})`}>
          <ul className="divide-y divide-line">{pending.map((u) => <li key={u.id} className="flex flex-wrap items-center gap-2 py-1.5"><span className="min-w-40 flex-1">{u.email}</span><Badge>{u.papel}</Badge><Button size="sm" onClick={() => toast(real() ? "Reenviar ainda não funciona nesta tela." : "Convite reenviado (exemplo).")}>Reenviar</Button><Button size="sm" variant="ghost" onClick={() => setUsers(users.filter((x) => x.id !== u.id))}>Cancelar convite</Button></li>)}</ul>
        </Card>
      ) : null}
      <Crud noun="usuário" toolbar={<Button onClick={() => setInvite(true)}>Convidar pessoas</Button>}
        fields={[{ key: "nome", label: "Nome", required: true }, { key: "email", label: "E-mail", required: true }, { key: "papel", label: "Papel", type: "select", options: ROLE_OPTIONS }, { key: "cliente", label: "Cliente (para o papel Cliente)", type: "select", options: ["Nenhum", ...CLIENTS.map((c) => c.name)] }, { key: "ativo", label: "Ativo", type: "switch" }]}
        initial={USERS()} />
      <Dialog open={invite} onClose={() => setInvite(false)} title="Convidar pessoas" footer={<><Button onClick={() => setInvite(false)}>Cancelar</Button><Button variant="primary" disabled={!list.length} onClick={send}>Enviar {list.length || ""} {list.length === 1 ? "convite" : "convites"}</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="E-mails" hint="Um ou mais, separados por vírgula ou por linha." error={emails.trim() && !list.length ? "Informe um e-mail válido." : undefined}>{(p) => <Textarea {...p} autoFocus value={emails} onChange={(e) => setEmails(e.target.value)} />}</Field>
          <Field label="Papel">{(p) => <Select {...p} value={role} onChange={(e) => setRole(e.target.value)}>{ROLE_OPTIONS.map((r) => <option key={r}>{r}</option>)}</Select>}</Field>
          <Field label="Mensagem">{(p) => <Textarea {...p} value={message} onChange={(e) => setMessage(e.target.value)} />}</Field>
        </div>
      </Dialog>
    </AdminOnly>
  );
}

export function SpacesScreen() {
  const { spaces, setSpaces, renameList } = useApp();
  const toast = useToast();
  const [rename, setRename] = useState<{ label: string; name: string; run: (name: string) => void } | null>(null);
  const [form, setForm] = useState<{ kind: "espaço" | "pasta" | "lista"; s?: number; f?: number } | null>(null);
  const [drop, setDrop] = useState<{ label: string; run: () => void } | null>(null);
  const edit = (s: number, fn: (folders: (typeof SPACES)[number]["folders"]) => (typeof SPACES)[number]["folders"]) => setSpaces(spaces.map((x, i) => (i === s ? { ...x, folders: fn(x.folders) } : x)));
  return (
    <AdminOnly>
      <Toolbar><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setForm({ kind: "espaço" })}>Novo espaço</Button></Toolbar>
      <p className="text-muted">Espaço, pasta, lista, tarefa e subtarefa.</p>
      <Grid min="20rem">{spaces.map((space, s) => (
        <Card key={space.name + s} title={space.name} action={<><Button size="sm" variant="ghost" icon={Plus} onClick={() => setForm({ kind: "pasta", s })}>Pasta</Button><IconButton icon={Pencil} label={`Renomear espaço ${space.name}`} onClick={() => setRename({ label: "espaço", name: space.name, run: (name) => (spaces.some((x, i) => i !== s && x.name === name) ? toast("Já existe um espaço com esse nome.") : setSpaces(spaces.map((x, i) => (i === s ? { ...x, name } : x)))) })} /><IconButton icon={Trash2} label={`Excluir espaço ${space.name}`} onClick={() => setDrop({ label: space.name, run: () => setSpaces(spaces.filter((_, i) => i !== s)) })} /></>}>
          {space.folders.length === 0 ? <p className="text-muted">Sem pastas.</p> : space.folders.map((folder, f) => (
            <div key={folder.name + f} className="mb-2">
              <div className="flex items-center gap-2"><Folder size={14} aria-hidden className="text-muted" /><strong className="min-w-0 flex-1 truncate">{folder.name}</strong><Button size="sm" variant="ghost" icon={Plus} onClick={() => setForm({ kind: "lista", s, f })}>Lista</Button><IconButton icon={Pencil} label={`Renomear pasta ${folder.name}`} onClick={() => setRename({ label: "pasta", name: folder.name, run: (name) => (space.folders.some((x, i) => i !== f && x.name === name) ? toast("Já existe uma pasta com esse nome.") : edit(s, (fs) => fs.map((x, i) => (i === f ? { ...x, name } : x)))) })} /><IconButton icon={Trash2} label={`Excluir pasta ${folder.name}`} onClick={() => setDrop({ label: folder.name, run: () => edit(s, (fs) => fs.filter((_, i) => i !== f)) })} /></div>
              <ul className="ml-5 border-l border-line pl-2">{folder.lists.map((l, li) => <li key={l + li} className="flex items-center gap-2"><List size={13} aria-hidden className="text-faint" /><span className="min-w-0 flex-1 truncate">{l}</span><IconButton icon={Pencil} label={`Renomear lista ${l}`} size={14} onClick={() => setRename({ label: "lista", name: l, run: (name) => (name === l ? null : spaces.some((x) => x.folders.some((y) => y.lists.includes(name))) ? toast("Já existe uma lista com esse nome.") : renameList(l, name)) })} /><IconButton icon={Trash2} label={`Excluir lista ${l}`} size={14} onClick={() => setDrop({ label: l, run: () => edit(s, (fs) => fs.map((x, i) => (i === f ? { ...x, lists: x.lists.filter((_, j) => j !== li) } : x))) })} /></li>)}</ul>
            </div>
          ))}
        </Card>
      ))}</Grid>
      <FormDialog open={!!form} title={`Criar ${form?.kind ?? ""}`} onClose={() => setForm(null)} initial={{}} fields={[{ key: "name", label: "Nome", required: true }]}
        onSave={({ name }) => { if (form!.kind === "espaço") setSpaces([...spaces, { name, folders: [] }]); else if (form!.kind === "pasta") edit(form!.s!, (fs) => [...fs, { name, lists: [] }]); else edit(form!.s!, (fs) => fs.map((x, i) => (i === form!.f ? { ...x, lists: [...x.lists, name] } : x))); }} />
      <FormDialog open={!!rename} title={`Renomear ${rename?.label ?? ""}`} onClose={() => setRename(null)} initial={{ name: rename?.name ?? "" }} fields={[{ key: "name", label: "Nome", required: true }]} onSave={({ name }) => rename!.run(name.trim())} />
      <Confirm open={!!drop} title="Excluir" text={`Excluir “${drop?.label}” e tudo o que está dentro?`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => drop?.run()} />
    </AdminOnly>
  );
}

const TYPES = ["Texto", "Número", "Data", "Lista de opções", "Sim ou não", "Link", "Moeda"];
const KINDS = Object.entries(FIELD_TYPES).map(([id, t]) => [id as FieldKind, t.name] as const).sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
const WITH_OPTIONS = ["dropdown", "labels"];

/** Os mesmos campos do painel “Campos” das listas. */
export function CustomFieldsScreen() {
  const app = useApp();
  const [standard, setStandard] = useStored("opcoesPadrao", STANDARD_OPTIONS);
  const [edit, setEdit] = useState<string | null>(null);
  const [drop, setDrop] = useState<CustomField | null>(null);
  const [std, setStd] = useState<keyof typeof STANDARD_OPTIONS | null>(null);
  const [q, setQ] = useState("");
  const lists = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
  const usedIn = (id: string) => lists.filter((l) => app.setupOf(l).fields.includes(id));
  const where = (id: string) => { const u = usedIn(id); return !u.length ? "Nenhuma lista" : u.length === lists.length ? "Todas as listas" : u.length === 1 ? u[0] : `${u.length} listas`; };
  const field = app.fields.find((f) => f.id === edit);
  const kindName = (k: FieldKind) => FIELD_TYPES[k].name;
  const save = (v: Record<string, string>) => {
    const kind = KINDS.find(([, n]) => n === v.tipo)![0];
    const data = { name: v.nome.trim(), kind, options: v.opcoes.split("\n").map((o) => o.trim()).filter(Boolean) };
    const id = field ? field.id : app.addField(data).id;
    if (field) app.updateField(id, data);
    if (field && v.onde === where(id)) return;
    lists.forEach((l) => {
      const fields = app.setupOf(l).fields.filter((x) => x !== id);
      app.setSetup(l, { fields: v.onde === "Todas as listas" || v.onde === l ? [...fields, id] : fields });
    });
  };
  return (
    <AdminOnly>
      <Toolbar><Input aria-label="Buscar campo" type="search" placeholder="Buscar campo" value={q} onChange={(e) => setQ(e.target.value)} className="!w-56 max-sm:!w-full" /><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setEdit("novo")}>Adicionar campo</Button></Toolbar>
      <Table label="Campos personalizados" rows={app.fields.filter((f) => f.name.toLowerCase().includes(q.toLowerCase()))} onOpen={(f) => setEdit(f.id)} empty="Nenhum campo criado." columns={[
        { id: "n", name: "Nome", render: (f) => <span className="flex items-center gap-2"><FieldIcon kind={f.kind} />{f.name}</span>, sort: (f) => f.name }, { id: "t", name: "Tipo", render: (f) => kindName(f.kind), sort: (f) => kindName(f.kind) },
        { id: "o", name: "Aparece em", render: (f) => where(f.id) }, { id: "x", name: "Ações", align: "right", render: (f) => <span className="inline-flex gap-0.5"><IconButton icon={Pencil} label={`Editar ${f.name}`} onClick={() => setEdit(f.id)} /><IconButton icon={Trash2} label={`Excluir ${f.name}`} onClick={() => setDrop(f)} /></span> },
      ]} />
      <Card title="Campos padrão da tarefa">
        <ul className="divide-y divide-line">{(Object.keys(standard) as (keyof typeof STANDARD_OPTIONS)[]).filter((k) => !standard[k].excluido).map((k) => <li key={k} className="flex flex-wrap items-center gap-2 py-2"><strong className="w-32">{standard[k].name}</strong><span className="flex min-w-40 flex-1 flex-wrap gap-1">{standard[k].options.map((o) => <Badge key={o}>{o}</Badge>)}</span><Button size="sm" onClick={() => setStd(k)}>Editar opções</Button></li>)}</ul>
      </Card>
      <FormDialog open={edit !== null} title={field ? "Editar campo" : "Adicionar campo"} onClose={() => setEdit(null)}
        initial={field ? { nome: field.name, tipo: kindName(field.kind), onde: where(field.id), opcoes: field.options.join("\n") } : { tipo: "Texto", onde: "Máquina de Conteúdo", opcoes: "" }}
        fields={[{ key: "nome", label: "Nome", required: true }, { key: "tipo", label: "Tipo", type: "select", options: KINDS.map(([, n]) => n) }, { key: "onde", label: "Aparece em", type: "select", options: [...new Set([...(field ? [where(field.id)] : []), "Nenhuma lista", "Todas as listas", ...lists])] }, { key: "opcoes", label: `Opções, uma por linha (${WITH_OPTIONS.map((k) => kindName(k as FieldKind)).join(" e ")})`, type: "textarea" }]}
        onSave={save} />
      <FormDialog open={std !== null} title={`Opções de ${std ? standard[std].name : ""}`} onClose={() => setStd(null)} initial={{ opcoes: std ? standard[std].options.join("\n") : "" }} fields={[{ key: "opcoes", label: "Uma por linha", type: "textarea", required: true }]}
        onSave={(v) => setStandard({ ...standard, [std!]: { ...standard[std!], options: v.opcoes.split("\n").map((o) => o.trim()).filter(Boolean) } })} />
      <Confirm open={!!drop} title="Excluir campo" text={`Excluir “${drop?.name ?? ""}” de todas as listas?`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => app.removeField(drop!.id)} />
    </AdminOnly>
  );
}
export function ClientFieldsScreen() {
  return <AdminOnly><p className="text-muted">Estes campos aparecem na aba Cadastro de cada cliente.</p><Crud store="camposCliente" noun="campo de cliente" fields={[{ key: "nome", label: "Nome", required: true }, { key: "tipo", label: "Tipo", type: "select", options: TYPES }, { key: "grupo", label: "Grupo", type: "select", options: ["Dados gerais", "Contrato", "Contato"] }, { key: "obrigatorio", label: "Obrigatório", type: "switch" }]}
    initial={CLIENT_FIELDS()} /></AdminOnly>;
}

export function IntegrationsScreen() {
  const app = useApp();
  const toast = useToast();
  const [links, setLinks] = useStored("integracoes", integrationSeed);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Link>({ on: false, account: "", sync: [], last: "" });
  const manage = (name: string) => { setDraft(links[name]); setOpen(name); };
  const connected = !!open && links[open].on;
  return (
    <AdminOnly>
      <p className="max-w-2xl text-muted">Nesta versão nada é conectado de verdade. As janelas mostram como cada conexão vai funcionar.</p>
      <Grid min="18rem">{INTEGRATIONS.map(([name, text]) => (
        <Card key={name} title={name} action={<Badge tone={links[name].on ? "ok" : "neutral"}>{links[name].on ? "Conectado (exemplo)" : "Desconectado"}</Badge>}>
          <p className="mb-1 text-muted">{text}</p><p className="mb-3 text-xs text-faint">{links[name].on ? `${links[name].account}, atualizado ${links[name].last}` : "Sem conta ligada"}</p>
          <Button variant={links[name].on ? "secondary" : "primary"} onClick={() => manage(name)}>{links[name].on ? "Gerenciar" : "Conectar"}</Button>
        </Card>
      ))}</Grid>
      <Dialog open={!!open} onClose={() => setOpen(null)} title={`${connected ? "Gerenciar" : "Conectar"} ${open ?? ""}`}
        footer={<>{connected ? <Button variant="danger" onClick={() => { setLinks({ ...links, [open!]: { ...draft, on: false, account: "", last: "" } }); setOpen(null); toast(`${open}: desconectado na demonstração.`); }}>Desconectar</Button> : <Button onClick={() => setOpen(null)}>Cancelar</Button>}<Button variant="primary" disabled={!draft.account || !draft.sync.length} onClick={() => { setLinks({ ...links, [open!]: { ...draft, on: true, last: draft.last || "agora" } }); setOpen(null); toast(`${open}: ${connected ? "preferências salvas" : "conectado"} na demonstração.`); }}>{connected ? "Salvar" : "Autorizar (exemplo)"}</Button></>}>
        {open ? <div className="flex flex-col gap-3">
          <Field label="Conta">{(p) => <Select {...p} value={draft.account} onChange={(e) => setDraft({ ...draft, account: e.target.value })}><option value="">Escolher conta de exemplo</option><option>conta@exemplo.com.br</option><option>marketing@exemplo.com.br</option></Select>}</Field>
          <fieldset className="flex flex-col gap-1.5"><legend className="mb-1 text-xs font-medium text-muted">O que sincronizar</legend>{SYNC[open].map((x) => <Checkbox key={x} label={x} checked={draft.sync.includes(x)} onChange={(v) => setDraft({ ...draft, sync: v ? [...draft.sync, x] : draft.sync.filter((y) => y !== x) })} />)}</fieldset>
          {open === "Claude" ? <Button onClick={() => { setOpen(null); app.navigate("autorizar-claude"); }}>Ver a tela de autorização do Claude</Button> : null}
          {connected ? <div className="flex items-center gap-2 text-muted"><span>Última atualização: {draft.last}</span><Button size="sm" className="ml-auto" onClick={() => { setDraft({ ...draft, last: "agora" }); toast("Sincronização de exemplo concluída."); }}>Sincronizar agora</Button></div> : <p className="text-xs text-faint">Nenhuma senha é pedida e nada é enviado nesta demonstração.</p>}
        </div> : null}
      </Dialog>
    </AdminOnly>
  );
}

export function StorageScreen() {
  const app = useApp();
  const toast = useToast();
  const [files, setFiles] = useStored("armazenamento", [["gravacao-exemplo.mp4", "bemviver", 1.8], ["fotos-catalogo-exemplo.zip", "horizonte", 0.9], ["bastidores-exemplo.mp4", "aurora", 0.6], ["drone-exemplo.mp4", "solar", 2.4]].map(([name, client, gb]) => ({ id: name as string, name: name as string, client: client as string, gb: gb as number })));
  const shown = files.filter((f) => app.client === "all" || f.client === app.client);
  const used = 38.3 + files.reduce((a, f) => a + f.gb, 0);
  return (
    <AdminOnly>
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span></Toolbar>
      <Card title="Espaço usado"><p className="mb-2"><strong className="text-2xl tabular-nums">{used.toFixed(1).replace(".", ",")} GB</strong> de 100 GB (exemplo)</p><Progress value={used} label="Armazenamento usado" /></Card>
      <Card title="Por tipo"><HBars format={(n) => `${n} GB`} rows={[{ label: "Vídeos", value: 29 }, { label: "Imagens", value: 11 }, { label: "Documentos", value: 4 }]} /></Card>
      <Table label="Maiores arquivos" rows={shown} columns={[{ id: "n", name: "Arquivo", render: (f) => f.name, sort: (f) => f.name }, { id: "g", name: "Tamanho", align: "right", render: (f) => `${String(f.gb).replace(".", ",")} GB`, sort: (f) => f.gb }, { id: "a", name: "Ações", align: "right", render: (f) => <DeleteButton label={`Excluir ${f.name}`} onConfirm={() => { setFiles(files.filter((x) => x.id !== f.id)); toast("Arquivo removido da lista de exemplo."); }} /> }]} />
    </AdminOnly>
  );
}

export function CostsScreen() {
  const [limit, setLimit] = useStored("limiteGasto", 600);
  const rows = [["Serviço de IA", "1,2 milhão de palavras", 214], ["Armazenamento", "43 GB", 62], ["Transcrição de vídeo", "310 minutos", 93], ["Envio de e-mails", "1.840 envios", 28], ["Mapa em grade", "900 consultas", 76]].map(([name, use, cost]) => ({ id: name as string, name: name as string, use: use as string, cost: cost as number }));
  const total = rows.reduce((a, r) => a + r.cost, 0);
  return (
    <AdminOnly>
      <Grid min="11rem"><Stat label="Custo do mês (exemplo)" value={brl(total)} delta={total > limit ? "Acima do limite" : "Dentro do limite"} good={total <= limit} /><Stat label="Limite mensal" value={brl(limit)} /><Stat label="Previsão do mês" value={brl(total * 1.15)} /></Grid>
      <Card title="Custo por mês"><Chart title="Custo por mês" type="bar" format={brl} labels={["Jul", "Ago", "Set", "Out", "Nov", "Dez"]} series={[{ name: "Custo", values: [...series(6, 5, 420, 0.1), total] }]} /></Card>
      <Table label="Consumo" rows={rows} columns={[{ id: "n", name: "Item", render: (r) => r.name }, { id: "u", name: "Uso", render: (r) => r.use }, { id: "c", name: "Custo", align: "right", render: (r) => brl(r.cost), sort: (r) => r.cost }]} />
      <Card title="Alerta de gasto" className="max-w-sm"><Field label="Avisar quando passar de (R$)">{(p) => <Input {...p} type="number" value={limit} onChange={(e) => setLimit(Number(e.target.value))} />}</Field><p className="mt-1 text-xs text-faint">{nf(total)} de {nf(limit)} usados.</p></Card>
    </AdminOnly>
  );
}

export function AppearanceScreen() {
  const app = useApp();
  const toast = useToast();
  const [v, setV] = useState<Cores>(coresAtuais);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { aplicarCores(v); }, [v]);
  const salvar = async () => {
    setSalvando(true);
    const r = await salvarCoresAcao(v);
    setSalvando(false);
    toast(r?.erro ?? r?.ok ?? "Cores salvas para toda a equipe.");
  };
  const erroDaCor = (key: keyof Cores) => CORES_DE_FUNDO.includes(key)
    ? (fundoLegivel(v[key]) ? undefined : "Cor escura demais para o texto. Escolha uma mais clara.")
    : (contrasteComBranco(v[key]) < 4.5 ? "Cor clara demais para texto branco. Escolha uma mais escura." : undefined);
  const picker = (label: string, key: keyof Cores) => (
    <Field label={label} hint={v[key]} error={erroDaCor(key)}>{(p) => <input {...p} type="color" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} className="h-9 w-24 cursor-pointer rounded border border-line-strong bg-surface" />}</Field>
  );
  return (
    <AdminOnly>
      <Grid min="18rem">
        <Card title="Cores do tema">{picker("Cor de ação", "action")}<div className="mt-3 flex flex-wrap items-center gap-2"><Button variant="primary">Botão principal</Button><Badge tone="tint">Destaque</Badge></div></Card>
        <Card title="Cores da barra">
          <div className="flex gap-3">{picker("Topo", "r1")}{picker("Meio", "r2")}{picker("Base", "r3")}</div>
          <div aria-hidden className="rail-gradient mt-3 h-24 w-14 rounded-xl" />
        </Card>
        <Card title="Fundo e cartões (tema claro)">
          <div className="flex gap-3">{picker("Fundo", "bg")}{picker("Superfície", "surface")}</div>
        </Card>
        <Card title="Tema"><div className="flex flex-col gap-2">{([["claro", "Claro"], ["escuro", "Escuro"], ["sistema", "Igual ao aparelho"]] as const).map(([id, n]) => <button key={id} type="button" aria-pressed={app.theme === id} onClick={() => app.setTheme(id)} className={cn("min-h-9 rounded-lg border px-3 text-left", app.theme === id ? "border-action bg-tint font-semibold text-tint-ink" : "border-line hover:bg-hover")}>{n}</button>)}</div></Card>
      </Grid>
      <div className="flex flex-wrap gap-2">{real() ? <Button variant="primary" disabled={salvando} onClick={() => void salvar()}>{salvando ? "Salvando…" : "Salvar para a equipe"}</Button> : null}<Button icon={RotateCcw} onClick={() => setV({ ...CORES_PADRAO })}>Voltar às cores originais</Button></div>
    </AdminOnly>
  );
}
