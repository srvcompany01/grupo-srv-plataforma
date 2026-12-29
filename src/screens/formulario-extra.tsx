"use client";

import { Mail, MessageCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/shell/app-context";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { PEOPLE } from "@/lib/example";
import { inputs, type FormDoc } from "@/lib/forms";
import { useStored } from "@/lib/store";

export type Regras = { modo: "uma" | "todas"; repetir: string; whatsapp: boolean; numero: string; lateral: boolean; posicao: string; incompletos: boolean; mensagem: string; clienteDaLista: boolean; condicoes: Record<string, { pergunta: string; operador: string; valor: string }> };
const PADRAO: Regras = { modo: "uma", repetir: "", whatsapp: false, numero: "", lateral: false, posicao: "Esquerda", incompletos: true, mensagem: "Olá {nome}! Vimos que você começou a preencher e não terminou. Posso te ajudar?", clienteDaLista: true, condicoes: {} };

export function RegrasDoFormulario({ form }: { form: FormDoc }) {
  const app = useApp();
  const [todas, setTodas] = useStored<Record<string, Regras>>("formulario:regras", {});
  const r = todas[form.id] ?? PADRAO;
  const set = (p: Partial<Regras>) => setTodas((a) => ({ ...a, [form.id]: { ...r, ...p } }));
  const perguntas = inputs(form);
  const listas = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Card title="Recebimento e regras">
        <div className="flex flex-col gap-3">
          <Field label="Como mostrar as perguntas">{(p) => <Select {...p} value={r.modo} onChange={(e) => set({ modo: e.target.value as Regras["modo"] })}><option value="uma">Uma pergunta por vez</option><option value="todas">Todos os campos na página</option></Select>}</Field>
          <Field label="Impedir repetição pela resposta de">{(p) => <Select {...p} value={r.repetir} onChange={(e) => set({ repetir: e.target.value })}><option value="">Não limitar envios duplicados</option>{perguntas.map((b) => <option key={b.id} value={b.id}>{b.text}</option>)}</Select>}</Field>
          <Switch label="Enviar respostas pelo WhatsApp" checked={r.whatsapp} onChange={(whatsapp) => set({ whatsapp })} />
          {r.whatsapp ? <Field label="Número do WhatsApp">{(p) => <Input {...p} value={r.numero} placeholder="+55 (91) 99999-9999" onChange={(e) => set({ numero: e.target.value })} />}</Field> : null}
          <Switch label="Layout com painel lateral" checked={r.lateral} onChange={(lateral) => set({ lateral })} />
          {r.lateral ? <Field label="Posição do painel">{(p) => <Select {...p} value={r.posicao} onChange={(e) => set({ posicao: e.target.value })}><option>Esquerda</option><option>Direita</option></Select>}</Field> : null}
          <Switch label="Guardar leads incompletos" checked={r.incompletos} onChange={(incompletos) => set({ incompletos })} />
          {r.incompletos ? <Field label="Mensagem para chamar quem não terminou">{(p) => <Textarea {...p} rows={2} value={r.mensagem} onChange={(e) => set({ mensagem: e.target.value })} />}</Field> : null}
          {form.lead.task ? <><Switch label="Usar o cliente da lista" checked={r.clienteDaLista} onChange={(clienteDaLista) => set({ clienteDaLista })} /><p className="text-xs text-faint">Tarefas criadas em “{listas.includes(form.lead.list) ? form.lead.list : listas[0]}”, com {PEOPLE.includes(form.lead.owner) ? form.lead.owner : PEOPLE[0]}.</p></> : null}
        </div>
      </Card>
      <Card title="Lógica condicional">
        <p className="mb-2 text-muted">Escolha quando cada pergunta aparece.</p>
        {perguntas.length < 2 ? <p className="text-faint">Adicione pelo menos duas perguntas.</p> : perguntas.slice(1).map((b, i) => {
          const c = r.condicoes[b.id] ?? { pergunta: "", operador: "igual", valor: "" };
          const mudar = (p: Partial<typeof c>) => set({ condicoes: { ...r.condicoes, [b.id]: { ...c, ...p } } });
          return (
            <div key={b.id} className="mb-2 rounded-lg border border-line p-2">
              <p className="mb-1 font-medium">{b.text}</p>
              <div className="flex flex-wrap gap-2">
                <Select aria-label={`Mostrar ${b.text} quando`} value={c.pergunta} onChange={(e) => mudar({ pergunta: e.target.value })} className="!w-48"><option value="">Sempre mostrar</option>{perguntas.slice(0, i + 1).map((q) => <option key={q.id} value={q.id}>{q.text}</option>)}</Select>
                {c.pergunta ? <><Select aria-label="Condição" value={c.operador} onChange={(e) => mudar({ operador: e.target.value })} className="!w-40"><option value="igual">For igual a</option><option value="diferente">For diferente de</option><option value="contem">Contiver</option><option value="preenchida">Estiver preenchida</option></Select>{c.operador !== "preenchida" ? <Input aria-label="Valor" value={c.valor} onChange={(e) => mudar({ valor: e.target.value })} className="!w-40" /> : null}</> : null}
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

const INCOMPLETOS = [{ nome: "Lia Exemplo", tel: "91 99999-0001", email: "lia@example.com", parou: "Etapa 2", quando: "hoje, 09:14" }, { nome: "Caio Exemplo", tel: "91 99999-0002", email: "caio@example.com", parou: "Etapa 3", quando: "ontem, 18:40" }];
export function Incompletos() {
  const toast = useToast();
  return (
    <Card title="Leads incompletos">
      <Button size="sm" icon={RefreshCw} onClick={() => toast("Lista atualizada (exemplo).")}>Atualizar</Button>
      {INCOMPLETOS.length === 0 ? <EmptyState title="Nenhum lead incompleto agora" text="Quem parar no meio aparece aqui." /> : <ul className="mt-2 divide-y divide-line">{INCOMPLETOS.map((l) => (
        <li key={l.tel} className="flex flex-wrap items-center gap-2 py-2"><div className="min-w-40 flex-1"><p className="font-medium">{l.nome}</p><p className="text-xs text-muted">Parou na {l.parou.toLowerCase()} · {l.quando}</p></div>
          <Button size="sm" icon={MessageCircle} onClick={() => window.open(`https://wa.me/55${l.tel.replace(/\D/g, "")}`, "_blank", "noreferrer")}>Chamar no WhatsApp</Button><Button size="sm" variant="ghost" icon={Mail} onClick={() => window.open(`mailto:${l.email}`)}>Enviar e-mail</Button></li>
      ))}</ul>}
    </Card>
  );
}
