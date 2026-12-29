"use client";

import { seedForms } from "@/lib/forms";
import { FormView } from "@/components/forms/FormView";
import { IconGrid } from "@/components/ui/icon-choice";
import { Chart, HBars } from "@/components/blocks/chart";
import { Board, Calendar, DeleteButton, FileDrop, Table } from "@/components/blocks";
import { brl, TODAY } from "@/lib/example";
import { CalendarDays, Copy, Kanban, List, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CLIENTS, TASKS, type StatusId } from "@/lib/example";
import { cn } from "@/lib/cn";
import { Avatar, Badge, ClientTag, Kbd, Priority, Progress, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, SearchInput, Select, Switch, Textarea } from "@/components/ui/field";
import { MenuItem, MenuSeparator, Popover } from "@/components/ui/menu";
import { Card, EmptyState, ErrorState, LoadingRows, NoPermission, Stat } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div><h2 className="text-lg font-semibold">{title}</h2>{text ? <p className="max-w-2xl text-muted">{text}</p> : null}</div>
      {children}
    </section>
  );
}

const COLORS = [
  ["Ação", "bg-action", "#d9246d", "#d9246d"], ["Fundo", "bg-bg", "#f8f8f9", "#101115"], ["Superfície", "bg-surface", "#ffffff", "#17181d"],
  ["Linha", "bg-line", "#e4e5ea", "#2b2d37"], ["Texto", "bg-ink", "#1c1d22", "#edeef2"], ["Texto de apoio", "bg-muted", "#5d606b", "#a9adba"],
  ["Destaque suave", "bg-tint", "#fce8f0", "#3a1827"], ["Sucesso", "bg-ok", "#17704a", "#6fd3a5"], ["Atenção", "bg-warn", "#8a5300", "#f2bd62"],
  ["Erro", "bg-bad", "#b3261e", "#ff9a92"], ["Informação", "bg-info", "#2455b8", "#9dbbff"],
];
const TYPE = [
  ["text-2xl font-semibold", "24 / 32", "Número de destaque"], ["text-xl font-semibold", "20 / 28", "Título da tela"], ["text-lg font-semibold", "16 / 24", "Título de seção"],
  ["text-base", "14 / 20", "Texto de leitura"], ["text-sm", "13 / 18", "Texto da interface"], ["text-xs text-muted", "12 / 16", "Apoio e legendas (o menor tamanho)"],
];
const STATES: { id: string; name: string }[] = [{ id: "carregando", name: "Carregando" }, { id: "vazio", name: "Vazio" }, { id: "erro", name: "Erro" }, { id: "permissao", name: "Sem permissão" }];

export function DesignGuide() {
  const [cards, setCards] = useState([{ id: "1", col: "a", title: "Cartão de exemplo" }]);
  const [icon, setIcon] = useState("alvo");
  const sample = seedForms()[0];
  const toast = useToast();
  const [tab, setTab] = useState("lista");
  const [seg, setSeg] = useState("semana");
  const [state, setState] = useState("carregando");
  const [selected, setSelected] = useState<string[]>(["T-102"]);
  const [on, setOn] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const allOn = selected.length === TASKS.length;
  const toggle = (id: string, v: boolean) => setSelected((s) => (v ? [...s, id] : s.filter((x) => x !== id)));

  return (
    <div className="flex max-w-5xl flex-col gap-8 pb-10">
      <p className="max-w-2xl text-muted">Componentes compartilhados da plataforma. Todas as telas usam estes mesmos. Os dados são fictícios, de exemplo. Para ver o tema escuro, abra o perfil ou pressione <Kbd>Shift</Kbd> <Kbd>D</Kbd>.</p>

      <Section title="Cores" text="A barra de módulos usa o degradê #cb1a60, #a3174f e #5a1136. Cada cor mostra o valor no tema claro e no escuro.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          <div className="rail-gradient min-h-16 rounded-xl p-2.5 text-white"><p className="font-semibold">Barra</p><p className="text-xs">#cb1a60 → #5a1136</p></div>
          {COLORS.map(([name, cls, light, dark]) => (
            <div key={name} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-surface p-2.5">
              <span aria-hidden className={cn("size-10 shrink-0 rounded-lg border border-line", cls)} />
              <div className="min-w-0"><p className="truncate font-medium">{name}</p><p className="text-xs text-muted">{light}</p><p className="text-xs text-faint">{dark}</p></div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tipografia" text="Inter, com algarismos alinhados em tabelas e números.">
        <Card>
          <ul className="flex flex-col divide-y divide-line">
            {TYPE.map(([cls, size, use]) => <li key={size} className="flex flex-wrap items-baseline gap-x-4 py-2 first:pt-0 last:pb-0"><span className="w-16 shrink-0 text-xs tabular-nums text-faint">{size}</span><span className={cls}>{use}</span></li>)}
          </ul>
        </Card>
      </Section>

      <Section title="Botões e menus">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" icon={Plus} onClick={() => toast("Tarefa de exemplo criada")}>Criar tarefa</Button>
          <Button>Cancelar</Button><Button variant="ghost">Ver tudo</Button><Button variant="danger" icon={Trash2}>Excluir</Button>
          <Button variant="primary" loading>Salvando</Button><Button disabled>Indisponível</Button><Button size="sm">Pequeno</Button>
          <Popover label="Ações da tarefa" role="menu" trigger={(p) => <IconButton {...p} icon={MoreHorizontal} label="Mais ações" />}>
            {(close) => (<>
              <MenuItem icon={Pencil} onSelect={() => { close(); toast("Editar (exemplo)"); }}>Editar</MenuItem>
              <MenuItem icon={Copy} onSelect={() => { close(); toast("Tarefa duplicada (exemplo)"); }}>Duplicar</MenuItem>
              <MenuSeparator />
              <MenuItem icon={Trash2} onSelect={() => { close(); setDialog(true); }}>Excluir</MenuItem>
            </>)}
          </Popover>
          <Button onClick={() => setDialog(true)}>Abrir janela</Button><Button onClick={() => setDrawer(true)}>Abrir painel lateral</Button>
        </div>
      </Section>

      <Section title="Campos">
        <Card>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nome">{(p) => <Input {...p} placeholder="Ex.: Campanha de verão" />}</Field>
            <Field label="E-mail" error="Informe um e-mail válido.">{(p) => <Input {...p} defaultValue="ana@exemplo" />}</Field>
            <Field label="Status">{(p) => <Select {...p}><option>Pendente</option><option>Em progresso</option></Select>}</Field>
            <Field label="Descrição" hint="Aparece para a equipe.">{(p) => <Textarea {...p} />}</Field>
            <Field label="Buscar">{(p) => <SearchInput {...p} placeholder="Buscar tarefa" />}</Field>
            <Field label="Desativado">{(p) => <Input {...p} disabled defaultValue="Somente leitura" />}</Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-5"><Switch checked={on} onChange={setOn} label="Avisar o cliente" /><Checkbox checked={!on} onChange={(v) => setOn(!v)} label="Somente a equipe" /></div>
        </Card>
      </Section>

      <Section title="Abas, seleção e etiquetas">
        <Tabs label="Visualizações" value={tab} onChange={setTab} items={[{ id: "lista", name: "Lista", icon: List, count: 4 }, { id: "kanban", name: "Kanban", icon: Kanban }, { id: "calendario", name: "Calendário", icon: CalendarDays }]} />
        <Segmented label="Período" value={seg} onChange={setSeg} items={[{ id: "dia", name: "Dia" }, { id: "semana", name: "Semana" }, { id: "mes", name: "Mês" }]} />
        <Card>
          {selected.length ? (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-tint px-3 py-1.5 text-tint-ink">
              <span className="font-semibold">{selected.length} selecionada{selected.length > 1 ? "s" : ""}</span>
              <Button size="sm" onClick={() => toast("Status alterado em lote (exemplo)")}>Alterar status</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Limpar seleção</Button>
            </div>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="w-8 py-1.5"><Checkbox hideLabel label="Selecionar todas" checked={allOn} indeterminate={!allOn && selected.length > 0} onChange={(v) => setSelected(v ? TASKS.map((t) => t.id) : [])} /></th>
                  <th className="font-medium">Tarefa</th><th className="font-medium">Cliente</th><th className="font-medium">Status</th><th className="font-medium">Prioridade</th><th className="font-medium">Vence</th><th className="font-medium">Responsável</th>
                </tr>
              </thead>
              <tbody>
                {TASKS.map((t) => (
                  <tr key={t.id} aria-selected={selected.includes(t.id)} className={cn("border-b border-line last:border-0", selected.includes(t.id) ? "bg-tint/60" : "hover:bg-hover")}>
                    <td className="py-1.5"><Checkbox hideLabel label={`Selecionar ${t.title}`} checked={selected.includes(t.id)} onChange={(v) => toggle(t.id, v)} /></td>
                    <td className="pr-3 font-medium">{t.title}</td><td className="pr-3"><ClientTag id={t.client} /></td><td className="pr-3"><StatusPill status={t.status as StatusId} /></td>
                    <td className="pr-3"><Priority level={t.priority} /></td><td className="pr-3 tabular-nums">{t.due}</td><td><Avatar name={t.owners[0]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="flex flex-wrap items-center gap-2">
          {(["pendente", "progresso", "aprovacao", "publicado"] as StatusId[]).map((s) => <StatusPill key={s} status={s} />)}
          <Badge tone="tint">Conteúdo</Badge><Badge>em breve</Badge><ClientTag id={CLIENTS[0].id} /><Avatar name="Ana Exemplo" size={32} online /><Avatar name="Bruno Exemplo" size={32} online={false} />
        </div>
      </Section>

      <Section title="Cartões e indicadores">
        <div className="grid gap-2 sm:grid-cols-3">
          <Stat label="Alcance no mês (exemplo)" value="48.200" delta="12% acima do mês anterior" good />
          <Stat label="Investimento (exemplo)" value="R$ 3.150" delta="4% acima do planejado" />
          <Card title="Estratégia preenchida"><p className="mb-2 text-muted">60% de cinco blocos</p><Progress value={60} label="Estratégia preenchida" /></Card>
        </div>
      </Section>

      <Section title="Estados" text="Foco: use Tab para percorrer a tela e ver o contorno. Seleção: veja a tabela acima.">
        <Segmented label="Estado" value={state} onChange={setState} items={STATES} />
        <Card>
          {state === "carregando" ? <LoadingRows /> : state === "vazio" ? <EmptyState title="Nenhuma tarefa aqui" text="Crie a primeira tarefa desta lista." action={<Button variant="primary" icon={Plus}>Criar tarefa</Button>} />
            : state === "erro" ? <ErrorState onRetry={() => { setState("carregando"); toast("Tentando de novo (exemplo)"); }} /> : <NoPermission />}
        </Card>
      </Section>

      <Dialog open={dialog} onClose={() => setDialog(false)} title="Excluir tarefa?" footer={<><Button onClick={() => setDialog(false)}>Cancelar</Button><Button variant="danger" onClick={() => { setDialog(false); toast("Tarefa de exemplo excluída"); }}>Excluir tarefa</Button></>}>
        <p>A tarefa de exemplo sai da lista. Essa ação não pode ser desfeita.</p>
      </Dialog>
      <Section title="Tabela" text="Ordena pelo cabeçalho, abre pela primeira coluna e rola para o lado no celular.">
        <Table label="Exemplo de tabela" rows={[{ id: 1, n: "Item de exemplo", v: 1200 }, { id: 2, n: "Outro item", v: 450 }]} columns={[{ id: "n", name: "Nome", render: (r) => r.n, sort: (r) => r.n }, { id: "v", name: "Valor", align: "right", render: (r) => brl(r.v), sort: (r) => r.v }]} />
      </Section>
      <Section title="Kanban" text="Cartões em colunas, com arrastar e o seletor “Mover para”.">
        <Board columns={[{ id: "a", label: "A fazer", name: "A fazer" }, { id: "b", label: "Feito", name: "Feito" }]} items={cards} colOf={(c) => c.col} onMove={(id, col) => setCards(cards.map((c) => (c.id === id ? { ...c, col } : c)))} render={(c) => <p className="font-medium">{c.title}</p>} />
      </Section>
      <Section title="Calendário"><Calendar mode="week" items={[{ id: 1, date: TODAY, title: "10:00 Exemplo de evento" }]} /></Section>
      <Section title="Gráficos" text="Linha, barras e barras horizontais, sempre com a tabela dos números.">
        <div className="grid gap-3 lg:grid-cols-2"><Chart title="Exemplo em linha" labels={["1", "2", "3", "4", "5"]} series={[{ name: "Valores", values: [3, 5, 4, 8, 7] }]} /><HBars rows={[{ label: "Meta Ads", value: 52 }, { label: "Google Ads", value: 27 }, { label: "Orgânico", value: 21 }]} /></div>
      </Section>
      <Section title="Ícones personalizáveis, etapas e excluir" text="Peças usadas na estratégia, no mapa da jornada e nos formulários.">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-64"><IconGrid icon={icon} onChange={setIcon} /></div>
          <span className="bg-[#666666] py-2 pl-6 pr-7 font-medium uppercase text-white" style={{ clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}>Descoberta</span>
          <DeleteButton label="Excluir exemplo" onConfirm={() => {}} />
          <FileDrop label="Envio de arquivo" onFiles={() => {}} />
        </div>
      </Section>
      <Section title="Blocos de formulário"><div className="max-w-sm overflow-hidden rounded-2xl border border-line"><FormView form={sample} index={0} answers={{}} score={0} onAnswer={() => {}} onButton={() => {}} /></div></Section>
      <Dialog open={drawer} onClose={() => setDrawer(false)} title="Calendário editorial de janeiro" variant="right">
        <div className="flex flex-col gap-3"><StatusPill status="progresso" /><Field label="Comentário">{(p) => <Textarea {...p} autoFocus placeholder="Escreva um comentário" />}</Field></div>
      </Dialog>
    </div>
  );
}
