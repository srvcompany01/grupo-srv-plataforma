/**
 * Ligação entre a interface e o banco. Só roda no navegador, depois que o servidor confere quem entrou:
 * no servidor estas coleções seriam divididas entre pessoas diferentes.
 * A interface continua usando as mesmas coleções de sempre; aqui elas são preenchidas com os dados reais e cada mudança é gravada.
 */
import { adicionarCampoExistente, criarCampoPersonalizado, removerCampoDaLista, salvarValorCampo } from "@/acoes/campos";
import { marcarTrabalhadoHojeAcao } from "@/acoes/clientes";
import { salvarCamposClienteAcao } from "@/acoes/clientes/galeria";
import { definirAparenciaAcao } from "@/acoes/aparencia";
import {
  arquivarCampoInterface, atualizarCampoInterface, excluirCampoInterface, criarClienteInterface, criarListaInterface, criarPastaInterface, criarTarefaInterface,
  criarVisaoInterface, detalhesTarefa, excluirVisaoInterface, favoritarListaInterface, mudarVisaoInterface, salvarCadastroInterface,
} from "@/acoes/interface";
import { criarEspacoNavegacao, excluirItemNavegacao, renomearItemNavegacao } from "@/acoes/navegacao";
import { definirTagClienteDaTarefa } from "@/acoes/tags-clientes";
import { definirEtiquetasPorNomeAcao, excluirEtiquetaDoEspacoAcao, mudarEtiquetaAcao, usoDaEtiquetaAcao } from "@/acoes/tarefa-interface";
import { atualizarTagCliente } from "@/acoes/tags-clientes";
import { corDaEtiquetaNova } from "@/dominio/etiquetas";
import { chaveEtiqueta, lerAparencia, lerAparencias, type Aparencia } from "@/dominio/aparencia";
import { normalizarHex } from "@/dominio/campos-gestao";
import { aparenciaDe, aplicarAparencias, guardarAparencia } from "./aparencia";
import { arquivarTarefasAcao, atualizarTarefaAcao, comentarAcao, definirRecorrenciaAcao, definirResponsaveisAcao, lancarTempoAcao, prepararEnvioAnexoAcao } from "@/acoes/tarefas";
import { MAX_ANEXOS } from "@/dominio/anexos";
import { descricaoParaTexto } from "@/dominio/descricao";
import { extrairMencoes, mencoesDaEdicao, mencoesParaEdicao } from "@/dominio/mencoes";
import type { StatusLista } from "@/dominio/tarefas";
import type { Json } from "@/infra/supabase/tipos";
import type { Carga } from "@/servicos/interface";
import { addDays, CLIENTS, daysBetween, definirHoje, PEOPLE, SPACES, SUBTASKS, TASKS, TODAY, type Client, type Entry, type Space, type Task } from "./example";
import { esquecerPosts, mudarPost, postDoBanco } from "./dados-posts";
import { dataDeHoje } from "@/dominio/filtros";
import { DEFAULT_STATUSES, EXAMPLE_FIELDS, newSetup, type CustomField, type FieldKind, type ListSetup, type StatusDef } from "./lists";
import { enviarAnexo } from "./envios/anexo";
import { comentarAtribuindoAcao, gravarExtraAcao, removerAnexoAcao, seguirTarefaAcao } from "@/acoes/interface-extras";
import type { Extras } from "@/servicos/interface-extras";
import { definirEu } from "./profile";
import { touch, update } from "./store";

type Ref = { id?: string; cor?: string; icone?: string };
type RefLista = Ref & { nome: string; espaco?: Ref; paraBanco: Map<string, string> };
type Repeticao = { nome: string; detalhe?: Task["repeat"]; prazo: string };
type Adicionais = Pick<Task, "checklist" | "links" | "kind" | "format" | "channel" | "department">;
type RefTarefa = Ref & { lista?: RefLista; pai?: string; segundos: number; comentarios: number; doc: Json | null; texto: string; repeticao?: Repeticao; extras?: Adicionais; anexos?: Map<string, string>; locais?: Record<string, string> };

const SEP = "\u0000";
let ligado = false;
/** O banco já tem onde guardar o que é da interface nova (migração 94)? */
let comExtras = false;
export const extrasOk = () => comExtras;
const ADICIONAIS = ["checklist", "links", "kind", "format", "channel", "department"] as const;
const seguidas = new Set<string>();
export const segueTarefa = (id: string) => seguidas.has(id);
export function seguirTarefa(id: string, seguir: boolean): void {
  if (seguir) seguidas.add(id); else seguidas.delete(id);
  touch();
  void gravar("Seguir a tarefa", async () => { const ref = tarefas.get(id); return ref?.id ? seguirTarefaAcao(ref.id, seguir) : { erro: "a tarefa não está gravada." }; });
}
/** As ligações vão para o banco com o identificador dele, que não muda; o número da tela é só daqui. */
function gravarAdicionais(id: string, titulo: string, ref: RefTarefa): void {
  adiar(`extras:${id}`, 800, () => void gravar(`“${titulo || "Tarefa"}”`, async () => {
    if (!ref.id) return { erro: "a tarefa não está gravada." };
    const links = ref.extras?.links?.map((l) => ({ ...l, id: tarefas.get(l.id)?.id ?? l.id }));
    return gravarExtraAcao("tarefa", ref.id, "extras", { ...ref.extras, links });
  }));
}
let papel: Carga["eu"]["papel"] = "membro";
let campoSegmento: string | null = null;
const espacos = new Map<string, Ref>(), pastas = new Map<string, Ref>();
let etiquetas: { id?: string; espacoId: string; nome: string; cor: string }[] = [];
const paiDoEspaco = new Map<string, string>();
/** Favoritos e ocultos da barra lateral gravados para esta pessoa (veja lib/barra-lateral). */
export let barraGravada: unknown;
export const listas = new Map<string, RefLista>();
/** Identificador da lista no banco, pelo nome que a interface usa. */
export const idDaLista = (nome: string) => listas.get(nome)?.id;
/** Identificador do espaço ou da pasta no banco ("Sem espaço" e "Sem pasta" não têm). */
export const idDoLocal = (espaco: string, pasta?: string) => (pasta === undefined ? espacos.get(espaco) : pastas.get(espaco + SEP + pasta))?.id;
const criadas = new Map<string, string>();
/** Dia em que a tarefa foi criada (AAAA-MM-DD), para os gráficos por data de criação. */
export const criadaEmDaTarefa = (id: string) => criadas.get(id) ?? "";
export const pessoas = new Map<string, string>(), clientes = new Map<string, Ref>();
const campos = new Map<string, Ref & { novo?: CustomField; ligado?: boolean }>();
const tarefas = new Map<string, RefTarefa>(), visoes = new Map<string, Ref[]>();
let setups: Record<string, ListSetup> = {};
let valores: Record<string, Record<string, string>> = {};
let marcas = new Map<string, Set<string>>();

/** Os status da lista com o identificador do banco, na ordem da tela. */
export function statusNoBanco(nome: string, daTela: StatusDef[]): { id: string; name: string }[] {
  const lista = listas.get(nome);
  return daTela.flatMap((s) => { const id = lista?.paraBanco.get(s.id); return id ? [{ id, name: s.name }] : []; });
}

/** Links antigos (avisos, e-mails, favoritos, IA) trazem o identificador do banco; as telas usam número ou nome. */
export function paramDaTela(tela: string, param: string): string {
  if (!ligado || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(param)) return param;
  if (tela === "tarefa") return tarefaDoBanco(param) ?? param;
  if (tela === "pasta") { const achada = [...pastas].find(([, r]) => r.id === param)?.[0]; return achada ? achada.replace(SEP, "|") : param; }
  const mapa = tela === "lista" ? listas : tela === "espaco" ? espacos : null;
  return (mapa && [...mapa].find(([, r]) => r.id === param)?.[0]) ?? param;
}
/** Os botões do post também andam com o status da tarefa; se a lista não tem aquele status, só o post muda. */
export function semStatusAlheio(id: string, patch: Partial<Task>): Partial<Task> {
  const lista = tarefas.get(id)?.lista;
  if (!ligado || !patch.post || !patch.status || !lista || lista.paraBanco.has(patch.status)) return patch;
  const { status: _, ...resto } = patch;
  return resto;
}
/** Número da tarefa na interface a partir do identificador do banco. */
export const tarefaDoBanco = (id: string) => [...tarefas].find(([, t]) => t.id === id)?.[0];

/** Há dados reais carregados nesta aba? */
export const real = () => ligado;
export const papelReal = () => papel;
export const setupInicial = () => structuredClone(setups);
export const valoresIniciais = () => structuredClone(valores);

/* ---------- Avisos ---------- */
const ouvintes = new Set<(m: string) => void>();
export function ouvirAvisos(fn: (m: string) => void): () => void { ouvintes.add(fn); return () => { ouvintes.delete(fn); }; }
const ultimo = new Map<string, number>();
export function avisar(m: string, chave = m, pausa = 4000): void {
  if (Date.now() - (ultimo.get(chave) ?? 0) < pausa) return;
  ultimo.set(chave, Date.now());
  ouvintes.forEach((fn) => fn(m));
}
/** O desenho tem esta função, mas o banco ainda não tem onde guardar: vale só até recarregar. */
export function semLigacao(o_que: string): void { if (ligado) avisar(`${o_que}: ainda não fica gravado. Some ao recarregar a página.`, `sem:${o_que}`, 60_000); }

/* ---------- Fila de gravação: uma por vez, na ordem em que a pessoa fez ---------- */
type Resposta = { erro?: string } | null | undefined | void;
let fila: Promise<void> = Promise.resolve();
let naFila = 0;
export function gravar(o_que: string, fn: () => Promise<Resposta>): Promise<void> {
  naFila++;
  fila = fila.then(async () => {
    try {
      const r = await fn();
      if (r?.erro) avisar(`${o_que}: ${r.erro} Recarregue a página para ver o que está gravado.`);
    } catch (e) {
      console.error(e);
      avisar(`${o_que}: não foi gravado. Confira a internet e recarregue a página.`);
    } finally { naFila--; }
  });
  return fila;
}

/** Nada esperando para ser gravado? */
export const ociosa = () => naFila === 0 && adiados.size === 0;
const adiados = new Map<string, { relogio: number; executar: () => void }>();
export function adiar(chave: string, demora: number, executar: () => void): void {
  const antes = adiados.get(chave);
  if (antes) window.clearTimeout(antes.relogio);
  adiados.set(chave, { executar, relogio: window.setTimeout(() => soltar(chave), demora) });
}
export function soltar(chave: string): void {
  const a = adiados.get(chave);
  if (!a) return;
  window.clearTimeout(a.relogio);
  adiados.delete(chave);
  a.executar();
}
/** Grava agora o que ainda esperava a pessoa parar de digitar. */
export function gravarPendentes(): void { [...adiados.keys()].forEach(soltar); }
const aoSair = (e: BeforeUnloadEvent) => { gravarPendentes(); if (naFila > 0) e.preventDefault(); };
const aoEsconder = () => { if (document.visibilityState === "hidden") gravarPendentes(); };

/* ---------- Leitura ---------- */
const preencher = <T,>(alvo: T[], novos: T[]) => { alvo.length = 0; for (const x of novos) alvo.push(x); };
const horario = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Belem", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const quando = (iso: string) => (iso ? horario.format(new Date(iso)) : "");
export const tamanho = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

const CORES: [StatusDef["color"], number, number, number][] = [
  ["gray", 0x5d, 0x60, 0x6b], ["blue", 0x1d, 0x66, 0xc9], ["indigo", 0x4f, 0x46, 0xd9], ["violet", 0x8b, 0x3f, 0xd1], ["pink", 0xd4, 0x28, 0x6a], ["red", 0xc9, 0x34, 0x34],
  ["orange", 0xc9, 0x4f, 0x06], ["amber", 0x94, 0x66, 0x00], ["brown", 0x8d, 0x55, 0x24], ["green", 0x17, 0x80, 0x4f], ["teal", 0x0b, 0x7f, 0x73],
];
function corMaisProxima(hex: string): StatusDef["color"] {
  const n = parseInt(hex.replace("#", ""), 16);
  if (Number.isNaN(n)) return "gray";
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  return [...CORES].sort((a, z) => (a[1] - r) ** 2 + (a[2] - g) ** 2 + (a[3] - b) ** 2 - ((z[1] - r) ** 2 + (z[2] - g) ** 2 + (z[3] - b) ** 2))[0][0];
}
const apelido = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "status";

/** Os status da lista no formato da interface: o primeiro é o início e o último é a conclusão. */
function traduzirStatus(lista: StatusLista[]): { defs: StatusDef[]; paraBanco: Map<string, string>; daInterface: Map<string, string> } {
  const inicio = lista.find((s) => s.categoria === "todo") ?? lista[0];
  const fim = lista.find((s) => s.categoria === "done") ?? (lista.length > 1 ? lista[lista.length - 1] : undefined);
  const aprova = lista.find((s) => s !== inicio && s !== fim && /aprova/i.test(s.nome));
  const anda = lista.find((s) => s !== inicio && s !== fim && s !== aprova && s.categoria === "in_progress");
  const paraBanco = new Map<string, string>(), daInterface = new Map<string, string>();
  const ordem = [inicio, ...lista.filter((s) => s !== inicio && s !== fim), fim].filter((s): s is StatusLista => !!s);
  const defs = ordem.map((s) => {
    let id = s === inicio ? "pendente" : s === fim ? "publicado" : s === aprova ? "aprovacao" : s === anda ? "progresso" : `s-${apelido(s.nome)}`;
    while (paraBanco.has(id)) id += "-2";
    paraBanco.set(id, s.id);
    daInterface.set(s.id, id);
    return { id, name: s.nome, color: corMaisProxima(s.cor), cor: normalizarHex(s.cor) ?? undefined, aparencia: aparenciaDe(`status:${s.id}`) };
  });
  return { defs, paraBanco, daInterface };
}

const TIPO: Record<string, FieldKind> = { long_text: "textarea", progress_auto: "progressAuto", progress_manual: "progress", relationship: "relation", vote: "voting", instagram: "text", tiktok: "text" };
const TIPO_BANCO: Partial<Record<FieldKind, string>> = { textarea: "long_text", progressAuto: "progress_auto", progress: "progress_manual", relation: "relationship", voting: "vote" };
const VALOR_NOS_EXTRAS: FieldKind[] = ["relation", "tasks", "button"];
const SEM_TIPO: FieldKind[] = ["rollup", "aggregate"];
const VALOR_LOCAL: FieldKind[] = ["files", "relation", "tasks", "rollup", "aggregate", "formula", "button", "progressAuto"];
const VISAO: Record<string, string> = { cronograma: "linha" };
const visaoBanco = (v: string) => (v === "linha" ? "cronograma" : v);
/** Tipos que o banco aceita guardar (veja list_views.kind). Os outros valem só até recarregar. */
const VISOES_GRAVAVEIS = new Set(["lista", "kanban", "calendario", "tabela", "galeria", "linha", "carga", "atividade", "painel", "documentos"]);

function valorParaTela(kind: FieldKind, v: Json, nomes: Map<string, string>): string {
  if (v == null) return "";
  if (kind === "checkbox") return v === true ? "sim" : "";
  if (kind === "voting") return Number(v) > 0 ? "1" : "";
  if (kind === "people") return Array.isArray(v) ? v.map((x) => nomes.get(String(x)) ?? "").filter(Boolean).join("\n") : "";
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string").join("\n");
  return typeof v === "object" ? "" : String(v);
}
function valorParaBanco(kind: FieldKind, v: string): Json | null | undefined {
  if (!v) return null;
  if (kind === "checkbox") return true;
  if (["number", "money", "rating", "progress", "voting"].includes(kind)) { const n = Number(v.replace(",", ".")); return Number.isFinite(n) ? n : undefined; }
  if (kind === "labels") return v.split("\n");
  if (kind === "people") return v.split("\n").map((n) => pessoas.get(n)).filter((x): x is string => !!x);
  if (kind === "date") return Number(v.slice(0, 4)) < 2000 ? undefined : v;
  return v;
}

/** Os identificadores da interface são "T-" + número: sai sempre o mesmo para a mesma tarefa, então o link dela não muda. */
function idsDasTarefas(lista: Carga["tarefas"]): Map<string, string> {
  const usados = new Set<string>(), saida = new Map<string, string>();
  for (const t of [...lista].sort((a, b) => a.criadaEm.localeCompare(b.criadaEm) || a.id.localeCompare(b.id))) {
    const hex = t.id.replace(/-/g, "");
    let n = 6;
    while (usados.has(`T-${parseInt(hex.slice(0, n), 16)}`) && n < 13) n++;
    const id = `T-${parseInt(hex.slice(0, n), 16)}`;
    usados.add(id);
    saida.set(t.id, id);
  }
  return saida;
}

export const semRepetir = (usados: Set<string>, nome: string) => { let n = nome, i = 2; while (usados.has(n)) n = `${nome} (${i++})`; usados.add(n); return n; };
const ICONE_ESPACO: Record<string, string> = { briefcase: "admin", "badge-dollar-sign": "comercial", rocket: "operacao", users: "pessoas", megaphone: "marketing", package: "produtos", folder: "projetos", "folder-kanban": "projetos" };
const SITUACAO = { ativo: "Ativo", pausado: "Pausado", encerrado: "Encerrado" } as const;

export function aplicar(c: Carga & { extras?: Extras }): void {
  [espacos, pastas, listas, pessoas, clientes, campos, tarefas, visoes].forEach((m) => m.clear());
  papel = c.eu.papel;
  campoSegmento = c.campoSegmento;
  definirHoje(c.hoje);
  etiquetas = [...(c.etiquetas ?? [])];
  paiDoEspaco.clear();
  barraGravada = c.extras?.linhas.find((l) => l.escopo === "pessoa" && l.chave === "barra")?.valor;
  c.espacos.forEach((e) => { if (e.id && e.paiId) paiDoEspaco.set(e.id, e.paiId); });
  // Antes dos status, que já saem com o efeito deles.
  aplicarAparencias(lerAparencias(c.extras?.linhas.find((l) => l.escopo === "equipe" && l.chave === "aparencia")?.valor));

  const nomesUsados = new Set<string>(), nomeDe = new Map<string, string>();
  for (const p of c.pessoas) { const n = semRepetir(nomesUsados, p.nome); nomeDe.set(p.id, n); pessoas.set(n, p.id); }
  // A interface conta com quem está usando em primeiro lugar.
  preencher(PEOPLE, [...pessoas.keys()].sort((a, b) => Number(pessoas.get(b) === c.eu.id) - Number(pessoas.get(a) === c.eu.id)));
  definirEu({ name: nomeDe.get(c.eu.id) ?? c.eu.nome, email: c.eu.email, phone: "", photo: "" });
  // Quem saiu da equipe continua aparecendo nas tarefas dele, mas não na lista de escolha.
  for (const t of c.tarefas) for (const r of t.responsaveis) if (!nomeDe.has(r.id)) { const n = semRepetir(nomesUsados, r.nome); nomeDe.set(r.id, n); pessoas.set(n, r.id); }

  preencher(CLIENTS, c.clientes.map((x): Client => ({ id: x.id, name: x.nome, color: x.cor, segment: x.segmento, contact: "", since: x.desde, plan: 0 })));
  c.clientes.forEach((x) => { clientes.set(x.id, { id: x.id }); update<Record<string, string>>(`cliente-extra:${x.id}`, {}, () => ({ "E-mail": x.email, "Situação": SITUACAO[x.status] })); });

  const nomesEspacos = new Set<string>(), nomesListas = new Set<string>(), listaPorId = new Map<string, RefLista>(), tradutor = new Map<string, ReturnType<typeof traduzirStatus>>();
  preencher(SPACES, c.espacos.map((e): Space => {
    const nome = semRepetir(nomesEspacos, e.nome), espaco: Ref = { id: e.id ?? undefined, cor: e.cor, icone: e.icone }, nomesPastas = new Set<string>();
    espacos.set(nome, espaco);
    return { name: nome, icon: ICONE_ESPACO[e.icone] ?? "projetos", folders: e.pastas.map((p) => {
      const pasta = semRepetir(nomesPastas, p.nome);
      pastas.set(nome + SEP + pasta, { id: p.id ?? undefined, cor: p.cor, icone: p.icone });
      return { name: pasta, lists: p.listas.map((l) => {
        const n = semRepetir(nomesListas, l.nome), t = traduzirStatus(c.status[l.id] ?? []), ref: RefLista = { id: l.id, nome: n, espaco, paraBanco: t.paraBanco, cor: l.cor, icone: l.icone };
        listas.set(n, ref); listaPorId.set(l.id, ref); tradutor.set(l.id, t);
        return n;
      }) };
    }) };
  }));

  // O conjunto de status mais comum vira o padrão; as outras listas ficam com os delas.
  const contagem = new Map<string, { n: number; defs: StatusDef[] }>();
  for (const { defs } of tradutor.values()) if (defs.length) { const k = JSON.stringify(defs), x = contagem.get(k) ?? { n: 0, defs }; x.n++; contagem.set(k, x); }
  const padrao = [...contagem.values()].sort((a, b) => b.n - a.n)[0]?.defs;
  if (padrao) preencher(DEFAULT_STATUSES, padrao);
  const chavePadrao = JSON.stringify(DEFAULT_STATUSES);

  preencher(EXAMPLE_FIELDS, c.campos.map((f): CustomField => ({ id: f.id, name: f.nome, kind: TIPO[f.tipo] ?? (f.tipo as FieldKind), options: f.opcoes, formula: f.formula, formato: f.formato, decimals: f.decimals, cor: f.cor, icone: f.icone, coresDasOpcoes: f.coresDasOpcoes, efeitosDasOpcoes: f.efeitosDasOpcoes })));
  c.campos.forEach((f) => campos.set(f.id, { id: f.id, ligado: true }));
  setups = {};
  const existe = new Set(c.campos.map((f) => f.id));
  for (const [id, ref] of listaPorId) {
    const defs = tradutor.get(id)!.defs, minhas = c.visoes.filter((v) => v.listaId === id), s = newSetup();
    const extraDe = (escopo: string, chave: string) => c.extras?.linhas.find((l) => l.escopo === escopo && l.chave === chave && (escopo === "pessoa" || l.alvo === id))?.valor as { views?: string[]; pinned?: string[] } | undefined;
    const daEquipe = extraDe("lista", "visoes"), sóMinhas = extraDe("pessoa", `visoes:${id}`);
    const doBanco = minhas.map((v) => VISAO[v.tipo] ?? v.tipo);
    const tipos = [...new Set([...(doBanco.length ? doBanco : ["lista"]), ...(daEquipe?.views ?? []), ...(sóMinhas?.views ?? [])])];
    minhas.forEach((v) => { const k = ref.nome + SEP + (VISAO[v.tipo] ?? v.tipo); visoes.set(k, [...(visoes.get(k) ?? []), { id: v.id }]); });
    // A ordem das abas e das fixadas, como a equipe arrumou.
    const abas = c.extras?.linhas.find((l) => l.escopo === "lista" && l.chave === "abas" && l.alvo === id)?.valor as { ordem?: string[]; fixadas?: string[] } | undefined;
    const naOrdem = (itens: string[], ordem: string[] = []) => { const lugar = (v: string) => { const i = ordem.indexOf(v); return i < 0 ? ordem.length : i; }; return [...itens].sort((a, b) => lugar(a) - lugar(b)); };
    // A aba Lista não é removível: continua mesmo quando só as outras têm linha no banco.
    s.views = naOrdem(tipos.includes("lista") ? tipos : ["lista", ...tipos], abas?.ordem);
    s.pinned = naOrdem([...new Set([...minhas.filter((v) => v.fixada).map((v) => VISAO[v.tipo] ?? v.tipo), ...(daEquipe?.pinned ?? []), ...(sóMinhas?.pinned ?? [])])], abas?.fixadas);
    s.privateViews = [...tipos.filter((k) => { const g = minhas.filter((v) => (VISAO[v.tipo] ?? v.tipo) === k); return g.length > 0 && g.every((v) => v.privada); }), ...(sóMinhas?.views ?? [])];
    s.favorite = c.favoritas.includes(id);
    s.fields = c.camposDasListas.filter((x) => x.listaId === id && existe.has(x.campoId)).map((x) => x.campoId);
    if (defs.length && JSON.stringify(defs) !== chavePadrao) s.statuses = defs;
    setups[ref.nome] = s;
  }

  const ids = idsDasTarefas(c.tarefas);
  esquecerPosts();
  const postDe = new Map(c.posts.map((p) => [p.tarefaId, p]));
  const falas = new Map<string, Entry[]>();
  for (const x of c.comentarios) falas.set(x.tarefaId, [...(falas.get(x.tarefaId) ?? []), { who: x.autor, text: mencoesParaEdicao(x.texto) || "Arquivo anexado", when: quando(x.em), cid: x.id, mine: x.autorId === c.eu.id }]);
  const repeticoes = new Map(c.recorrencias.map((r) => [r.tarefaId, r]));
  const todas = c.tarefas.map((t): Task => {
    const id = ids.get(t.id)!, texto = descricaoParaTexto(t.descricao), comments = falas.get(t.id) ?? [], lista = listaPorId.get(t.listaId), pai = t.paiId ? ids.get(t.paiId) : undefined;
    const post = postDe.get(t.id);
    criadas.set(id, t.criadaEm ? new Date(t.criadaEm).toLocaleDateString("en-CA", { timeZone: "America/Belem" }) : "");
    const regra = repeticoes.get(t.id);
    const recurrence = regra ? (regra.frequencia === "monthly" && regra.cada % 12 === 0 ? "Anual" : { daily: "Diária", weekly: "Semanal", monthly: "Mensal" }[regra.frequencia]) : "Não repete";
    const repeat: Task["repeat"] = regra ? { every: recurrence === "Anual" ? regra.cada / 12 : regra.cada, days: [], monthDay: Number((t.prazo ?? c.hoje).slice(8)), end: "nunca", until: "", times: 4, lead: regra.antecedencia, paused: !regra.ativa } : undefined;
    tarefas.set(id, { id: t.id, lista, pai, segundos: t.tempoSeg, comentarios: comments.length, doc: t.descricao, texto, repeticao: { nome: recurrence, detalhe: repeat, prazo: t.prazo ?? "" } });
    return {
      id, title: t.titulo, client: clientes.has(t.clienteId) ? t.clienteId : "", status: tradutor.get(t.listaId)?.daInterface.get(t.statusId) ?? "pendente", priority: t.prioridade,
      created: t.criadaEm ? dataDeHoje(new Date(t.criadaEm)) : undefined, start: t.inicio ?? "", due: t.prazo ?? "", owners: t.responsaveis.map((r) => nomeDe.get(r.id) ?? r.nome), list: lista?.nome ?? "", department: "", tags: t.etiquetas,
      description: texto, recurrence, repeat, seconds: t.tempoSeg, format: "", channel: "", parent: pai, estimate: t.estimativaMin ? t.estimativaMin / 60 : undefined,
      comments, history: [{ who: t.criadoPor || "Sistema", text: t.paiId ? "criou a subtarefa" : "criou a tarefa", when: quando(t.criadaEm) }], attachments: [],
      post: post ? postDoBanco(id, post, t.prazo ?? "") : undefined,
    };
  });
  comExtras = !!c.extras?.disponivel;
  seguidas.clear();
  const porTarefa = new Map(todas.map((t) => [tarefas.get(t.id)!.id!, t]));
  const responsavel = new Map((c.extras?.atribuidos ?? []).map((a) => [a.comentarioId, nomeDe.get(a.pessoaId)]));
  for (const t of todas) for (const fala of t.comments) if (fala.cid) fala.assignee = responsavel.get(fala.cid);
  for (const linha of c.extras?.linhas ?? []) {
    const t = linha.escopo === "tarefa" ? porTarefa.get(linha.alvo) : undefined;
    if (!t) continue;
    if (linha.chave === "seguidores" && Array.isArray(linha.valor) && linha.valor.includes(c.extras!.eu)) seguidas.add(t.id);
    if (linha.chave !== "extras") continue;
    const v = (linha.valor ?? {}) as Partial<Adicionais>;
    const adicionais = Object.fromEntries(ADICIONAIS.filter((k) => v[k] != null).map((k) => [k, v[k]])) as Partial<Adicionais>;
    if (adicionais.links) adicionais.links = adicionais.links.map((l) => ({ ...l, id: ids.get(l.id) ?? l.id }));
    Object.assign(t, adicionais);
    tarefas.get(t.id)!.extras = adicionais as Adicionais;
  }
  preencher(TASKS, todas.filter((t) => !t.parent));
  preencher(SUBTASKS, todas.filter((t) => t.parent));

  valores = {};
  const kindDe = new Map(EXAMPLE_FIELDS.map((f) => [f.id, f.kind]));
  for (const v of c.valores) {
    const id = ids.get(v.tarefaId), kind = kindDe.get(v.campoId);
    if (id && kind) (valores[id] ??= {})[v.campoId] = valorParaTela(kind, v.valor, nomeDe);
  }
  for (const linha of c.extras?.linhas ?? []) {
    const t = linha.escopo === "tarefa" && linha.chave === "valores" ? porTarefa.get(linha.alvo) : undefined;
    if (!t) continue;
    const locais = (linha.valor ?? {}) as Record<string, string>;
    tarefas.get(t.id)!.locais = { ...locais };
    Object.assign((valores[t.id] ??= {}), locais);
  }

  marcas = new Map();
  c.marcas.forEach((m) => { const s = marcas.get(m.clienteId) ?? new Set<string>(); s.add(m.dia); marcas.set(m.clienteId, s); });
  if (!ligado) { window.addEventListener("beforeunload", aoSair); document.addEventListener("visibilitychange", aoEsconder); }
  ligado = true;
}

/** Histórico e arquivos chegam quando a tarefa é aberta. */
const detalhadas = new Set<string>();
export function detalhar(id: string, contar: () => number, juntar: (d: { historico: Entry[]; anexos: Task["attachments"] }, jaVistos: number) => void): void {
  const ref = tarefas.get(id);
  if (!ligado || !ref?.id || detalhadas.has(id)) return;
  detalhadas.add(id);
  soltar(`tarefa:${id}`);
  let jaVistos = 1;
  void fila.then(() => { jaVistos = contar(); return detalhesTarefa(ref.id!); }).then((d) => {
    if (!d) { detalhadas.delete(id); return; }
    ref.anexos = new Map(d.anexos.map((a) => [a.url, a.id]));
    juntar({ historico: d.historico.map((h) => ({ who: h.quem, text: h.texto, when: quando(h.em) })), anexos: d.anexos.map((a) => ({ name: a.nome, size: tamanho(a.tamanho), url: a.url, type: a.tipo })) }, jaVistos);
  }).catch((e) => { detalhadas.delete(id); console.error(e); });
}

/* ---------- Tarefas ---------- */
const dataValida = (d: string) => !d || Number(d.slice(0, 4)) >= 2000;
const idsPessoas = (nomes: string[]) => nomes.map((n) => pessoas.get(n)).filter((x): x is string => !!x);

/** Texto → documento, aproveitando as linhas que não mudaram para não perder links e negritos. */
function documento(texto: string, ref: RefTarefa): Json | null {
  if (!texto.trim()) return null;
  const antigos = ((ref.doc as { content?: Json[] } | null)?.content ?? []).map((no) => ({ no, texto: descricaoParaTexto(no) }));
  const content = texto.replace(/\r\n/g, "\n").replace(/\s+$/, "").split("\n").flatMap((linha): Json[] => {
    const i = antigos.findIndex((a) => a.texto === linha);
    if (i >= 0) return [antigos.splice(i, 1)[0].no];
    return [linha.trim() ? { type: "paragraph", content: [{ type: "text", text: linha }] } : { type: "paragraph" }];
  });
  return { type: "doc", content };
}

const edicoes = new Map<string, Partial<Task>>();
const LIGADOS = ["title", "status", "priority", "start", "due", "description", "estimate", "owners", "client", "tags"] as const;
const NOMES_SEM_LIGACAO: Partial<Record<keyof Task, string>> = {
  checklist: "Checklist", links: "Ligação entre tarefas", kind: "Tipo da tarefa", format: "Formato", channel: "Canal", department: "Departamento",
};

/* ---------- Arquivos da tarefa ---------- */
const enviados = new Set<string>();
/** No banco, o arquivo de uma tarefa mora num comentário só da equipe. Só sobem os escolhidos agora (endereço "blob:"). */
function enviarArquivos(ref: RefTarefa, arquivos: Task["attachments"]): number {
  const novos = arquivos.filter((a) => a.url?.startsWith("blob:") && !enviados.has(a.url));
  novos.forEach((a) => enviados.add(a.url!));
  for (let i = 0; i < novos.length; i += MAX_ANEXOS) {
    const lote = novos.slice(i, i + MAX_ANEXOS);
    void gravar(lote.length > 1 ? "Arquivos da tarefa" : `Arquivo “${lote[0].name}”`, async () => {
      if (!ref.id) return { erro: "a tarefa não está gravada." };
      avisar(lote.length > 1 ? `Enviando ${lote.length} arquivos.` : `Enviando “${lote[0].name}”.`);
      try {
        const anexos = [];
        for (const a of lote) anexos.push(await enviarAnexo((d) => prepararEnvioAnexoAcao(ref.id!, d), await (await fetch(a.url!)).blob(), a.name, () => {}));
        const r = await comentarAcao(ref.id, "", true, [], anexos);
        if (!r?.erro) avisar(lote.length > 1 ? "Arquivos enviados." : `“${lote[0].name}” enviado.`);
        return r;
      } catch (e) { return { erro: (e as Error).message }; }
    });
  }
  return novos.length;
}

export function gravarTarefa(id: string, patch: Partial<Task>, titulo: string): void {
  const ref = tarefas.get(id);
  if (!ligado || !ref) return;
  const adicionais = ADICIONAIS.filter((k) => k in patch);
  if (adicionais.length && comExtras) {
    ref.extras = { ...ref.extras, ...Object.fromEntries(adicionais.map((k) => [k, patch[k]])) } as Adicionais;
    gravarAdicionais(id, titulo, ref);
  } else for (const k of adicionais) semLigacao(NOMES_SEM_LIGACAO[k]!);
  const meus = Object.fromEntries(LIGADOS.filter((k) => k in patch).map((k) => [k, patch[k]])) as Partial<Task>;
  if (meus.status && ref.lista && !ref.lista.paraBanco.has(meus.status)) { semLigacao(`Status que não existe na lista ${ref.lista.nome}`); delete meus.status; }
  if (meus.due !== undefined && ref.repeticao) ref.repeticao.prazo = meus.due;
  if (patch.recurrence !== undefined || patch.repeat !== undefined) gravarRepeticao(id, ref, patch);
  if (Object.keys(meus).length) {
    edicoes.set(id, { ...edicoes.get(id), ...meus });
    adiar(`tarefa:${id}`, 700, () => { const e = edicoes.get(id)!; edicoes.delete(id); void gravar(`“${titulo || "Tarefa"}”`, () => enviarEdicao(ref, e)); });
  }
  // Sem arquivo novo na lista, a mudança foi uma exclusão, que ainda não vai para o banco.
  if (patch.attachments) {
    const ficam = new Set(patch.attachments.map((a) => a.url));
    const saem = [...(ref.anexos ?? [])].filter(([url]) => !ficam.has(url));
    for (const [url, anexoId] of saem) { ref.anexos!.delete(url); void gravar("Excluir arquivo", async () => removerAnexoAcao(anexoId)); }
    if (!enviarArquivos(ref, patch.attachments) && !saem.length) avisar("Este arquivo acabou de ser enviado. Recarregue a página para excluí-lo.");
  }
  if ("post" in patch) mudarPost(id, ref, patch.post);
  if (patch.comments && patch.comments.length > ref.comentarios) {
    const novos = patch.comments.slice(ref.comentarios);
    ref.comentarios = patch.comments.length;
    soltar(`tarefa:${id}`);
    for (const c of novos) {
      if (c.kind === "email") { semLigacao("E-mail pela tarefa"); continue; }
      const texto = mencoesDaEdicao(c.text, [...pessoas].map(([nome, pid]) => ({ nome, id: pid })));
      const pessoa = c.assignee ? pessoas.get(c.assignee) : undefined;
      if (pessoa && comExtras) { void gravar("Comentário", async () => (ref.id ? comentarAtribuindoAcao(ref.id, texto, extrairMencoes(texto), pessoa) : undefined)); continue; }
      if (c.assignee) semLigacao("Responsável do comentário");
      void gravar("Comentário", async () => (ref.id ? comentarAcao(ref.id, texto, true, extrairMencoes(texto), []) : undefined));
    }
  }
  if (patch.seconds !== undefined && patch.seconds > ref.segundos) {
    const minutos = Math.round((patch.seconds - ref.segundos) / 60);
    if (minutos < 1) avisar("Menos de 30 segundos não entram no tempo gravado. Eles somam no próximo registro.", "tempo", 20_000);
    else { ref.segundos = patch.seconds; const dia = TODAY; void gravar("Tempo da tarefa", async () => (ref.id ? lancarTempoAcao(ref.id, dia, Math.min(minutos, 1440), "") : undefined)); }
  }
}

async function enviarEdicao(ref: RefTarefa, e: Partial<Task>): Promise<Resposta> {
  if (!ref.id) return;
  const c: Parameters<typeof atualizarTarefaAcao>[1] = {};
  if (e.title?.trim()) c.titulo = e.title.trim();
  if (e.status) c.statusId = ref.lista?.paraBanco.get(e.status);
  if (e.priority) c.prioridade = e.priority;
  if (e.start !== undefined && dataValida(e.start)) c.inicio = e.start || null;
  if (e.due !== undefined && dataValida(e.due)) c.prazo = e.due || null;
  if ("estimate" in e) c.estimativaMin = e.estimate ? Math.round(e.estimate * 60) : null;
  if (e.description !== undefined && e.description !== ref.texto) { const doc = documento(e.description, ref); c.descricao = doc; ref.doc = doc; ref.texto = e.description; }
  if (Object.keys(c).length) { const r = await atualizarTarefaAcao(ref.id, c); if (r?.erro) return r; }
  if (e.owners) { const r = await definirResponsaveisAcao(ref.id, idsPessoas(e.owners)); if (r?.erro) return r; }
  if (e.tags) { const r = await definirEtiquetasPorNomeAcao(ref.id, e.tags); if (r?.erro) return r; }
  if (e.client !== undefined) {
    // O cliente vale para a tarefa principal e todas as subtarefas.
    const raiz = ref.pai ? tarefas.get(ref.pai)?.id : ref.id, cliente = e.client ? clientes.get(e.client)?.id : null;
    if (!raiz || cliente === undefined) return { erro: "o cliente ainda não foi gravado." };
    return definirTagClienteDaTarefa(raiz, cliente);
  }
}

/** A repetição do banco: a cada quantos dias, semanas ou meses, e com quantos dias de antecedência. */
function gravarRepeticao(id: string, ref: RefTarefa, patch: Partial<Task>): void {
  const antes = ref.repeticao ?? { nome: "Não repete", prazo: "" };
  const agora: Repeticao = (ref.repeticao = { nome: patch.recurrence ?? antes.nome, detalhe: patch.repeat ?? antes.detalhe, prazo: antes.prazo });
  adiar(`repeticao:${id}`, 900, () => void gravar("Repetição", async () => {
    if (!ref.id) return { erro: "a tarefa não está gravada." };
    if (agora.nome === "Não repete") return antes.nome === "Não repete" ? undefined : definirRecorrenciaAcao(ref.id, null);
    const cada = Math.max(1, Math.round(agora.detalhe?.every ?? 1));
    return definirRecorrenciaAcao(ref.id, {
      frequencia: agora.nome === "Diária" ? "daily" : agora.nome === "Semanal" ? "weekly" : "monthly",
      cada: agora.nome === "Anual" ? cada * 12 : cada, antecedencia: Math.max(0, Math.round(agora.detalhe?.lead ?? 0)), ativa: !agora.detalhe?.paused, primeiroPrazo: agora.prazo || TODAY,
    });
  }));
}

/** Identificadores do banco para as ações que a tela chama direto. */
export const refDaTarefa = (id: string): { id?: string } | undefined => tarefas.get(id);
/** Termina de gravar o que está na fila antes de uma ação que depende disso. */
export const aposGravar = (): Promise<void> => { gravarPendentes(); return fila; };
export const pessoasParaMencao = () => [...pessoas].map(([nome, id]) => ({ nome, id }));
export const comentarioApagado = (id: string): void => { const r = tarefas.get(id); if (r) r.comentarios = Math.max(0, r.comentarios - 1); };
/** O tempo veio do banco: acertar antes de mudar a tela, para não lançar de novo. */
export const acertarTempo = (id: string, segundos: number): void => { const r = tarefas.get(id); if (r) r.segundos = segundos; };

/** Na tela também: mudar o cliente de uma muda o da família toda. */
export function espalharCliente(lista: Task[], id: string, client: string): Task[] {
  const raiz = lista.find((t) => t.id === id)?.parent ?? id;
  return lista.map((t) => (t.id === raiz || t.parent === raiz ? { ...t, client } : t));
}

export function gravarTarefaNova(t: Task): void {
  if (!ligado) return;
  const lista = listas.get(t.list), pai = t.parent ? tarefas.get(t.parent) : undefined;
  const ref: RefTarefa = { lista, pai: t.parent, segundos: 0, comentarios: t.comments.length, doc: null, texto: "" };
  tarefas.set(t.id, ref);
  if (t.parent) soltar(`tarefa:${t.parent}`);
  if (!comExtras && t.checklist?.length) semLigacao("Checklist");
  criadas.set(t.id, TODAY);
  void gravar(`“${t.title}”`, async () => {
    if (!lista?.id) return { erro: "a lista desta tarefa não está gravada." };
    if (t.parent && !pai?.id) return { erro: "a tarefa principal não está gravada." };
    const descricao = documento(t.description, ref);
    const r = await criarTarefaInterface({
      listaId: lista.id, titulo: t.title, responsaveis: idsPessoas(t.owners), paiId: pai?.id ?? null, statusId: lista.paraBanco.get(t.status) ?? null, clienteId: clientes.get(t.client)?.id ?? null,
      prioridade: t.priority, inicio: dataValida(t.start) ? t.start || null : null, prazo: dataValida(t.due) ? t.due || null : null, estimativaMin: t.estimate ? Math.round(t.estimate * 60) : null, descricao,
    });
    if (r.id) { ref.id = r.id; ref.doc = descricao; ref.texto = t.description; }
    if (r.id && t.tags.length) return definirEtiquetasPorNomeAcao(r.id, t.tags);
    return r;
  });
  if (comExtras && ADICIONAIS.some((k) => t[k]?.length)) {
    ref.extras = Object.fromEntries(ADICIONAIS.filter((k) => t[k]?.length).map((k) => [k, t[k]])) as Adicionais;
    gravarAdicionais(t.id, t.title, ref);
  }
  enviarArquivos(ref, t.attachments);
  if (t.post) mudarPost(t.id, ref, t.post);
}

export function arquivarTarefas(ids: string[]): void {
  if (!ligado || !ids.length) return;
  ids.forEach((id) => soltar(`tarefa:${id}`));
  void gravar("Exclusão de tarefa", async () => {
    // A principal leva as subtarefas junto no banco.
    const alvo = ids.filter((id) => !ids.includes(tarefas.get(id)?.pai ?? "")).map((id) => tarefas.get(id)?.id).filter((x): x is string => !!x);
    for (let i = 0; i < alvo.length; i += 200) { const r = await arquivarTarefasAcao(alvo.slice(i, i + 200)); if (r?.erro) return r; }
  });
}

/* ---------- Etiquetas e cliente ---------- */
const mesmo = (a: string, b: string) => a.toLocaleLowerCase("pt-BR") === b.toLocaleLowerCase("pt-BR");
/** A lista aceita etiquetas do espaço dela e do espaço de cima. Na demonstração, as que forem criadas. */
function daLista(lista: string) {
  if (!ligado) return etiquetas;
  const espaco = listas.get(lista)?.espaco?.id;
  return espaco ? etiquetas.filter((e) => e.espacoId === espaco || e.espacoId === paiDoEspaco.get(espaco)) : [];
}
/** Há onde guardar etiqueta nesta lista? Lista fora de um espaço não aceita. */
export const aceitaEtiqueta = (lista: string) => !ligado || !!listas.get(lista)?.espaco?.id;
export const etiquetasDaLista = (lista: string) => daLista(lista).map((e) => e.nome);
export const corDaEtiqueta = (lista: string, nome: string) => daLista(lista).find((e) => mesmo(e.nome, nome))?.cor ?? corDaEtiquetaNova(nome);
/** Onde o efeito desta etiqueta está guardado. */
export const chaveDaEtiqueta = (lista: string, nome: string) => chaveEtiqueta(daLista(lista).find((e) => mesmo(e.nome, nome))?.espacoId || listas.get(lista)?.espaco?.id || "", nome);
/** Deixa a etiqueta nova visível na tela enquanto a gravação da tarefa a cria no banco. */
export function registrarEtiqueta(lista: string, nome: string): void {
  if (daLista(lista).some((e) => mesmo(e.nome, nome))) return;
  etiquetas.push({ espacoId: listas.get(lista)?.espaco?.id ?? "", nome, cor: corDaEtiquetaNova(nome) });
  touch();
}
/** Muda o nome e a cor na tela e devolve o que falta gravar. O efeito acompanha o nome novo. */
function trocarEtiqueta(espaco: string, achada: { nome: string; cor: string } | undefined, atual: string, nome: string, cor: string, efeito?: Aparencia | null): void {
  if (achada) Object.assign(achada, { nome, cor }); else etiquetas.push({ espacoId: espaco, nome, cor });
  const antes = chaveEtiqueta(espaco, atual), depois = chaveEtiqueta(espaco, nome);
  const novo = efeito === undefined ? aparenciaDe(antes) ?? null : efeito;
  if (antes !== depois) salvarAparencia(antes, null);
  salvarAparencia(depois, novo);
  touch();
}
export function mudarEtiqueta(lista: string, atual: string, nome: string, cor: string, efeito?: Aparencia | null): void {
  const achada = daLista(lista).find((e) => mesmo(e.nome, atual));
  const espaco = achada?.espacoId || listas.get(lista)?.espaco?.id || "";
  const mudouNaTabela = !achada || achada.nome !== nome || achada.cor !== cor;
  trocarEtiqueta(espaco, achada, atual, nome, cor, efeito);
  if (ligado && mudouNaTabela) void gravar(`Etiqueta “${nome}”`, async () => (espaco ? mudarEtiquetaAcao(espaco, atual, nome, cor) : { erro: "a lista não pertence a um espaço." }));
}

const espacoDaEtiqueta = (lista: string, nome: string) => daLista(lista).find((e) => mesmo(e.nome, nome))?.espacoId || listas.get(lista)?.espaco?.id || "";
/** Só com o banco: em quantas tarefas a etiqueta está (inclusive as que a tela não mostra). */
export async function usoDaEtiqueta(lista: string, nome: string): Promise<{ tarefas?: number; erro?: string }> {
  // Antes, termina de gravar o que acabou de ser marcado.
  await aposGravar();
  return usoDaEtiquetaAcao(espacoDaEtiqueta(lista, nome), nome).catch(() => ({ erro: "Não foi possível contar as tarefas. Confira a internet." }));
}
/**
 * Exclui a etiqueta de vez: grava primeiro e só então tira da tela.
 * `afetada` diz de quais listas as tarefas perdem a etiqueta.
 */
export async function excluirEtiqueta(lista: string, nome: string): Promise<{ erro: string } | { afetada: (lista: string) => boolean }> {
  if (!ligado) {
    etiquetas = etiquetas.filter((e) => !mesmo(e.nome, nome));
    touch();
    return { afetada: () => true };
  }
  const espaco = espacoDaEtiqueta(lista, nome);
  let erro = "Não foi possível excluir. Confira a internet.";
  // Na fila, depois do que ainda espera: senão uma gravação atrasada criaria a etiqueta de novo.
  gravarPendentes();
  await gravar(`Etiqueta “${nome}”`, async () => { erro = (await excluirEtiquetaDoEspacoAcao(espaco, nome))?.erro ?? ""; });
  if (erro) return { erro };
  // Um sub-espaço pode ter outra etiqueta com o mesmo nome: as tarefas dele continuam com ela.
  const comOutra = new Set(etiquetas.filter((e) => e.espacoId !== espaco && mesmo(e.nome, nome)).map((e) => e.espacoId));
  const afetadas = new Set([...listas].filter(([, l]) => {
    const id = l.espaco?.id;
    return !!id && (id === espaco || (paiDoEspaco.get(id) === espaco && !comOutra.has(id)));
  }).map(([n]) => n));
  etiquetas = etiquetas.filter((e) => !(e.espacoId === espaco && mesmo(e.nome, nome)));
  salvarAparencia(chaveEtiqueta(espaco, nome), null);
  touch();
  return { afetada: (l) => afetadas.has(l) };
}

/** As etiquetas de um espaço (e do espaço de cima), para a janela "Etiquetas" da barra lateral. */
export function etiquetasDoEspaco(espacoId: string): { espacoId: string; nome: string; cor: string; chave: string }[] {
  return etiquetas.filter((e) => e.espacoId === espacoId || e.espacoId === paiDoEspaco.get(espacoId)).map((e) => ({ ...e, chave: chaveEtiqueta(e.espacoId, e.nome) }));
}
export function mudarEtiquetaDoEspaco(espacoId: string, atual: string, nome: string, cor: string, efeito: Aparencia | null): void {
  const achada = etiquetas.find((e) => e.espacoId === espacoId && mesmo(e.nome, atual));
  const mudouNaTabela = !achada || achada.nome !== nome || achada.cor !== cor;
  trocarEtiqueta(espacoId, achada, atual, nome, cor, efeito);
  if (ligado && mudouNaTabela) void gravar(`Etiqueta “${nome}”`, async () => mudarEtiquetaAcao(espacoId, atual, nome, cor));
}
/** Só a tela: quem cria no banco é a ação chamada pela janela. */
export function etiquetaCriada(espacoId: string, nome: string, cor: string, efeito: Aparencia | null): void {
  etiquetas.push({ espacoId, nome, cor });
  salvarAparencia(chaveEtiqueta(espacoId, nome), efeito);
  touch();
}

/** O nome e a cor da etiqueta de cliente valem para a plataforma inteira. */
export function mudarCliente(id: string, nome: string, cor: string, efeito?: Aparencia | null): void {
  const c = CLIENTS.find((x) => x.id === id);
  if (!c) return;
  const mudouNaTabela = c.name !== nome || c.color !== cor;
  Object.assign(c, { name: nome, color: cor });
  if (efeito !== undefined) salvarAparencia(`cliente:${id}`, efeito);
  touch();
  if (ligado && mudouNaTabela) void gravar(`Cliente “${nome}”`, async () => (clientes.get(id)?.id ? atualizarTagCliente(clientes.get(id)!.id!, nome, cor) : { erro: "o cliente não está gravado." }));
}

/* ---------- Efeito das cores ---------- */
export function salvarAparencia(chave: string, a: Aparencia | null): void {
  const novo = lerAparencia(a);
  if (JSON.stringify(aparenciaDe(chave) ?? null) === JSON.stringify(novo)) return;
  guardarAparencia(chave, novo);
  touch();
  if (!ligado) return;
  if (!comExtras) return semLigacao("Efeito da cor");
  void gravar("Efeito da cor", () => definirAparenciaAcao(chave, novo));
}

/* ---------- Itens da barra lateral ---------- */
export type Alvo = { tipo: "espaco" | "pasta" | "lista"; espaco: string; pasta?: string; lista?: string };
/** Identificador no banco, cor e ícone de um espaço, pasta ou lista (o mesmo objeto: mudar aqui vale na tela). */
export function refDoAlvo(a: Alvo): { id?: string; cor?: string; icone?: string } | undefined {
  return (a.tipo === "espaco" ? espacos.get(a.espaco) : a.tipo === "pasta" ? pastas.get(a.espaco + SEP + a.pasta) : listas.get(a.lista!)) ?? visuaisDeExemplo.get(chaveDeExemplo(a));
}
/** Só na demonstração, sem banco: guarda a cor e o ícone escolhidos para aparecerem na tela. */
const visuaisDeExemplo = new Map<string, { id?: string; cor?: string; icone?: string }>();
const chaveDeExemplo = (a: Alvo) => [a.tipo, a.espaco, a.pasta ?? "", a.lista ?? ""].join(SEP);
export function refDeExemplo(a: Alvo): { id?: string; cor?: string; icone?: string } {
  const ref = visuaisDeExemplo.get(chaveDeExemplo(a)) ?? {};
  visuaisDeExemplo.set(chaveDeExemplo(a), ref);
  return ref;
}
/** Deixa o espaço pronto para receber lista solta (sem criar uma pasta no banco). */
export function prepararSemPasta(espaco: string): void {
  if (!pastas.has(espaco + SEP + "Sem pasta")) pastas.set(espaco + SEP + "Sem pasta", {});
}
/** Sub-espaços (pelo nome que a tela usa): arquivar o espaço leva junto. */
export function subEspacos(nome: string): string[] {
  const id = espacos.get(nome)?.id;
  return id ? [...espacos].filter(([, r]) => r.id && paiDoEspaco.get(r.id) === id).map(([n]) => n) : [];
}

/* ---------- Campos personalizados ---------- */
export function gravarValor(tarefaId: string, campo: CustomField | undefined, valor: string): void {
  if (!ligado || !campo) return;
  if (VALOR_NOS_EXTRAS.includes(campo.kind) && comExtras) {
    const t = tarefas.get(tarefaId), f = campos.get(campo.id);
    if (!t || !f) return;
    (t.locais ??= {})[campo.id] = valor;
    return adiar(`locais:${tarefaId}`, 600, () => void gravar(`Campo “${campo.name}”`, async () => (t.id
      ? gravarExtraAcao("tarefa", t.id, "valores", Object.fromEntries(Object.entries(t.locais ?? {}).map(([k, v]) => [campos.get(k)?.id ?? k, v])))
      : undefined)));
  }
  if (VALOR_LOCAL.includes(campo.kind)) return semLigacao(`Campo “${campo.name}”`);
  const t = tarefas.get(tarefaId), f = campos.get(campo.id), v = valorParaBanco(campo.kind, valor);
  if (!t || !f || v === undefined) return;
  const digita = ["text", "textarea", "number", "money", "email", "site", "phone", "location", "progress"].includes(campo.kind);
  adiar(`valor:${tarefaId}:${campo.id}`, digita ? 1200 : 300, () => void gravar(`Campo “${campo.name}”`, async () => (t.id && f.id ? salvarValorCampo(t.id, f.id, v) : undefined)));
}

/** Onde o efeito deste campo está guardado (campo recém-criado ainda tem um número só da tela). */
export const chaveDoCampo = (id: string) => `campo:${campos.get(id)?.id ?? id}`;

export function campoNovo(f: CustomField): void {
  if (!ligado) return;
  const ref: Ref & { novo?: CustomField; ligado?: boolean } = { novo: f };
  campos.set(f.id, ref);
  // O banco só guarda campo que está em alguma lista: a tela liga o campo à lista logo em seguida.
  window.setTimeout(() => { if (!ref.ligado) avisar(`O campo “${f.name}” não está em nenhuma lista e não fica gravado. Escolha uma lista para ele.`); }, 0);
}

function ligarCampo(lista: RefLista, id: string): void {
  const ref = campos.get(id);
  if (!ref) return;
  if (ref.novo && SEM_TIPO.includes(ref.novo.kind)) { ref.ligado = true; return semLigacao(`Campo “${ref.novo.name}”`); }
  ref.ligado = true;
  void gravar(`Campo${ref.novo ? ` “${ref.novo.name}”` : ""}`, async () => {
    if (!lista.id) return { erro: "a lista não está gravada." };
    if (ref.id) return adicionarCampoExistente(lista.id, ref.id);
    const f = ref.novo!;
    const r = await criarCampoPersonalizado({ espacoId: lista.espaco?.id ?? null, listaId: lista.id, nome: f.name, tipo: (TIPO_BANCO[f.kind] ?? f.kind) as Parameters<typeof criarCampoPersonalizado>[0]["tipo"], configuracao: { ...(f.options.length ? { options: f.options } : {}), ...(f.kind === "formula" ? { formula: f.formula, formato: f.formato, decimals: f.decimals } : {}) }, cor: f.cor ?? "#70262d", icone: f.icone ?? "layers-3" });
    if (r?.id) { ref.id = r.id; if (f.aparencia && comExtras) return definirAparenciaAcao(`campo:${r.id}`, f.aparencia); }
    return r;
  });
}

export function gravarCampo(antes: CustomField | undefined, patch: Partial<CustomField>): void {
  if (!ligado || !antes) return;
  const ref = campos.get(antes.id);
  if (patch.kind && patch.kind !== antes.kind) semLigacao("Trocar o tipo de um campo");
  const nome = patch.name && patch.name !== antes.name ? patch.name : undefined;
  const opcoes = patch.options && patch.options.join("\n") !== antes.options.join("\n") ? patch.options : undefined;
  const mudouFormula = antes.kind === "formula" && (["formula", "formato", "decimals"] as const).some((k) => k in patch && patch[k] !== antes[k]);
  const conta = mudouFormula ? { formula: patch.formula ?? antes.formula ?? "", formato: patch.formato ?? antes.formato ?? "auto", decimals: ("decimals" in patch ? patch.decimals : antes.decimals) ?? null } : undefined;
  const cor = patch.cor && patch.cor !== antes.cor ? patch.cor : undefined;
  const icone = patch.icone && patch.icone !== antes.icone ? patch.icone : undefined;
  // Cores e efeitos vão pelo texto da opção: quando as opções mudam, vão junto para não se perderem.
  const mapa = (m?: Record<string, unknown>) => JSON.stringify(Object.entries(m ?? {}).sort(([a], [b]) => a.localeCompare(b)));
  const cores = patch.coresDasOpcoes && (opcoes || mapa(patch.coresDasOpcoes) !== mapa(antes.coresDasOpcoes)) ? patch.coresDasOpcoes : undefined;
  const efeitos = patch.efeitosDasOpcoes && (opcoes || mapa(patch.efeitosDasOpcoes) !== mapa(antes.efeitosDasOpcoes)) ? patch.efeitosDasOpcoes : undefined;
  if (ref && (nome || opcoes || conta || cor || icone || cores || efeitos)) void gravar(`Campo “${antes.name}”`, async () => (ref.id ? atualizarCampoInterface(ref.id, { nome, opcoes, conta, cor, icone, cores, efeitos }) : undefined));
}
export function arquivarCampo(id: string): void {
  const ref = campos.get(id);
  if (ligado && ref) void gravar("Exclusão do campo", async () => (ref.id ? arquivarCampoInterface(ref.id) : undefined));
}

/** Exclui o campo no banco (os valores vão junto). Devolve false, com aviso, se não deu. */
export async function excluirCampoDeVez(id: string): Promise<boolean> {
  if (!ligado) return true;
  // O que ainda está na fila (inclusive a criação do próprio campo) grava antes.
  await aposGravar();
  const ref = campos.get(id);
  if (ref?.id) {
    try {
      const r = await excluirCampoInterface(ref.id);
      if (r?.erro) { avisar(`Excluir campo: ${r.erro}`); return false; }
    } catch { avisar("Excluir campo: não foi excluído. Confira a internet e recarregue a página."); return false; }
  }
  campos.delete(id);
  preencher(EXAMPLE_FIELDS, EXAMPLE_FIELDS.filter((f) => f.id !== id));
  Object.values(setups).forEach((s) => { s.fields = s.fields.filter((f) => f !== id); });
  return true;
}

/* ---------- Configuração da lista ---------- */
export function gravarSetup(nome: string, antes: ListSetup, patch: Partial<ListSetup>): void {
  const lista = listas.get(nome);
  if (!ligado || !lista) return;
  if (patch.statuses) semLigacao("Mudança nos status da lista");
  if (patch.messages) semLigacao("Mensagem no canal");
  if (patch.favorite !== undefined && patch.favorite !== antes.favorite) void gravar("Favorito", async () => (lista.id ? favoritarListaInterface(lista.id, patch.favorite!) : undefined));
  if (patch.fields) {
    patch.fields.filter((f) => !antes.fields.includes(f)).forEach((f) => ligarCampo(lista, f));
    antes.fields.filter((f) => !patch.fields!.includes(f)).forEach((f) => { const ref = campos.get(f); if (ref) void gravar("Campo da lista", async () => (lista.id && ref.id ? removerCampoDaLista(lista.id, ref.id) : undefined)); });
  }
  const chave = (v: string) => nome + SEP + v;
  const depois = { ...antes, ...patch };
  // Os tipos que a tabela de visualizações não conhece ficam juntos: os da equipe na lista, os privados com a pessoa.
  const fora = (s: ListSetup, privadas: boolean) => {
    const views = s.views.filter((v) => !VISOES_GRAVAVEIS.has(v) && !!s.privateViews?.includes(v) === privadas);
    return { views, pinned: (s.pinned ?? []).filter((v) => views.includes(v)) };
  };
  if (comExtras && (patch.views || patch.pinned || patch.privateViews)) for (const privadas of [false, true]) {
    const agora = fora(depois, privadas);
    if (JSON.stringify(agora) === JSON.stringify(fora(antes, privadas))) continue;
    void gravar("Visualização", async () => (lista.id ? gravarExtraAcao(privadas ? "pessoa" : "lista", lista.id, privadas ? `visoes:${lista.id}` : "visoes", agora) : { erro: "a lista não está gravada." }));
  }
  if (comExtras && (patch.views || patch.pinned)) void gravar("Visualização", async () => (lista.id ? gravarExtraAcao("lista", lista.id, "abas", { ordem: depois.views, fixadas: depois.pinned ?? [] }) : { erro: "a lista não está gravada." }));
  if (patch.views) {
    for (const v of patch.views.filter((x) => !antes.views.includes(x))) {
      if (!VISOES_GRAVAVEIS.has(v)) { if (!comExtras) semLigacao("Este tipo de visualização"); continue; }
      const ref: Ref = {};
      visoes.set(chave(v), [ref]);
      void gravar("Visualização", async () => {
        if (!lista.id) return { erro: "a lista não está gravada." };
        const r = await criarVisaoInterface({ listaId: lista.id, tipo: visaoBanco(v), privada: !!depois.privateViews?.includes(v), fixada: !!depois.pinned?.includes(v) });
        ref.id = r.id;
        return r;
      });
    }
    for (const v of antes.views.filter((x) => !patch.views!.includes(x))) {
      const refs = visoes.get(chave(v)) ?? [];
      if (refs.length > 1) { avisar(`Esta lista tem ${refs.length} visualizações desse tipo gravadas. Nenhuma foi excluída.`); continue; }
      visoes.delete(chave(v));
      if (refs[0]) void gravar("Visualização", async () => (refs[0].id ? excluirVisaoInterface(refs[0].id) : undefined));
    }
  }
  const mudou = (a: string[] | undefined, b: string[] | undefined, v: string) => !!a?.includes(v) !== !!b?.includes(v);
  for (const v of depois.views.filter((x) => antes.views.includes(x) && !(comExtras && !VISOES_GRAVAVEIS.has(x)))) {
    const fixada = patch.pinned && mudou(antes.pinned, patch.pinned, v) ? patch.pinned.includes(v) : undefined;
    const privada = patch.privateViews && mudou(antes.privateViews, patch.privateViews, v) ? patch.privateViews.includes(v) : undefined;
    if (fixada === undefined && privada === undefined) continue;
    let refs = visoes.get(chave(v));
    if (!refs?.length) {
      // A lista padrão ainda não tem linha no banco: cria agora, já com o que foi escolhido.
      const ref: Ref = {};
      visoes.set(chave(v), [ref]);
      void gravar("Visualização", async () => {
        if (!lista.id) return { erro: "a lista não está gravada." };
        const r = await criarVisaoInterface({ listaId: lista.id, tipo: visaoBanco(v), privada: !!depois.privateViews?.includes(v), fixada: !!depois.pinned?.includes(v) });
        ref.id = r.id;
        return r;
      });
      continue;
    }
    void gravar("Visualização", async () => { for (const r of refs) if (r.id) { const x = await mudarVisaoInterface(r.id, { fixada, privada }); if (x?.erro) return x; } });
  }
}

/* ---------- Espaços, pastas e listas ---------- */
function renomear(tipo: "space" | "folder" | "list", ref: Ref | undefined, nome: string): void {
  if (!ref) return;
  void gravar(`“${nome}”`, async () => (ref.id ? renomearItemNavegacao({ tipo, id: ref.id, nome }) : { erro: "este item é só da interface e não pode ser renomeado." }));
}
function excluir(tipo: "space" | "folder" | "list", ref: Ref | undefined, nome: string): void {
  if (!ref) return;
  void gravar(`“${nome}”`, async () => (ref.id ? excluirItemNavegacao({ tipo, id: ref.id }) : { erro: "este item é só da interface e não pode ser excluído." }));
}
const mudarChave = <T,>(m: Map<string, T>, de: string, para: string) => { const v = m.get(de); if (v !== undefined) { m.delete(de); m.set(para, v); } };

function listaNova(nome: string, espaco: Ref, pasta: Ref): void {
  if (listas.has(nome)) return avisar(`Já existe uma lista “${nome}”. A nova não foi gravada: use outro nome.`);
  const ref: RefLista = { nome, espaco, paraBanco: new Map() };
  // Enquanto o banco não responde, vale o conjunto padrão.
  listas.set(nome, ref);
  void gravar(`Lista “${nome}”`, async () => {
    if (!pasta.id && !espaco.id) return { erro: "a pasta não está gravada." };
    const r = await criarListaInterface({ espacoId: espaco.id ?? null, pastaId: pasta.id ?? null, nome });
    if ("id" in r && r.id) { ref.id = r.id; traduzirStatus(r.status).paraBanco.forEach((v, k) => ref.paraBanco.set(k, v)); return; }
    return r as { erro?: string };
  });
}

export function gravarEspacos(antes: Space[], depois: Space[]): void {
  if (!ligado) return;
  const troca = (a: { name: string }[], b: { name: string }[]) => (a.length === b.length ? a.findIndex((x, i) => x.name !== b[i].name) : -1);
  const e = troca(antes, depois);
  if (e >= 0) {
    const [de, para] = [antes[e].name, depois[e].name];
    mudarChave(espacos, de, para);
    [...pastas.keys()].filter((k) => k.startsWith(de + SEP)).forEach((k) => mudarChave(pastas, k, para + k.slice(de.length)));
    return renomear("space", espacos.get(para), para);
  }
  for (const s of antes.filter((x) => !depois.some((y) => y.name === x.name))) { excluir("space", espacos.get(s.name), s.name); espacos.delete(s.name); }
  for (const s of depois) {
    let espaco = espacos.get(s.name);
    if (!espaco) {
      const novo: Ref = (espaco = {});
      espacos.set(s.name, novo);
      void gravar(`Espaço “${s.name}”`, async () => { const r = await criarEspacoNavegacao({ nome: s.name, descricao: "", paiId: null, visual: { cor: "#70262d", icone: "layers-3", emoji: null } }); novo.id = r?.id; return r; });
    }
    const velhas = antes.find((x) => x.name === s.name)?.folders ?? [];
    const p = troca(velhas, s.folders);
    if (p >= 0) { mudarChave(pastas, s.name + SEP + velhas[p].name, s.name + SEP + s.folders[p].name); renomear("folder", pastas.get(s.name + SEP + s.folders[p].name), s.folders[p].name); continue; }
    for (const f of velhas.filter((x) => !s.folders.some((y) => y.name === x.name))) { excluir("folder", pastas.get(s.name + SEP + f.name), f.name); pastas.delete(s.name + SEP + f.name); }
    for (const f of s.folders) {
      const chave = s.name + SEP + f.name;
      let pasta = pastas.get(chave);
      if (!pasta) {
        const nova: Ref = (pasta = {}), dono = espaco;
        pastas.set(chave, nova);
        void gravar(`Pasta “${f.name}”`, async () => { if (!dono.id) return { erro: "o espaço não está gravado." }; const r = await criarPastaInterface(dono.id, f.name); nova.id = r.id; return r; });
      }
      const tinha = velhas.find((x) => x.name === f.name)?.lists ?? [];
      for (const l of tinha.filter((x) => !f.lists.includes(x))) { excluir("list", listas.get(l), l); listas.delete(l); }
      for (const l of f.lists.filter((x) => !tinha.includes(x))) listaNova(l, espaco, pasta);
    }
  }
}

export function gravarNomeLista(de: string, para: string): void {
  const ref = listas.get(de);
  if (!ligado || !ref) return;
  mudarChave(listas, de, para);
  ref.nome = para;
  [...visoes.keys()].filter((k) => k.startsWith(de + SEP)).forEach((k) => mudarChave(visoes, k, para + k.slice(de.length)));
  renomear("list", ref, para);
}

/* ---------- Clientes ---------- */
const gravarSegmento = async (ref: Ref, segmento: string): Promise<Resposta> => {
  if (!campoSegmento) { semLigacao("Segmento"); return undefined; }
  return ref.id ? salvarCamposClienteAcao(ref.id, { [campoSegmento]: segmento }) : undefined;
};

export function gravarClienteNovo(c: Client): void {
  if (!ligado) return;
  const ref: Ref = {};
  clientes.set(c.id, ref);
  void gravar(`Cliente “${c.name}”`, async () => {
    const r = await criarClienteInterface(c.name, c.color);
    ref.id = r.id;
    if (r.erro || !c.segment) return r;
    const s = await gravarSegmento(ref, c.segment);
    return s && s.erro ? { erro: `o cliente foi criado, mas o segmento não entrou: ${s.erro}` } : undefined;
  });
}

/** O cadastro do banco guarda nome, e-mail, situação e nicho. O resto do formulário ainda não tem onde ficar. */
export function gravarCadastro(id: string, d: Record<string, string>, antes: { nome: string; segmento: string; extra: Record<string, string> }): void {
  const ref = clientes.get(id);
  if (!ligado || !ref) return;
  const status = d["Situação"]?.toLowerCase() as keyof typeof SITUACAO | undefined;
  void gravar(`Cadastro de ${d["Nome"] || antes.nome}`, async () => {
    if (!ref.id) return { erro: "o cliente não está gravado." };
    const r = await salvarCadastroInterface(ref.id, {
      nome: d["Nome"]?.trim() && d["Nome"].trim() !== antes.nome ? d["Nome"].trim() : undefined,
      email: "E-mail" in d && d["E-mail"].trim() !== (antes.extra["E-mail"] ?? "") ? d["E-mail"].trim() : undefined,
      status: status && d["Situação"] !== (antes.extra["Situação"] ?? "Ativo") ? status : undefined,
    });
    if (r?.erro) return r;
    if ("Segmento" in d && d["Segmento"] !== antes.segmento) return gravarSegmento(ref, d["Segmento"]);
  });
  const conhecidos = ["Nome", "Situação", "E-mail", "Segmento", "Cliente desde"];
  const fora = Object.keys(d).filter((k) => !conhecidos.includes(k) && d[k].trim() && d[k] !== "0" && d[k] !== antes.extra[k]);
  if (fora.length) semLigacao(fora.join(", "));
}

const diasNoPeriodo = (id: string, de: string) => [...(marcas.get(id) ?? [])].filter((d) => d >= de && d <= TODAY).length;
export function diasReais(id: string, periodo: string): number {
  if (periodo === "mes") return diasNoPeriodo(id, `${TODAY.slice(0, 7)}-01`);
  if (periodo === "ano") return diasNoPeriodo(id, `${TODAY.slice(0, 4)}-01-01`);
  return diasNoPeriodo(id, addDays(TODAY, -((daysBetween("2024-01-01", TODAY) % 7 + 7) % 7)));
}
export const trabalhadoHoje = () => [...marcas].filter(([, d]) => d.has(TODAY)).map(([id]) => id);
export function gravarTrabalhado(id: string, sim: boolean): void {
  if (!ligado) return;
  const s = marcas.get(id) ?? new Set<string>();
  if (sim) s.add(TODAY); else s.delete(TODAY);
  marcas.set(id, s);
  const ref = clientes.get(id);
  void gravar("Dia trabalhado", async () => (ref?.id ? marcarTrabalhadoHojeAcao(ref.id, sim) : undefined));
}
