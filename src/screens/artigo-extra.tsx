"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { nf } from "@/lib/example";
import { useStored } from "@/lib/store";

const Secao = ({ titulo, children }: { titulo: string; children: ReactNode }) => <details className="rounded-xl border border-line bg-surface p-3"><summary className="cursor-pointer font-semibold">{titulo}</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div></details>;

/** Subtítulo, briefing, SEO, compartilhamento, chamadas, leia também, publicação e desempenho. */
export function ArtigoExtras({ id, titulo, resumo, slug, outros, onStatus, onVer }: { id: string; titulo: string; resumo: string; slug: string; outros: string[]; onStatus: (s: string) => void; onVer: () => void }) {
  const toast = useToast();
  const [todos, setTodos] = useStored<Record<string, Record<string, string>>>("artigos:extras", {});
  const v = todos[id] ?? {};
  const set = (k: string, x: string) => setTodos((a) => ({ ...a, [id]: { ...a[id], [k]: x } }));
  const campo = (k: string, label: string, placeholder = "", longo = false, type = "text") => (
    <Field label={label}>{(p) => (longo ? <Textarea {...p} rows={2} placeholder={placeholder} value={v[k] ?? ""} onChange={(e) => set(k, e.target.value)} /> : <Input {...p} type={type} placeholder={placeholder} value={v[k] ?? ""} onChange={(e) => set(k, e.target.value)} />)}</Field>
  );
  const falta = [!titulo && "título", !resumo && "resumo", !slug && "endereço", !v.alt && "texto alternativo da capa"].filter(Boolean);
  const vinculados = (v.leia ?? "").split("|").filter(Boolean);
  return (
    <>
      <Secao titulo="Subtítulo e briefing">{campo("subtitulo", "Subtítulo (opcional, abaixo do título)")}{campo("tema", "Tema do artigo", "Ex.: por que os leads somem depois do primeiro contato")}{campo("publico", "Para quem é o artigo", "Ex.: donos de clínicas e lojas", true)}{campo("porque", "Por que o CTA faz sentido depois deste artigo", "", true)}{campo("tags", "Tags (separe por vírgula)")}{campo("autoria", "Nota de autoria", "Ex.: produzido com apoio de IA e revisado pela equipe")}</Secao>
      <Secao titulo="Metadados e prévia no Google">{campo("metaTitulo", "Meta title", "Se vazio, usa o título")}{campo("metaDescricao", "Meta description", "Se vazio, usa o resumo", true)}<div className="rounded-lg border border-line p-2 sm:col-span-2"><p className="text-xs text-faint">gruposrv.com.br/blog/{slug || "…"}</p><p className="text-link">{v.metaTitulo || titulo || "Título do artigo"}</p><p className="text-xs text-muted">{v.metaDescricao || resumo || "Descrição"}</p></div></Secao>
      <Secao titulo="Compartilhamento (WhatsApp, LinkedIn, X)">{campo("redesTitulo", "Título para redes")}{campo("redesDescricao", "Descrição para redes", "", true)}{campo("alt", "Texto alternativo da capa", "Descreva a imagem para quem não a vê")}{campo("credito", "Crédito da capa")}</Secao>
      <Secao titulo="Chamada para ação">{campo("cta", "Texto do CTA principal", "Ex.: Faça o pré-diagnóstico")}{campo("ctaDestino", "Destino", "/maquinadevendas")}{campo("cta2", "CTA secundário", "Ex.: Leia o guia completo")}{campo("cta2Destino", "Destino do secundário", "/blog/…")}<Field label="Onde aparece">{(p) => <Select {...p} value={v.onde ?? "ambos"} onChange={(e) => set("onde", e.target.value)}><option value="ambos">No meio e no fim</option><option value="fim">Só no fim</option><option value="meio">Só no meio</option></Select>}</Field></Secao>
      <Secao titulo="Leia também (2 a 4)">{outros.map((o) => <Checkbox key={o} label={o} checked={vinculados.includes(o)} onChange={(on) => set("leia", (on ? [...vinculados, o].slice(0, 4) : vinculados.filter((x) => x !== o)).join("|"))} />)}<p className="text-xs text-faint sm:col-span-2">Se não escolher, entram os mais recentes da mesma categoria.</p></Secao>
      <Secao titulo="Publicação">
        {campo("agendar", "Data e hora para publicar", "", false, "datetime-local")}{campo("revisar", "Revisar o conteúdo de novo em", "", false, "date")}
        <p className="text-muted sm:col-span-2">{falta.length ? `Falta para publicar: ${falta.join(", ")}.` : "Pronto para publicar."}</p>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button size="sm" onClick={() => toast(falta.length ? `Falta: ${falta.join(", ")}.` : "Publicação validada.")}>Validar publicação</Button><Button size="sm" onClick={() => { onStatus("Em revisão"); toast("Enviado para revisão."); }}>Enviar para revisão</Button><Button size="sm" onClick={() => { const ap = v.aprovado ? "" : "sim"; set("aprovado", ap); toast(ap ? "Artigo aprovado." : "Aprovação desfeita."); }}>{v.aprovado ? "Desfazer aprovação" : "Aprovar"}</Button><Button size="sm" variant="ghost" onClick={() => { onStatus("Rascunho"); toast("Artigo tirado do ar."); }}>Tirar do ar</Button><Button size="sm" variant="ghost" onClick={onVer}>Ver no blog</Button></div>
      </Secao>
      <Secao titulo="Desempenho (90 dias)">{[["Visitas", nf(1240)], ["Leitura 50%", "61%"], ["Taxa do CTA", "4,2%"]].map(([k, x]) => <div key={k}><p className="text-xs text-faint">{k} (exemplo)</p><p className="text-lg font-semibold">{x}</p></div>)}</Secao>
    </>
  );
}
