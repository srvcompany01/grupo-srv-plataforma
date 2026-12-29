"use client";

import { atribuidosAMim } from "@/lib/dados-extras";
import { ME } from "@/lib/profile";
import { feedsDoChat } from "@/lib/dados-gerais";
import { real } from "@/lib/dados-reais";
import { AtSign, Check, Inbox, MessageSquare, Reply, Send } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { NOTICES } from "@/lib/example";
import { useStored, useVersion } from "@/lib/store";
import { Avatar } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { useApp } from "@/components/shell/app-context";
import { Table } from "@/components/blocks";
import { taskColumns } from "./lista";

type Entry = { id: number | string; task?: string; who: string; title: string; text: string; when: string };

function Feed({ items, empty, icon, action }: { items: Entry[]; empty: string; icon: typeof Inbox; action: (e: Entry) => ReactNode }) {
  if (!items.length) return <div className="max-w-3xl rounded-xl border border-line bg-surface"><EmptyState icon={icon} title="Nada por aqui" text={empty} /></div>;
  return (
    <ul className="max-w-3xl divide-y divide-line rounded-xl border border-line bg-surface">
      {items.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center gap-3 p-3">
          <Avatar name={e.who} size={30} />
          <div className="min-w-0 flex-1 basis-56"><p className="font-semibold">{e.title}</p><p className="text-muted">{e.text}</p><p className="text-xs text-faint">{e.when}</p></div>
          {action(e)}
        </li>
      ))}
    </ul>
  );
}

export function MailboxScreen() {
  const app = useApp();
  const [done, setDone] = useStored<number[]>("entradaConcluidas", []);
  const items = NOTICES.filter((n) => !done.includes(n.id)).map((n) => ({ id: n.id, who: n.who ?? "Grupo SRV", title: n.title, text: n.text, when: n.when }));
  return <Feed items={items} icon={Inbox} empty="Você limpou a sua caixa de entrada." action={(e) => <span className="flex gap-2"><Button size="sm" onClick={() => app.openTask(NOTICES.find((n) => n.id === e.id)!.task)}>Abrir</Button><Button size="sm" variant="ghost" icon={Check} onClick={() => setDone([...done, Number(e.id)])}>Concluir</Button></span>} />;
}

export function RepliesScreen() {
  const app = useApp();
  useVersion();
  return <Feed icon={Reply} empty="Ninguém respondeu ainda." items={real() ? feedsDoChat().respostas : [{ id: 1, who: "Carla Exemplo", title: "Carla Exemplo respondeu em #geral", text: "“Fechado, já está na fila.”", when: "08:20" }]} action={() => <Button size="sm" onClick={() => app.navigate("chat")}>Ver conversa</Button>} />;
}

export function AssignedScreen() {
  const app = useApp();
  const [done, setDone] = useStored<(number | string)[]>("atribuidosResolvidos", []);
  useVersion();
  const items = (real() ? atribuidosAMim() : [{ id: 1, who: "Bruno Exemplo", title: "Bruno Exemplo atribuiu a você", text: "Revisar a legenda antes de enviar ao cliente.", when: "hoje, 09:10" }, { id: 2, who: "Diego Exemplo", title: "Diego Exemplo atribuiu a você", text: "Escolher as fotos do carrossel.", when: "ontem" }]).filter((i) => !done.includes(i.id));
  return <Feed icon={MessageSquare} empty="Nenhum comentário para resolver." items={items} action={(e) => <span className="flex gap-2"><Button size="sm" onClick={() => app.openTask(e.task ?? (e.id === 1 ? "T-105" : "T-103"))}>Abrir tarefa</Button><Button size="sm" variant="ghost" icon={Check} onClick={() => setDone([...done, e.id])}>Resolver</Button></span>} />;
}

export function ChatActivityScreen() {
  const app = useApp();
  useVersion();
  return <Feed icon={AtSign} empty="Sem menções por enquanto." items={real() ? feedsDoChat().mencoes : [{ id: 1, who: "Carla Exemplo", title: "Menção em #geral", text: `@${ME} o carrossel da Móveis Horizonte está esperando o cliente.`, when: "09:40" }]} action={() => <Button size="sm" onClick={() => app.navigate("chat")}>Responder</Button>} />;
}

export function DraftsScreen() {
  const app = useApp();
  const [tab, setTab] = useState("rascunhos");
  const [drafts, setDrafts] = useStored<Entry[]>("rascunhos", () => real() ? [] : [{ id: 1, who: ME, title: "Para #trafego", text: "Segue o resumo da verba de janeiro…", when: "guardado ontem" }]);
  const [enviadas, setSent] = useStored<Entry[]>("enviadas", () => real() ? [] : [{ id: 2, who: ME, title: "Para Diego Exemplo", text: "Pode subir as fotos até as 15h?", when: "23/12" }]);
  const sent = real() ? feedsDoChat().enviadas : enviadas;
  return (
    <div className="flex flex-col gap-3">
      <Tabs label="Mensagens" value={tab} onChange={setTab} items={[{ id: "rascunhos", name: "Rascunhos", count: drafts.length }, { id: "enviadas", name: "Enviadas", count: sent.length }]} />
      {tab === "rascunhos"
        ? <Feed icon={Send} empty="Nenhum rascunho." items={drafts} action={(e) => <span className="flex gap-2"><Button size="sm" variant="primary" icon={Send} onClick={() => { setDrafts(drafts.filter((d) => d.id !== e.id)); setSent([{ ...e, when: "agora" }, ...sent]); }}>Enviar</Button><Button size="sm" variant="ghost" onClick={() => setDrafts(drafts.filter((d) => d.id !== e.id))}>Descartar</Button></span>} />
        : <Feed icon={Send} empty="Nada enviado." items={sent} action={() => <Button size="sm" onClick={() => app.navigate("chat")}>Ver no chat</Button>} />}
    </div>
  );
}

export function AllTasksScreen() {
  const app = useApp();
  const rows = app.tasks.filter((t) => app.client === "all" || t.client === app.client);
  return <div className={cn("min-w-0")}><Table label="Todas as tarefas" columns={taskColumns(["cliente", "status", "prioridade", "vence", "responsavel"])} rows={rows} onOpen={(t) => app.openTask(t.id)} empty="Nenhuma tarefa para este cliente." /></div>;
}
