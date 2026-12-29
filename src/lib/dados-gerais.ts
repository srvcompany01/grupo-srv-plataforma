/**
 * Agenda, avisos, chat, equipe, financeiro e usuários reais. Só roda no navegador (veja dados-reais.ts).
 * As telas guardam estas coleções no store: aqui ele é preenchido e cada mudança feita na tela é gravada.
 */
import { cancelarOcorrenciaAcao, criarEtiquetaAcao, desconectarGoogleAcao, excluirCompromissoAcao, excluirEtiquetaAcao } from "@/acoes/agenda";
import { marcarAvisoLidoAcao, marcarTodosAvisosLidosAcao } from "@/acoes/avisos";
import { arquivarCanalAcao } from "@/acoes/chat";
import { alterarPapel, convidarUsuario, definirAtivo } from "@/acoes/config/usuarios";
import { excluirLancamentoAcao } from "@/acoes/financeiro";
import { modelosAcao } from "@/acoes/tarefa-interface";
import { excluirModeloAcao, salvarModeloAcao } from "@/acoes/tarefas";
import type { ModeloTarefa } from "@/servicos/modelos";
import type { TaskTemplate } from "./templates";
import { carregarInterface, type ComId } from "@/acoes/interface";
import { atualizarCategoriaInterface, conversaComInterface, criarCanalInterface, enviarMensagemInterface, eventosGoogleInterface, salvarEventoInterface, salvarLancamentoInterface, vivoInterface } from "@/acoes/interface-geral";
import { definirStatusAcao } from "@/acoes/time";
import { extrairMencoes, mencoesDaEdicao } from "@/dominio/mencoes";
import type { StatusTime } from "@/dominio/time";
import type { Geral, MudancaEvento, Vivo } from "@/servicos/interface-geral";
import { adiar, aplicar, avisar, clientes, gravar, idDaLista, listas, ociosa, pessoas, quando, semRepetir, soltar, tarefaDoBanco } from "./dados-reais";
import { aplicarBlog } from "./dados-blog";
import { aplicarEstrategia } from "./dados-estrategia";
import { aplicarMarketing } from "./dados-marketing";
import { aplicarCores } from "./cores";
import { aplicarExtras } from "./dados-extras";
import { addDays, NOTICES, TODAY, type EVENTS } from "./example";
import { integrationSeed, type Link } from "./integrations";
import { ME } from "./profile";
import { aoMudar, definir, read, touch } from "./store";

type Ref = { id?: string };
type Evento = (typeof EVENTS)[number];
type Resposta = { erro?: string } | null | undefined | void;

const nomeDe = (id: string) => [...pessoas].find(([, x]) => x === id)?.[0] ?? "";
let proximo = 1;
/** Número da interface para cada linha do banco: o mesmo enquanto a aba estiver aberta. */
const numeros = new Map<string, number>();
const numero = (id: string) => { let n = numeros.get(id); if (!n) numeros.set(id, (n = proximo++)); return n; };
const guardaId = async (ref: Ref, fazer: () => Promise<ComId>): Promise<Resposta> => { const r = await fazer(); if (r.id) ref.id = r.id; return r; };

/* ---------- Avisos ---------- */
const avisosPorNumero = new Map<number, string>();
const TELA_DO_LINK: [RegExp, string][] = [
  [/^\/anuncios/, "anuncios"], [/^\/insights/, "insights"], [/^\/gmn/, "google-meu-negocio"], [/^\/chat/, "chat"], [/^\/agendamentos/, "agendamentos"], [/^\/performance/, "performance"], [/^\/documentos/, "documentos"], [/^\/blog/, "blog"],
  [/^\/caixa-de-(entrada|videos)/, "caixa-de-videos"], [/^\/config\/armazenamento/, "armazenamento"], [/^\/config\/integracoes/, "integracoes"], [/^\/financeiro/, "financeiro"], [/^\/agenda/, "agenda"], [/^\/reunioes/, "reunioes"], [/^\/projetos/, "projetos"], [/^\/formularios|^\/config\/formularios/, "formularios"],
];
/** Os avisos do banco guardam o endereço antigo: aqui ele vira a tarefa ou a tela da interface. */
function destinoDoAviso(href: string): string {
  const tarefa = href.match(/^\/tarefas\/([0-9a-f-]{36})/i)?.[1];
  if (tarefa) return tarefaDoBanco(tarefa) ?? "ir:todas-as-tarefas";
  const cliente = href.match(/^\/clientes\/([0-9a-f-]{36})/i)?.[1];
  if (cliente) return `ir:pagina-do-cliente~${cliente}`;
  return `ir:${TELA_DO_LINK.find(([r]) => r.test(href))?.[1] ?? "caixa-de-entrada"}`;
}
function porAvisos(avisos: NonNullable<Vivo["avisos"]>): void {
  avisosPorNumero.clear();
  NOTICES.length = 0;
  for (const a of avisos) {
    avisosPorNumero.set(numero(a.id), a.id);
    NOTICES.push({ id: numero(a.id), title: a.titulo, text: a.texto, when: quando(a.em), unread: !a.lido, task: destinoDoAviso(a.destino), who: a.quem || "Grupo SRV" });
  }
  const lidos = avisos.filter((a) => a.lido).map((a) => numero(a.id));
  definir("avisosLidos", lidos);
  // A caixa de entrada mostra o que ainda não foi lido. Concluir marca como lido.
  definir("entradaConcluidas", lidos);
}
function lerAvisos(antes: number[], depois: number[]): void {
  const novos = depois.filter((n) => !antes.includes(n) && avisosPorNumero.has(n) && NOTICES.some((a) => a.id === n && a.unread));
  if (!novos.length) return;
  NOTICES.forEach((a) => { if (novos.includes(a.id)) a.unread = false; });
  if (novos.length > 1 && NOTICES.every((a) => !a.unread)) void gravar("Avisos", () => marcarTodosAvisosLidosAcao());
  else for (const n of novos) void gravar("Aviso", () => marcarAvisoLidoAcao(avisosPorNumero.get(n)!));
}

/* ---------- Agenda ---------- */
type RefEvento = Ref & { dia: string; repete: boolean; categoria?: Ref };
const SEM_CATEGORIA = "Sem categoria";
const eventos = new Map<number, RefEvento>(), categorias = new Map<string, Ref>();
const nenhuma: Ref = {};

function porAgenda(a: NonNullable<Geral["agenda"]>): void {
  categorias.clear(); eventos.clear();
  const cores: Record<string, string> = {}, nomes = new Set<string>(), porId = new Map<string, string>();
  for (const c of a.categorias) { const n = semRepetir(nomes, c.nome); cores[n] = c.cor; porId.set(c.id, n); categorias.set(n, { id: c.id }); }
  // Sem esta linha, compromisso sem categoria não apareceria na tela. Ela não existe no banco.
  if (!a.categorias.length || a.eventos.some((e) => !e.categoriaId || !porId.has(e.categoriaId))) { const n = semRepetir(nomes, SEM_CATEGORIA); cores[n] = "#64748b"; porId.set("", n); categorias.set(n, nenhuma); }
  definir("categorias", cores);
  definir("eventos", a.eventos.map((e): Evento => {
    const id = numero(`${e.id}:${e.dia}`), category = porId.get(e.categoriaId ?? "") ?? porId.get("")!;
    eventos.set(id, { id: e.id, dia: e.dia, repete: e.repete, categoria: categorias.get(category) });
    return { id, date: e.dia, time: e.hora, title: e.titulo, category, tag: e.tag || "equipe", client: clientes.has(e.clienteId) ? e.clienteId : "" };
  }));
  definir("integracoes", { ...read<Record<string, Link>>("integracoes", integrationSeed), "Google Agenda": { ...integrationSeed()["Google Agenda"], on: !!a.google, account: a.google ?? "", last: a.google ? "agora" : "" } });
  definir("eventosGoogle", []);
  if (a.google) void eventosGoogleInterface(addDays(TODAY, -62), addDays(TODAY, 180)).then((l) => { definir("eventosGoogle", l); touch(); }).catch((e) => console.error(e));
}

const idCategoria = (ref: Ref | undefined) => (!ref || ref === nenhuma ? null : ref.id ?? null);

function mudarEventos(antes: Evento[], depois: Evento[]): void {
  const velhos = new Map(antes.map((e) => [e.id, e]));
  for (const e of antes) if (!depois.some((x) => x.id === e.id)) {
    const ref = eventos.get(e.id);
    if (!ref) continue;
    eventos.delete(e.id);
    soltar(`evento:${e.id}`);
    void gravar(`“${e.title}”`, async () => (!ref.id ? undefined : ref.repete ? cancelarOcorrenciaAcao(ref.id, ref.dia) : excluirCompromissoAcao(ref.id)));
    if (ref.repete) avisar("Este compromisso se repete: só este dia foi excluído.");
  }
  const seriesTratadas = new Set<string>();
  for (const e of depois) {
    const a = velhos.get(e.id), categoria = categorias.get(e.category);
    if (!a) {
      const ref: RefEvento = { dia: e.date, repete: false, categoria };
      eventos.set(e.id, ref);
      void gravar(`“${e.title}”`, () => guardaId(ref, () => salvarEventoInterface(null, { dia: e.date, hora: e.time, titulo: e.title, tag: e.tag, categoriaId: idCategoria(categoria), clienteId: clientes.get(e.client)?.id ?? null })));
      continue;
    }
    const ref = eventos.get(e.id);
    if (!ref) continue;
    const m: MudancaEvento = {};
    if (e.title !== a.title) m.titulo = e.title;
    if (e.time !== a.time) m.hora = e.time;
    if (e.tag !== a.tag) m.tag = e.tag;
    if (e.date !== a.date) m.dia = e.date;
    const trocouCategoria = categoria !== ref.categoria, trocouCliente = e.client !== a.client;
    if (!Object.keys(m).length && !trocouCategoria && !trocouCliente) continue;
    ref.categoria = categoria;
    if (ref.repete) {
      if (m.dia) { avisar(`“${e.title}” se repete: mudar o dia ainda não fica gravado.`); delete m.dia; }
      if (seriesTratadas.has(ref.id!)) continue;
      seriesTratadas.add(ref.id!);
      if (!Object.keys(m).length && !trocouCategoria && !trocouCliente) continue;
      avisar(`“${e.title}” se repete: a mudança vale para todos os dias. Recarregue a página para ver nos outros.`);
    }
    ref.dia = m.dia ?? ref.dia;
    const cliente = clientes.get(e.client);
    void gravar(`“${e.title}”`, async () => {
      if (!ref.id) return { erro: "o compromisso não está gravado." };
      if (trocouCategoria) m.categoriaId = idCategoria(categoria);
      if (trocouCliente) m.clienteId = cliente?.id ?? null;
      return salvarEventoInterface(ref.id, m);
    });
  }
}

function mudarCategorias(antes: Record<string, string>, depois: Record<string, string>): void {
  const a = Object.keys(antes), d = Object.keys(depois);
  const saiu = a.filter((n) => !(n in depois)), entrou = d.filter((n) => !(n in antes));
  if (saiu.length === 1 && entrou.length === 1 && a.indexOf(saiu[0]) === d.indexOf(entrou[0])) {
    const ref = categorias.get(saiu[0]);
    if (!ref) return;
    soltar(`categoria:${saiu[0]}`);
    categorias.delete(saiu[0]); categorias.set(entrou[0], ref);
    if (ref === nenhuma) return avisar("“Sem categoria” não é uma categoria de verdade: o novo nome some ao recarregar a página.");
    return void gravar(`Categoria “${entrou[0]}”`, async () => (ref.id ? atualizarCategoriaInterface(ref.id, { nome: entrou[0] }) : undefined));
  }
  for (const n of saiu) { const ref = categorias.get(n); categorias.delete(n); if (ref && ref !== nenhuma) void gravar(`Categoria “${n}”`, async () => (ref.id ? excluirEtiquetaAcao("categoria", ref.id) : undefined)); }
  for (const n of entrou) {
    const ref: Ref = {};
    categorias.set(n, ref);
    void gravar(`Categoria “${n}”`, async () => { const r = await criarEtiquetaAcao("categoria", n, depois[n]); ref.id = r?.item?.id; return r; });
  }
  for (const n of d) if (n in antes && antes[n] !== depois[n]) {
    const ref = categorias.get(n);
    if (ref && ref !== nenhuma) adiar(`categoria:${n}`, 700, () => void gravar(`Categoria “${n}”`, async () => (ref.id ? atualizarCategoriaInterface(ref.id, { cor: depois[n] }) : undefined)));
  }
}

function mudarIntegracoes(antes: Record<string, Link>, depois: Record<string, Link>): void {
  for (const nome of Object.keys(depois)) {
    if (antes[nome]?.on === depois[nome].on) continue;
    if (nome !== "Google Agenda") { avisar(`${nome}: a conexão é feita pelo Grupo SRV no servidor. Este botão ainda não liga nem desliga de verdade.`); continue; }
    if (depois[nome].on) void gravar("Google Agenda", async () => { window.location.assign("/api/google/conectar"); });
    else { definir("eventosGoogle", []); void gravar("Google Agenda", () => desconectarGoogleAcao()); }
  }
}

/* ---------- Chat ---------- */
type Mensagem = { id: number; who: string; text: string; when: string; em?: string; replies: { who: string; text: string }[] };
type Conversas = Record<string, Mensagem[]>;
const salas = new Map<string, Ref>(), mensagens = new Map<number, Ref>();

function porChat(c: NonNullable<Vivo["chat"]>): void {
  salas.clear();
  const nomes = new Set<string>(), canais: string[] = [], conversas: Conversas = {};
  for (const canal of c.canais) {
    const pessoa = canal.comId ? nomeDe(canal.comId) : "";
    const lista = canal.nome.match(/^lista-([0-9a-f]{8})$/)?.[1];
    const nome = pessoa || semRepetir(nomes, (lista && [...listas.values()].find((l) => l.id?.startsWith(lista))?.nome) || canal.nome);
    if (!pessoa) canais.push(nome);
    salas.set(nome, { id: canal.id });
    conversas[nome] = canal.mensagens.map((m) => {
      mensagens.set(numero(m.id), { id: m.id });
      return { id: numero(m.id), who: m.autor || "Quem saiu da equipe", text: m.texto, when: quando(m.em), em: m.em, replies: m.respostas.map((r) => ({ who: r.autor || "Quem saiu da equipe", text: r.texto })) };
    });
  }
  // A tela sempre abre em #geral.
  if (!canais.includes("geral")) canais.unshift("geral");
  definir("canais", ["geral", ...canais.filter((n) => n !== "geral")]);
  definir("chat", conversas);
}

async function sala(nome: string): Promise<ComId> {
  const ref = salas.get(nome);
  if (ref?.id) return ref as ComId;
  const outro = pessoas.get(nome), lista = idDaLista(nome);
  if (!outro && lista) {
    const c = await criarCanalInterface(`lista-${lista.slice(0, 8)}`);
    if (c.id) salas.set(nome, { id: c.id });
    return c;
  }
  if (!outro) return { erro: "este canal não está gravado." };
  const r = await conversaComInterface(outro);
  if (r.id) salas.set(nome, { id: r.id });
  return r;
}
/** O canal de uma lista se chama `lista-<início do id>` no banco; no chat ele aparece com o nome da lista. */
export function abrirCanalDaLista(lista: string): void {
  const conversas = read<Conversas>("chat", {});
  if (conversas[lista]) return;
  definir("chat", { ...conversas, [lista]: [] });
  definir("canais", [...read<string[]>("canais", []), lista]);
  void gravar(`Canal da lista ${lista}`, () => sala(lista));
}
function enviar(nome: string, texto: string, pai: Ref | null, ref: Ref, local?: number): void {
  const corpo = mencoesDaEdicao(texto, [...pessoas].map(([n, id]) => ({ nome: n, id })));
  void gravar("Mensagem", async () => {
    const s = await sala(nome);
    if (!s.id) return s;
    if (pai && !pai.id) return { erro: "a mensagem respondida não está gravada." };
    const r = await enviarMensagemInterface(s.id, pai?.id ?? null, corpo, extrairMencoes(corpo));
    if (r.id) { ref.id = r.id; if (local) numeros.set(r.id, local); }
    return r;
  });
}
function mudarChat(antes: Conversas, depois: Conversas): void {
  for (const [nome, msgs] of Object.entries(depois)) {
    if (msgs === antes[nome]) continue;
    for (const m of msgs) {
      const velha = antes[nome]?.find((x) => x.id === m.id);
      if (!velha) { const ref: Ref = {}; mensagens.set(m.id, ref); enviar(nome, m.text, null, ref, m.id); }
      else for (const r of m.replies.slice(velha.replies.length)) enviar(nome, r.text, mensagens.get(m.id) ?? {}, {});
    }
  }
}
function mudarCanais(antes: string[], depois: string[]): void {
  for (const n of depois.filter((x) => !antes.includes(x))) { const ref: Ref = {}; salas.set(n, ref); void gravar(`Canal #${n}`, () => guardaId(ref, () => criarCanalInterface(n))); }
  for (const n of antes.filter((x) => !depois.includes(x))) { const ref = salas.get(n); salas.delete(n); if (ref) void gravar(`Canal #${n}`, async () => (ref.id ? arquivarCanalAcao(ref.id) : undefined)); }
}

/* ---------- Equipe ---------- */
const STATUS: Record<string, StatusTime> = { "Disponível": "disponivel", "Em reunião": "reuniao", "Focando": "foco", "Ausente": "ausente" };
const NA_TELA: Partial<Record<StatusTime, string>> = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [v, k]));
let equipe: Vivo["time"] = null;
function porTime(t: NonNullable<Vivo["time"]>): void {
  equipe = t;
  const eu = pessoas.get(ME);
  definir("statusEquipe", Object.fromEntries(t.pessoas.map((p) => [nomeDe(p.id), p.id === eu ? NA_TELA[p.status] ?? "Ausente" : p.fora ? "Ausente" : NA_TELA[p.status] ?? p.rotulo])));
}
/** Segundos ativos hoje e há quantos minutos a pessoa saiu. */
export const presenca = (nome: string) => { const p = equipe?.pessoas.find((x) => x.id === pessoas.get(nome)); return { segundos: (p?.minutosHoje ?? 0) * 60, saiuHaMin: p?.saiuHaMin ?? null }; };
export function tempoAtivo(nome: string, periodo: string): { dias: number; horas: number } {
  const semana = (new Date(`${TODAY}T12:00:00Z`).getUTCDay() + 6) % 7;
  const de = periodo === "semana" ? addDays(TODAY, -semana) : periodo === "mes" ? `${TODAY.slice(0, 7)}-01` : addDays(TODAY, -90);
  const meus = (equipe?.atividade ?? []).filter((a) => a.usuarioId === pessoas.get(nome) && a.dia >= de && a.minutos > 0);
  return { dias: meus.length, horas: Math.round(meus.reduce((s, a) => s + a.minutos, 0) / 6) / 10 };
}

/* ---------- Financeiro ---------- */
type Lancamento = { id: string; date: string; desc: string; type: "Entrada" | "Despesa"; value: number; client: string; status?: "Pago" | "Pendente" };
const lancamentos = new Map<string, Ref & { categoria?: string }>();
function porFinanceiro(l: NonNullable<Geral["financeiro"]>): void {
  lancamentos.clear();
  definir("financeiro", l.map((x): Lancamento => {
    lancamentos.set(x.id, { id: x.id, categoria: x.categoria });
    return { id: x.id, date: x.data, desc: x.descricao || x.categoria, type: x.tipo === "entrada" ? "Entrada" : "Despesa", value: x.centavos / 100, client: x.clienteId && clientes.has(x.clienteId) ? x.clienteId : "", status: x.pago ? "Pago" : "Pendente" };
  }));
}
function mudarFinanceiro(antes: Lancamento[], depois: Lancamento[]): void {
  for (const x of antes) if (!depois.some((y) => y.id === x.id)) { const ref = lancamentos.get(x.id); lancamentos.delete(x.id); if (ref) void gravar(`“${x.desc}”`, async () => (ref.id ? excluirLancamentoAcao(ref.id) : undefined)); }
  for (const x of depois) {
    const a = antes.find((y) => y.id === x.id);
    if (a === x) continue;
    let ref = lancamentos.get(x.id);
    if (!ref) lancamentos.set(x.id, (ref = {}));
    // A tela não tem o campo categoria: o que já existia fica como está.
    if (!ref.categoria || (a && a.type !== x.type)) ref.categoria = x.type === "Entrada" ? "Outras entradas" : "Outras despesas";
    const alvo = ref, dados = { tipo: x.type === "Entrada" ? ("entrada" as const) : ("saida" as const), categoria: ref.categoria, descricao: x.desc.trim(), centavos: Math.round(x.value * 100), data: x.date, pago: x.status !== "Pendente" };
    void gravar(`“${x.desc}”`, () => (a && !alvo.id ? Promise.resolve({ erro: "o lançamento não está gravado." }) : guardaId(alvo, () => salvarLancamentoInterface(alvo.id ?? null, { ...dados, clienteId: clientes.get(x.client)?.id ?? null }))));
  }
}
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
/** Entradas e despesas dos últimos seis meses, para o gráfico. */
export function seisMeses(itens: Lancamento[]): { labels: string[]; entradas: number[]; despesas: number[] } {
  const [ano, mes] = TODAY.split("-").map(Number);
  const meses = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(ano, mes - 6 + i, 1)).toISOString().slice(0, 7));
  const soma = (m: string, t: string) => itens.filter((x) => x.type === t && x.date.startsWith(m)).reduce((s, x) => s + x.value, 0);
  return { labels: meses.map((m) => MESES[Number(m.slice(5)) - 1]), entradas: meses.map((m) => soma(m, "Entrada")), despesas: meses.map((m) => soma(m, "Despesa")) };
}

/* ---------- Usuários ---------- */
type Usuario = Record<string, string> & { id: string };
const PAPEL: Record<string, string> = { admin: "Administrador", gestor: "Gestor", membro: "Membro", cliente: "Cliente" };
const papelBanco = (p: string) => Object.keys(PAPEL).find((k) => PAPEL[k] === p) ?? "membro";
const usuarios = new Set<string>();
function porUsuarios(l: NonNullable<Geral["usuarios"]>, nomeCliente: (id: string | null) => string): void {
  usuarios.clear();
  definir("cadastro:usuário", l.map((u): Usuario => { usuarios.add(u.id); return { id: u.id, nome: u.nome, email: u.email, papel: PAPEL[u.papel] ?? "Membro", cliente: nomeCliente(u.clienteId), ativo: u.ativo ? "Sim" : "Não" }; }));
}
let idDoCliente: (nome: string) => string = () => "";
function mudarUsuarios(antes: Usuario[], depois: Usuario[]): void {
  for (const u of antes) if (!depois.some((x) => x.id === u.id)) avisar(usuarios.has(u.id) ? `${u.nome}: usuário não é excluído de verdade. Para tirar o acesso, desative a pessoa.` : "O convite já enviado continua valendo.");
  for (const u of depois) {
    const a = antes.find((x) => x.id === u.id);
    if (a === u) continue;
    if (!a) {
      void gravar(`Convite de ${u.email}`, async () => {
        const f = new FormData();
        f.set("email", u.email); f.set("nome", u.nome); f.set("papel", papelBanco(u.papel));
        if (u.papel === "Cliente") f.set("clienteId", idDoCliente(u.cliente));
        const r = await convidarUsuario(null, f);
        if (r?.ok) avisar(r.ok);
        return r;
      });
      continue;
    }
    if (!usuarios.has(u.id)) { avisar("Quem ainda não aceitou o convite só pode ser mudado depois de recarregar a página."); continue; }
    if (u.papel !== a.papel) void gravar(`Papel de ${u.nome}`, () => alterarPapel(u.id, papelBanco(u.papel) as Parameters<typeof alterarPapel>[1]));
    if (u.ativo !== a.ativo) void gravar(u.nome, () => definirAtivo(u.id, u.ativo === "Sim"));
    if (u.nome !== a.nome || u.email !== a.email || u.cliente !== a.cliente) avisar("Nome, e-mail e cliente de um usuário ainda não são gravados por esta tela.");
  }
}

/* ---------- Tudo junto ---------- */
function porVivo(v: Vivo): void {
  if (v.avisos) porAvisos(v.avisos);
  if (v.chat) porChat(v.chat);
  if (v.time) porTime(v.time);
}

let ultimaAcao = Date.now(), buscando = false;
async function atualizar(): Promise<void> {
  if (buscando || document.visibilityState !== "visible" || !ociosa()) return;
  buscando = true;
  try {
    const antes = [read("chat", {}), read("avisosLidos", []), read("statusEquipe", {}), read("entradaConcluidas", [])];
    const v = await vivoInterface(Date.now() - ultimaAcao < 5 * 60_000);
    // Se a pessoa mexeu enquanto a resposta vinha, fica para a próxima.
    const depois = [read("chat", {}), read("avisosLidos", []), read("statusEquipe", {}), read("entradaConcluidas", [])];
    if (ociosa() && antes.every((x, i) => x === depois[i])) { porVivo(v); touch(); }
  } catch (e) { console.error(e); } finally { buscando = false; }
}

function aplicarGeral(g: Geral, listaClientes: { id: string; nome: string }[]): void {
  porAvisos(g.avisos ?? []);
  porChat(g.chat ?? { canais: [] });
  porTime(g.time ?? { pessoas: [], atividade: [] });
  porAgenda(g.agenda ?? { eventos: [], categorias: [], tags: [], google: null });
  porFinanceiro(g.financeiro ?? []);
  if (g.cores) aplicarCores(g.cores);
  idDoCliente = (nome) => listaClientes.find((c) => c.nome === nome)?.id ?? "";
  porUsuarios(g.usuarios ?? [], (id) => listaClientes.find((c) => c.id === id)?.nome ?? "Nenhum");

  aoMudar("avisosLidos", lerAvisos);
  aoMudar("entradaConcluidas", lerAvisos);
  aoMudar("eventos", mudarEventos);
  aoMudar("categorias", mudarCategorias);
  aoMudar("integracoes", mudarIntegracoes);
  aoMudar("chat", mudarChat);
  aoMudar("canais", mudarCanais);
  aoMudar<Record<string, string>>("statusEquipe", (a, d) => { if (a[ME] !== d[ME] && STATUS[d[ME]]) void gravar("Seu status", () => definirStatusAcao(STATUS[d[ME]], "", null)); });
  aoMudar("financeiro", mudarFinanceiro);
  aoMudar("cadastro:usuário", mudarUsuarios);

  for (const [nome, parte] of [["Os avisos", g.avisos], ["O chat", g.chat], ["A equipe", g.time], ["A agenda", g.agenda]] as const) if (!parte) window.setTimeout(() => avisar(`${nome}: não foi possível carregar. Recarregue a página.`), 1500);
  for (const e of ["pointerdown", "keydown"]) window.addEventListener(e, () => { ultimaAcao = Date.now(); }, { passive: true });
  window.addEventListener("focus", () => void atualizar());
  window.setInterval(() => void atualizar(), 60_000);
}

/* ---------- Modelos de tarefa ---------- */
const paraModelo = (m: ModeloTarefa): TaskTemplate => ({ id: m.id, name: m.nome, title: m.titulo, description: "", priority: "normal", checklist: [], subtasks: m.subtarefas });
function aplicarModelos(l: ModeloTarefa[]): void {
  definir("modelos", l.map(paraModelo));
  aoMudar<TaskTemplate[]>("modelos", (antes, depois) => {
    const reler = async () => { definir("modelos", (await modelosAcao()).map(paraModelo)); touch(); };
    for (const x of antes.filter((a) => !depois.some((d) => d.id === a.id))) void gravar(`Modelo “${x.name}”`, async () => { const r = await excluirModeloAcao(x.id); await reler(); return r; });
    for (const x of depois.filter((d) => !antes.some((a) => a.id === d.id))) void gravar(`Modelo “${x.name}”`, async () => { const r = await salvarModeloAcao({ nome: x.name.slice(0, 80), titulo: x.title.trim(), subtarefas: x.subtasks }); await reler(); return r; });
  });
}

let pedido: Promise<void> | null = null;
/** Busca os dados uma vez por aba. Se falhar, dá para tentar de novo. */
export function carregar(): Promise<void> {
  pedido ??= carregarInterface().then((c) => { aplicar(c); aplicarGeral(c.geral, c.clientes); aplicarModelos(c.modelos); aplicarMarketing(c.marketing); aplicarBlog(c.blog); aplicarEstrategia(c.estrategias); aplicarExtras(c.extras); }).catch((e) => { pedido = null; throw e; });
  return pedido;
}

/* ---------- Respostas, menções e enviadas: o mesmo chat, visto por outro ângulo ---------- */
export type ItemDoChat = { id: number; em?: string; who: string; title: string; text: string; when: string };
export function feedsDoChat(): { respostas: ItemDoChat[]; mencoes: ItemDoChat[]; enviadas: ItemDoChat[] } {
  const r = { respostas: [] as ItemDoChat[], mencoes: [] as ItemDoChat[], enviadas: [] as ItemDoChat[] };
  const daEquipe = new Set(read<string[]>("canais", []));
  for (const [nome, msgs] of Object.entries(read<Conversas>("chat", {}))) {
    const onde = daEquipe.has(nome) ? `em #${nome}` : `na conversa com ${nome}`;
    for (const m of msgs) {
      const falas = [{ who: m.who, text: m.text }, ...m.replies];
      if (m.who === ME) r.enviadas.push({ id: m.id, em: m.em, who: ME, title: `Para ${daEquipe.has(nome) ? "#" : ""}${nome}`, text: m.text, when: m.when });
      const outra = m.who === ME ? m.replies.findLast((x) => x.who !== ME) : undefined;
      if (outra) r.respostas.push({ id: m.id, em: m.em, who: outra.who, title: `${outra.who} respondeu ${onde}`, text: `“${outra.text}”`, when: m.when });
      const mencao = falas.findLast((x) => x.who !== ME && x.text.includes(`@${ME}`));
      if (mencao) r.mencoes.push({ id: m.id, em: m.em, who: mencao.who, title: `Menção ${onde}`, text: mencao.text, when: m.when });
    }
  }
  // O mais novo em cima; mensagem que acabou de sair ainda não tem horário do banco.
  const ordem = (a: ItemDoChat, b: ItemDoChat) => (b.em ?? "9").localeCompare(a.em ?? "9");
  r.respostas.sort(ordem); r.mencoes.sort(ordem); r.enviadas.sort(ordem);
  return r;
}
