"use client";

/** Janela "Criar" do topo: Tarefa, Documento, Lembrete, Quadro branco e Painéis. */
import { AlarmClock, Bell, Columns2, List, Paperclip, Table2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { criarDocumentoRapidoAcao, prepararAnexoLembreteAcao } from "@/acoes/atalhos";
import { criarTelaAcao } from "@/acoes/telas";
import { dataLocal, horaLocal, instante, somarDias } from "@/dominio/agenda";
import { ANTECEDENCIAS, type BlocoDocumento, type Lembrete } from "@/dominio/atalhos";
import { criarLembrete, meuId } from "@/lib/atalhos";
import { extrasOk, idDaLista, pessoas, real } from "@/lib/dados-reais";
import { enviarAnexo } from "@/lib/envios/anexo";
import { CLIENTS, PEOPLE, TODAY } from "@/lib/example";
import { ME } from "@/lib/profile";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "../app-context";

export type AbaCriar = "tarefa" | "documento" | "lembrete" | "quadro" | "paineis";
const ABAS: { id: AbaCriar; name: string }[] = [{ id: "tarefa", name: "Tarefa" }, { id: "documento", name: "Documento" }, { id: "lembrete", name: "Lembrete" }, { id: "quadro", name: "Quadro branco" }, { id: "paineis", name: "Painéis" }];

const titulo = "w-full border-0 bg-transparent text-lg font-medium outline-none placeholder:text-faint";
const Rodape = ({ children }: { children: ReactNode }) => <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">{children}</div>;
const Erro = ({ texto }: { texto: string }) => (texto ? <p role="alert" className="text-sm text-bad">{texto}</p> : null);
const useListas = () => useApp().spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));

function NovaTarefa({ fechar }: { fechar: () => void }) {
  const app = useApp();
  const toast = useToast();
  const listas = useListas();
  const [v, setV] = useState({ title: "", description: "", list: "", owner: ME, client: app.client === "all" ? "" : app.client, priority: "normal", due: "" });
  const [erro, setErro] = useState("");
  const lista = v.list || listas[0] || "";
  const criar = () => {
    if (!v.title.trim()) return setErro("Dê um nome à tarefa.");
    if (!lista) return setErro("Crie uma lista antes de criar tarefas.");
    app.addTask({ title: v.title.trim(), description: v.description, list: lista, owners: [v.owner], client: v.client, priority: v.priority as "normal", due: v.due });
    toast(`Tarefa criada: ${v.title.trim()}.`);
    fechar();
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); criar(); }} className="flex flex-col gap-3">
      <input autoFocus aria-label="Nome da tarefa" placeholder="Nome da tarefa" className={titulo} value={v.title} onChange={(e) => { setErro(""); setV({ ...v, title: e.target.value }); }} />
      <Textarea aria-label="Descrição da tarefa" placeholder="Adicionar descrição" rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Lista">{(p) => <Select {...p} value={lista} onChange={(e) => setV({ ...v, list: e.target.value })}>{listas.map((l) => <option key={l}>{l}</option>)}</Select>}</Field>
        <Field label="Responsável">{(p) => <Select {...p} value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })}>{PEOPLE.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
        <Field label="Cliente">{(p) => <Select {...p} value={v.client} onChange={(e) => setV({ ...v, client: e.target.value })}><option value="">Sem cliente</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <Field label="Prioridade">{(p) => <Select {...p} value={v.priority} onChange={(e) => setV({ ...v, priority: e.target.value })}><option value="urgente">Urgente</option><option value="alta">Alta</option><option value="normal">Normal</option><option value="baixa">Baixa</option></Select>}</Field>
        <Field label="Vencimento">{(p) => <Input {...p} type="date" value={v.due} onChange={(e) => setV({ ...v, due: e.target.value })} />}</Field>
      </div>
      <Erro texto={erro} />
      <Rodape>
        <Button variant="ghost" className="mr-auto" onClick={() => { fechar(); app.openCreate(); }}>Mais opções (subtarefas, anexos, Emma)</Button>
        <Button variant="primary" type="submit">Criar tarefa</Button>
      </Rodape>
    </form>
  );
}

const NOVO_BLOCO: Record<BlocoDocumento["tipo"], () => BlocoDocumento> = {
  tabela: () => ({ tipo: "tabela", celulas: [["", "", ""], ["", "", ""], ["", "", ""]] }),
  colunas: () => ({ tipo: "colunas", textos: ["", ""] }),
  lista: () => ({ tipo: "lista", texto: "" }),
};

function Bloco({ b, n, mudar, tirar }: { b: BlocoDocumento; n: number; mudar: (b: BlocoDocumento) => void; tirar: () => void }) {
  const nome = b.tipo === "tabela" ? "Tabela" : b.tipo === "colunas" ? "Colunas" : "Lista";
  return (
    <fieldset className="rounded-lg border border-line p-2">
      <legend className="flex items-center gap-1 px-1 text-xs font-medium text-muted">{nome}<IconButton icon={X} size={13} className="!size-6" label={`Tirar ${nome.toLowerCase()} ${n}`} onClick={tirar} /></legend>
      {b.tipo === "tabela" ? (
        <div className="flex flex-col gap-1 overflow-x-auto">
          {b.celulas.map((linha, i) => (
            <div key={i} className="flex gap-1">
              {linha.map((c, j) => <Input key={j} aria-label={`Tabela ${n}, linha ${i + 1}, coluna ${j + 1}`} placeholder={i === 0 ? "Título" : ""} className={i === 0 ? "font-semibold" : ""} value={c}
                onChange={(e) => mudar({ ...b, celulas: b.celulas.map((l, x) => (x === i ? l.map((y, z) => (z === j ? e.target.value : y)) : l)) })} />)}
            </div>
          ))}
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => mudar({ ...b, celulas: [...b.celulas, b.celulas[0].map(() => "")] })}>+ Linha</Button>
            <Button size="sm" variant="ghost" disabled={b.celulas[0].length >= 6} onClick={() => mudar({ ...b, celulas: b.celulas.map((l) => [...l, ""]) })}>+ Coluna</Button>
          </div>
        </div>
      ) : b.tipo === "colunas" ? (
        <div className="grid grid-cols-2 gap-2">{b.textos.map((t, i) => <Textarea key={i} aria-label={`Colunas ${n}, texto da coluna ${i + 1}`} value={t} onChange={(e) => mudar({ ...b, textos: b.textos.map((y, x) => (x === i ? e.target.value : y)) })} />)}</div>
      ) : <Textarea aria-label={`Itens da lista ${n}, um por linha`} placeholder="Um item por linha" value={b.texto} onChange={(e) => mudar({ ...b, texto: e.target.value })} />}
    </fieldset>
  );
}

function NovoDocumento({ fechar }: { fechar: () => void }) {
  const app = useApp();
  const toast = useToast();
  const listas = useListas();
  const [destino, setDestino] = useState("");
  const [nome, setNome] = useState("");
  const [texto, setTexto] = useState("");
  const [blocos, setBlocos] = useState<BlocoDocumento[]>([]);
  const [privado, setPrivado] = useState(false);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState("");
  const criar = async () => {
    setIndo(true); setErro("");
    const r = await criarDocumentoRapidoAcao({ titulo: nome, privado, listaId: destino ? idDaLista(destino) ?? null : null, texto, blocos }).catch(() => ({ id: undefined, erro: "Não foi possível falar com o servidor." }));
    setIndo(false);
    if (!r.id) return setErro(r.erro ?? "Não foi possível criar.");
    toast("Documento criado.");
    fechar();
    app.navigate("editor-de-documento", r.id);
  };
  return (
    <div className="flex flex-col gap-3">
      <Select aria-label="Onde guardar o documento" value={destino} onChange={(e) => setDestino(e.target.value)}>
        <option value="">Meus documentos</option>
        {listas.map((l) => <option key={l} value={l}>Na lista {l}</option>)}
      </Select>
      <input autoFocus aria-label="Nome do documento" placeholder="Dê um nome a este documento..." className={titulo} value={nome} onChange={(e) => setNome(e.target.value)} />
      <Textarea aria-label="Texto do documento" placeholder="Comece a escrever" rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} />
      {blocos.map((b, i) => <Bloco key={i} n={i + 1} b={b} mudar={(x) => setBlocos((l) => l.map((y, j) => (j === i ? x : y)))} tirar={() => setBlocos((l) => l.filter((_, j) => j !== i))} />)}
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-xs text-faint">Adicionar</span>
        <Button size="sm" variant="ghost" icon={Table2} onClick={() => setBlocos((l) => [...l, NOVO_BLOCO.tabela()])}>Tabela</Button>
        <Button size="sm" variant="ghost" icon={Columns2} onClick={() => setBlocos((l) => [...l, NOVO_BLOCO.colunas()])}>Coluna</Button>
        <Button size="sm" variant="ghost" icon={List} onClick={() => setBlocos((l) => [...l, NOVO_BLOCO.lista()])}>Lista</Button>
      </div>
      <Erro texto={erro} />
      <Rodape>
        <span className="mr-auto"><Switch label="Privado" checked={privado} onChange={setPrivado} /></span>
        <Button variant="ghost" onClick={() => { fechar(); app.navigate("documentos"); }}>Ver documentos</Button>
        <Button variant="primary" loading={indo} onClick={() => void criar()}>Criar documento</Button>
      </Rodape>
    </div>
  );
}

/** Daqui a uma hora, arredondado para 5 minutos, no horário de Belém. */
function daquiA(minutos: number) {
  const d = new Date(Math.ceil((Date.now() + minutos * 60_000) / 300_000) * 300_000).toISOString();
  return { dia: dataLocal(d), hora: horaLocal(d) };
}
const proximaSegunda = () => somarDias(TODAY, ((8 - new Date(`${TODAY}T12:00:00Z`).getUTCDay()) % 7) || 7);

function NovoLembrete({ fechar, verLembretes }: { fechar: () => void; verLembretes: () => void }) {
  const toast = useToast();
  const banco = extrasOk();
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState<string | null>(null);
  const [{ dia, hora }, setQuando] = useState(() => daquiA(60));
  const [para, setPara] = useState(meuId);
  const [antes, setAntes] = useState(0);
  const [anexos, setAnexos] = useState<Lembrete["anexos"]>([]);
  const [enviando, setEnviando] = useState(false);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState("");

  // "/" no nome abre os comandos.
  const barra = nome.match(/(?:^|\s)\/([^/\s]*)$/);
  const comandos: [string, () => void][] = [
    ["daqui a 1 hora", () => setQuando(daquiA(60))],
    ["hoje às 18h", () => setQuando({ dia: TODAY, hora: "18:00" })],
    ["amanhã às 9h", () => setQuando({ dia: somarDias(TODAY, 1), hora: "09:00" })],
    ["próxima segunda às 9h", () => setQuando({ dia: proximaSegunda(), hora: "09:00" })],
    ["descrição", () => setDescricao((d) => d ?? "")],
    ...(banco ? PEOPLE.map((p): [string, () => void] => [p === ME ? "para mim" : `para ${p}`, () => setPara(pessoas.get(p) ?? meuId())]) : []),
  ];
  const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const achados = barra ? comandos.filter(([c]) => sem(c).includes(sem(barra[1]))) : [];
  const usar = (fazer: () => void) => { fazer(); setNome(nome.replace(/(^|\s)\/[^/\s]*$/, "")); };

  const anexar = async (arquivos: FileList | null) => {
    if (!arquivos?.length) return;
    setEnviando(true); setErro("");
    try {
      for (const f of [...arquivos].slice(0, 5 - anexos.length)) {
        const a = await enviarAnexo(prepararAnexoLembreteAcao, f, f.name, () => {});
        setAnexos((l) => [...l, { chave: a.chave, nome: a.nome, mime: a.mime }]);
      }
    } catch (e) { setErro((e as Error).message); }
    setEnviando(false);
  };
  const criar = async () => {
    if (!nome.trim()) return setErro("Dê um nome ao lembrete.");
    if (!dia || !hora) return setErro("Escolha o dia e a hora.");
    if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
    setIndo(true);
    const falhou = await criarLembrete({ titulo: nome.trim(), descricao: descricao ?? "", quando: instante(dia, hora).toISOString(), antes, para, anexos });
    setIndo(false);
    if (falhou) return setErro(falhou);
    toast("Lembrete criado.");
    fechar();
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <input autoFocus aria-label="Nome do lembrete" placeholder='Nome do lembrete ou digite "/" para comandos' className={titulo} value={nome}
          onChange={(e) => { setErro(""); setNome(e.target.value); }}
          onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); if (achados.length) usar(achados[0][1]); else void criar(); }} />
        {achados.length ? (
          <ul aria-label="Comandos" className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-line bg-raised p-1">
            {achados.map(([c, fazer]) => <li key={c}><button type="button" className="min-h-8 w-full rounded px-2 text-left hover:bg-hover" onClick={() => usar(fazer)}>/{c}</button></li>)}
          </ul>
        ) : null}
      </div>
      {descricao === null
        ? <button type="button" className="self-start text-muted hover:text-ink" onClick={() => setDescricao("")}>Adicionar descrição</button>
        : <Textarea aria-label="Descrição do lembrete" rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label={dia === TODAY ? "Hoje" : "Dia"}>{(p) => <Input {...p} type="date" value={dia} onChange={(e) => setQuando({ dia: e.target.value, hora })} />}</Field>
        <Field label="Hora">{(p) => <Input {...p} type="time" value={hora} onChange={(e) => setQuando({ dia, hora: e.target.value })} />}</Field>
        <Field label="Para quem">{(p) => <Select {...p} value={para} disabled={!banco} onChange={(e) => setPara(e.target.value)}>{PEOPLE.map((x) => <option key={x} value={pessoas.get(x)}>{x === ME ? "Para mim" : x}</option>)}</Select>}</Field>
        <Field label="Notifique-me">{(p) => <Select {...p} value={antes} onChange={(e) => setAntes(Number(e.target.value))}>{ANTECEDENCIAS.map(([m, n]) => <option key={m} value={m}>{n}</option>)}</Select>}</Field>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-faint"><Bell size={13} aria-hidden className="mt-0.5 shrink-0" />O aviso aparece na plataforma e no sino. Com a plataforma aberta e as notificações permitidas, o navegador também avisa.</p>
      {banco ? null : <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn">O banco ainda não foi atualizado: o lembrete fica só neste navegador, só para você e sem anexo.</p>}
      {anexos.length ? <ul className="flex flex-wrap gap-1">{anexos.map((a) => <li key={a.chave} className="flex items-center gap-1 rounded-lg bg-subtle pl-2 text-xs">{a.nome}<IconButton icon={X} size={13} className="!size-6" label={`Tirar ${a.nome}`} onClick={() => setAnexos((l) => l.filter((x) => x !== a))} /></li>)}</ul> : null}
      <Erro texto={erro} />
      <Rodape>
        <Button variant="ghost" className="mr-auto" icon={AlarmClock} onClick={() => { fechar(); verLembretes(); }}>Ver meus lembretes</Button>
        {banco && real() ? (
          <label className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action" title="Anexar arquivo">
            <Paperclip size={16} aria-hidden /><input type="file" multiple className="sr-only" aria-label="Anexar arquivo ao lembrete" onChange={(e) => { void anexar(e.target.files); e.target.value = ""; }} />
          </label>
        ) : null}
        <Button variant="primary" loading={indo || enviando} onClick={() => void criar()}>Criar lembrete</Button>
      </Rodape>
    </div>
  );
}

function NovoQuadro({ fechar }: { fechar: () => void }) {
  const app = useApp();
  const [nome, setNome] = useState("");
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState("");
  const criar = async () => {
    setIndo(true); setErro("");
    const r = await criarTelaAcao("quadro", nome.trim() || "Quadro sem título").catch(() => null);
    setIndo(false);
    if (!r?.id) return setErro(r?.erro ?? "Não foi possível criar.");
    fechar();
    app.navigate("editor-de-quadro", r.id);
  };
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void criar(); }}>
      <input autoFocus aria-label="Nome do quadro branco" placeholder="Nome do quadro branco" className={titulo} value={nome} onChange={(e) => setNome(e.target.value)} />
      <Erro texto={erro} />
      <Rodape>
        <Button variant="ghost" className="mr-auto" onClick={() => { fechar(); app.navigate("quadros-brancos"); }}>Ver quadros</Button>
        <Button variant="primary" type="submit" loading={indo}>Criar quadro branco</Button>
      </Rodape>
    </form>
  );
}

function Paineis({ fechar }: { fechar: () => void }) {
  const app = useApp();
  const listas = useListas();
  const [lista, setLista] = useState("");
  const escolhida = lista || listas[0] || "";
  return (
    <div className="flex flex-col gap-3">
      <Field label="Painel de uma lista">{(p) => <Select {...p} value={escolhida} onChange={(e) => setLista(e.target.value)}>{listas.map((l) => <option key={l}>{l}</option>)}</Select>}</Field>
      <Rodape>
        <Button variant="ghost" className="mr-auto" onClick={() => { fechar(); app.navigate("painel-de-gestao"); }}>Abrir o Painel de Gestão</Button>
        <Button variant="primary" disabled={!escolhida} onClick={() => { fechar(); app.navigate("lista", `${escolhida}|painel`); }}>Abrir painel da lista</Button>
      </Rodape>
    </div>
  );
}

export function JanelaCriar({ aba, mudarAba, fechar, verLembretes }: { aba: AbaCriar | null; mudarAba: (a: AbaCriar) => void; fechar: () => void; verLembretes: () => void }) {
  return (
    <Dialog open={!!aba} onClose={fechar} title="Criar">
      <div className="flex flex-col gap-3">
        <Tabs label="O que criar" items={ABAS} value={aba ?? "tarefa"} onChange={(id) => mudarAba(id as AbaCriar)} />
        {aba === "tarefa" ? <NovaTarefa fechar={fechar} /> : aba === "documento" ? <NovoDocumento fechar={fechar} /> : aba === "lembrete" ? <NovoLembrete fechar={fechar} verLembretes={verLembretes} /> : aba === "quadro" ? <NovoQuadro fechar={fechar} /> : aba === "paineis" ? <Paineis fechar={fechar} /> : null}
      </div>
    </Dialog>
  );
}
