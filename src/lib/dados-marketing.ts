/**
 * Biolytics, formulários, comentários, hashtags, newsletter, Google Meu Negócio e caixa de vídeos reais.
 * Só roda no navegador (veja dados-reais.ts): preenche o store antes das telas e grava o que a pessoa muda.
 */
import { salvarHashtagsClienteAcao } from "@/acoes/clientes";
import { excluirItemCaixaAcao } from "@/acoes/caixa-de-entrada";
import { arquivarFormularioAcao } from "@/acoes/config/formularios";
import { responderComentarioAcao } from "@/acoes/insights";
import { duplicarFormularioInterface, publicarFormularioInterface, salvarBioInterface } from "@/acoes/interface-marketing";
import { lerLinkBio } from "@/dominio/bio";
import { lerPerguntas } from "@/dominio/bio-quiz";
import { perguntasVisiveis } from "@/dominio/formularios";
import type { BioCarga, FormularioCarga, GoogleCarga, Marketing, MudancaBio } from "@/servicos/interface-marketing";
import type { BioLink, BioOrigin, BioPage, QuizLead } from "./bio";
import { adiar, avisar, clientes, gravar, quando, real, semLigacao, tamanho } from "./dados-reais";
import { formularioDe } from "./formulario-real";
import type { Events, FormDoc, Origin, Submission } from "./forms";
import { clientOf } from "./example";
import { aoMudar, definir, read, touch } from "./store";

let proximo = 1;
const numeros = new Map<string, number>();
const numero = (id: string) => { let n = numeros.get(id); if (!n) numeros.set(id, (n = proximo++)); return n; };
const doNumero = (n: number) => [...numeros].find(([, x]) => x === n)?.[0] ?? "";
const diaDe = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Belem" }).format(new Date(iso));

/* ---------- Biolytics ---------- */
type LinkReal = BioLink & { id?: string };
const WHATSAPP = "whatsapp";
const cargas = new Map<string, BioCarga>();
const gravadas = new Map<string, BioPage>();
export const bioVazia = (): BioPage => ({ links: [{ title: "Chamar no WhatsApp", url: "", id: WHATSAPP } as LinkReal], questions: [], final: "", phone: "" });
const origemDe = (o: string): BioOrigin => (o === "anuncio" ? "Anúncios" : o === "bio" || o === "story" ? "Instagram" : "Link direto");
const opcoes = (t: string) => t.split("\n").map((o) => o.trim()).filter(Boolean);

/** Endereço público da bio. Sem endereço criado, avisa e devolve vazio. */
export function enderecoDaBio(id: string): string {
  const url = cargas.get(id)?.url ?? "";
  if (!url) avisar("Este cliente ainda não tem endereço da bio. Ele é criado no cadastro da plataforma.", `bio-sem:${id}`, 5_000);
  return url;
}
export interface NumerosDaBio { visitas: number; cliques: number; quiz: number; origens: { label: string; value: number }[]; porLink: (l: BioLink, i: number) => number; dias: string[]; porDia: number[] }
export function numerosDaBio(id: string): NumerosDaBio | null {
  if (!real()) return null;
  const n = cargas.get(id)?.numeros;
  const hoje = Date.now();
  const dias = Array.from({ length: 25 }, (_, i) => diaDe(new Date(hoje - (24 - i) * 86_400_000).toISOString()));
  const origens: BioOrigin[] = ["Instagram", "Link direto", "Anúncios"];
  return {
    visitas: n?.visualizacoes ?? 0, cliques: n?.toques ?? 0, quiz: n?.quiz.concluiram ?? 0,
    origens: origens.map((o) => ({ label: o, value: (n?.porOrigem ?? []).filter((x) => origemDe(x.origem) === o).reduce((a, x) => a + x.visualizacoes, 0) })),
    porLink: (l, i) => n?.botoes.find((b) => b.id === (i === 0 ? WHATSAPP : (l as LinkReal).id))?.toques ?? 0,
    dias: dias.map((d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`),
    porDia: dias.map((d) => n?.porDia.find((x) => x.dia === d)?.visualizacoes ?? 0),
  };
}
function porBio(todas: BioCarga[]): void {
  for (const c of todas) {
    cargas.set(c.clienteId, c);
    const page: BioPage = {
      links: [{ title: c.botao, url: "", id: WHATSAPP } as LinkReal, ...c.links.map((l): LinkReal => ({ id: l.id, title: l.titulo, url: l.url }))],
      questions: c.perguntas.map((p) => ({ text: p.pergunta, options: p.opcoes.join("\n") })), final: c.final, phone: c.telefone,
    };
    gravadas.set(c.clienteId, page);
    definir(`bio:${c.clienteId}`, page);
    definir(`quiz:${c.clienteId}`, c.leads.map((l, i): QuizLead => ({ id: `lead${i}`, date: l.dia, origin: origemDe(l.origem), answers: page.questions.map((q) => l.respostas.find((r) => r.p === q.text)?.o ?? "") })));
  }
}
const extras = (p: BioPage) => p.links.slice(1).map((l: LinkReal) => ({ id: l.id, titulo: l.title, url: l.url }));
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function mudarBio(antes: BioPage, depois: BioPage, chave: string): void {
  const id = chave.slice(4);
  if (!gravadas.has(id)) return semLigacao("Página da bio");
  if ((depois.links[0] as LinkReal | undefined)?.id !== WHATSAPP) {
    definir(chave, { ...depois, links: antes.links });
    touch();
    return avisar("O botão do WhatsApp é sempre o primeiro da página: ele não muda de lugar nem sai.", "bio-whatsapp", 5_000);
  }
  adiar(chave, 2_000, () => void gravar("Página da bio", async () => {
    const agora = read<BioPage>(chave, depois), base = gravadas.get(id)!;
    const m: MudancaBio = {}, certo: BioPage = { ...base };
    if (agora.links[0].title !== base.links[0].title) m.botao = agora.links[0].title;
    const novos = extras(agora);
    if (!igual(novos, extras(base))) {
      const erro = novos.map((l) => lerLinkBio(l.titulo, l.url)).find((r) => "erro" in r);
      if (erro && "erro" in erro) avisar(`Links da bio ainda não gravados. ${erro.erro}`, "bio-link", 8_000); else m.links = novos;
    }
    if (!igual(agora.questions, base.questions)) {
      const lidas = lerPerguntas(agora.questions.map((q) => ({ pergunta: q.text, opcoes: q.options })));
      if ("erro" in lidas) avisar(`Quiz ainda não gravado. ${lidas.erro}`, "bio-quiz", 8_000);
      else m.perguntas = agora.questions.map((q) => ({ pergunta: q.text.trim(), opcoes: opcoes(q.options) })).filter((q) => q.pergunta || q.opcoes.length);
    }
    if (agora.final !== base.final) m.final = agora.final;
    if (agora.phone !== base.phone) m.telefone = agora.phone;
    if (!Object.keys(m).length) return;
    const r = await salvarBioInterface(id, m);
    if (r.erro) return r;
    if (m.links) {
      const criados = m.links.map((l, i) => ({ ...l, id: r.ids?.[i] ?? l.id }));
      certo.links = [certo.links[0], ...criados.map((l): LinkReal => ({ id: l.id, title: l.titulo, url: l.url }))];
      // A tela pode ter mudado enquanto gravava: o botão novo recebe o código pelo lugar em que estava.
      const tela = read<BioPage>(chave, agora);
      const usados = new Set(tela.links.map((l: LinkReal) => l.id));
      definir(chave, { ...tela, links: tela.links.map((l: LinkReal, i) => (l.id || !criados[i - 1] || usados.has(criados[i - 1].id) ? l : { ...l, id: criados[i - 1].id })) });
      touch();
    }
    if (m.botao !== undefined) certo.links = [{ ...certo.links[0], title: m.botao }, ...certo.links.slice(1)];
    if (m.perguntas) certo.questions = agora.questions;
    certo.final = agora.final; certo.phone = agora.phone;
    gravadas.set(id, certo);
  }));
}

/* ---------- Formulários ---------- */
const codigos = new Map<string, string>();
/** Cópia feita nesta tela: código local → código do banco (chega depois de gravar). */
const copias = new Map<string, string>();
const noBanco = (id: string) => copias.get(id) ?? id;
const enderecos = new Map<string, string>();
/** Link público do formulário, como sai no ar. */
export function linkDoFormulario(id: string, origem: Origin): string {
  const token = codigos.get(id);
  if (!token) { semLigacao("Formulário novo"); return ""; }
  const comum = `${window.location.origin}/f/${token}`;
  return origem === "Biolytics" ? enderecos.get(id) || comum : origem === "Anúncios" ? `${comum}?utm_source=anuncios` : comum;
}
const origemDaResposta = (o: Record<string, string>): Origin => (/bio/i.test(o.utm_source ?? "") ? "Biolytics" : Object.values(o).some(Boolean) ? "Anúncios" : "Link comum");
const texto = (v: unknown): string => (Array.isArray(v) ? v.join(" | ") : v === true ? "Sim" : v === false ? "Não" : v == null ? "" : String(v));
function porFormularios(todos: FormularioCarga[]): void {
  const docs = todos.map((f): FormDoc => {
    codigos.set(f.id, f.token);
    if (f.url) enderecos.set(f.id, f.url);
    const doc = formularioDe(f.id, f, {
      client: f.clienteId ?? "", status: f.ativo ? "Publicado" : "Rascunho", bio: f.config.usarDominioBiolytics, bioLabel: f.nome,
      lead: { task: true, list: f.lista, owner: f.responsavel }, ...(f.mudou ? { updated: diaDe(f.mudou) } : {}),
    });
    const eventos: Events = { views: {}, reach: {} };
    definir(`respostas:${f.id}`, f.respostas.map((r): Submission => {
      const origin = origemDaResposta(r.origem), perguntas = r.perguntas?.length ? r.perguntas : f.campos;
      eventos.views[origin] = (eventos.views[origin] ?? 0) + 1;
      // A resposta incompleta guarda até qual pergunta a pessoa chegou; a completa passou por todas as etapas.
      const vistas = perguntasVisiveis(f.campos, r.respostas).slice(0, r.etapa + 1).map((c) => c.key);
      for (const s of doc.steps) if (r.completa || s.id === "boas-vindas" || s.id === "perguntas" || vistas.includes(s.id)) eventos.reach[s.id] = (eventos.reach[s.id] ?? 0) + 1;
      return { id: r.id, date: diaDe(r.em), origin, answers: Object.fromEntries(perguntas.filter((c) => r.respostas[c.key] !== undefined).map((c) => [c.label, texto(r.respostas[c.key])])), score: r.pontos, result: "", complete: r.completa };
    }));
    definir(`eventos:${f.id}`, eventos);
    return doc;
  });
  definir("formularios", docs);
}
function mudarFormularios(antes: FormDoc[], depois: FormDoc[]): void {
  for (const d of depois) {
    const a = antes.find((x) => x.id === d.id);
    if (a === d) continue;
    if (!a) {
      const origem = antes.find((x) => codigos.has(x.id) && `${x.name} (cópia)` === d.name);
      if (!origem) { semLigacao("Formulário novo"); continue; }
      definir(`respostas:${d.id}`, []);
      definir(`eventos:${d.id}`, { views: {}, reach: {} });
      void gravar(`Cópia de “${origem.name}”`, async () => {
        const r = await duplicarFormularioInterface(origem.id);
        if (r && "id" in r && r.id) copias.set(d.id, r.id);
        return r && "erro" in r ? r : null;
      });
      copias.set(d.id, "");
      avisar("Cópia criada no banco. Recarregue a página para abrir e publicar a cópia.", `copia:${d.id}`);
      continue;
    }
    if (!codigos.has(d.id) && !copias.has(d.id)) { semLigacao(`“${d.name}”`); continue; }
    if (a.status !== d.status) void gravar(`“${d.name}”`, () => publicarFormularioInterface(noBanco(d.id), d.status === "Publicado"));
    const { status: s1, updated: u1, ...x } = a, { status: s2, updated: u2, ...y } = d;
    void [s1, u1, s2, u2];
    if (!igual(x, y)) semLigacao("Edição do formulário");
  }
  for (const a of antes) if ((codigos.has(a.id) || copias.has(a.id)) && !depois.some((d) => d.id === a.id)) void gravar(`“${a.name}”`, () => arquivarFormularioAcao(noBanco(a.id)));
}

/* ---------- Comentários das redes ---------- */
type Comentario = { id: number; client: string; kind: string; who: string; text: string; on: string; when: string; reply: string };
const redes = new Map<number, { plataforma: string; id: string }>();
function porComentarios(todos: NonNullable<Marketing["comentarios"]>): void {
  definir("comentarios", todos.map((c): Comentario => {
    const id = numero(`${c.plataforma}:${c.id}`);
    redes.set(id, { plataforma: c.plataforma, id: c.id });
    return { id, client: c.clienteId, kind: c.tipo === "anuncio" ? "anuncio" : "post", who: c.autor || "Pessoa sem nome", text: c.texto, on: c.onde || "publicação sem texto", when: quando(c.em), reply: c.resposta };
  }));
}
function mudarComentarios(antes: Comentario[], depois: Comentario[]): void {
  for (const d of depois) {
    const a = antes.find((x) => x.id === d.id), rede = redes.get(d.id);
    if (!a || !rede || a.reply === d.reply || !d.reply) continue;
    void gravar(`Resposta para ${d.who}`, async () => {
      const r = await responderComentarioAcao(rede.plataforma, rede.id, d.reply);
      if (r?.erro) { definir("comentarios", read<Comentario[]>("comentarios", []).map((x) => (x.id === d.id ? { ...x, reply: "" } : x))); touch(); }
      return r;
    });
  }
}

/* ---------- Google Meu Negócio ---------- */
let google: GoogleCarga = { perfis: [], varreduras: {} };
export interface GradeReal { pontos: (number | null)[]; media: number | null; top3: string; semanas: string[]; medias: number[] }
/** Última pesquisa guardada para o termo, em 5 por 5 como o desenho. */
export function gradeDoGoogle(id: string, termo: string): GradeReal | null {
  if (!real()) return null;
  const todas = google.varreduras[id] ?? [], t = termo.trim().toLowerCase();
  const iguais = todas.filter((v) => v.palavra.toLowerCase() === t), v = iguais[0];
  const n = v?.grade ?? 0;
  const pontos = Array.from({ length: 25 }, (_, i) => {
    if (!v) return null;
    const linha = Math.floor(i / 5), coluna = i % 5;
    if (n === 3) return linha % 4 && coluna % 4 ? v.pontos[(linha - 1) * 3 + coluna - 1] : null;
    return v.pontos[Math.round((linha * (n - 1)) / 4) * n + Math.round((coluna * (n - 1)) / 4)] ?? null;
  });
  const serie = iguais.slice(0, 6).reverse();
  return { pontos, media: v ? v.media : null, top3: v ? `${v.pontos.filter((p) => p !== null && p <= 3).length} de ${v.pontos.length}` : "—", semanas: serie.map((x) => `${Number(x.em.slice(8, 10))}/${Number(x.em.slice(5, 7))}`), medias: serie.map((x) => Math.round(x.media * 10) / 10) };
}
export const termoDoGoogle = (id: string): string | null => (real() ? (google.varreduras[id]?.[0]?.palavra ?? "") : null);
export const avaliacoesDoGoogle = (id: string): [string, string][] | null => (real() ? (google.perfis.find((p) => p.clienteId === id)?.recentes ?? []).filter((r) => r.texto).map((r) => [String(r.nota ?? 0), r.texto]) : null);
export function perfisDoGoogle(): { id: string; name: string; health: number; position: number; rating: number; reviews: number; pending: number }[] | null {
  if (!real()) return null;
  return google.perfis.map((p) => ({ id: p.clienteId, name: clientOf(p.clienteId)?.name ?? p.nome, health: p.saude.length ? Math.round((p.saude.filter((s) => s.bom).length / p.saude.length) * 100) : p.notaSaude, position: google.varreduras[p.clienteId]?.[0]?.media ?? 0, rating: p.nota ?? 0, reviews: p.avaliacoes, pending: 0 }));
}
function porGoogle(g: GoogleCarga): void {
  google = g;
  definir("prospeccao", []);
  for (const id of clientes.keys()) {
    const p = g.perfis.find((x) => x.clienteId === id);
    definir(`saude:${id}`, p ? Object.fromEntries(p.saude.map((s) => [s.titulo, s.bom])) : { "Perfil ligado ao Google": false });
    definir(`perfilGoogle:${id}`, { Nome: p?.nome ?? "", Categoria: p?.categoria ?? "", "Endereço": p?.endereco ?? "", "Horário": p?.horario ?? "", "Descrição": p?.descricao ?? "" });
  }
}

/* ---------- Caixa de vídeos ---------- */
const ORIGEM_VIDEO: Record<string, string> = { upload: "Upload", drive: "Google Drive", ia: "Assistente" };
export type VideoDaCaixa = { id: number; name: string; size: string; source: string; client: string; dest: string; progress: number; transcript: string };
export function excluirVideo(v: { id: number; name: string }): void {
  if (real()) void gravar(`“${v.name}”`, () => excluirItemCaixaAcao(doNumero(v.id)));
}

export function aplicarMarketing(m: Marketing): void {
  porBio(m.bio ?? []);
  if (m.formularios) porFormularios(m.formularios); else definir("formularios", []);
  porComentarios(m.comentarios ?? []);
  porGoogle(m.google ?? { perfis: [], varreduras: {} });
  for (const id of clientes.keys()) definir(`hashtags:${id}`, { Instagram: m.hashtags?.[id] ?? "" });
  definir("assinantes", (m.assinantes ?? []).map((a, i) => ({ id: `s${i}`, name: a.nome, email: a.email, origin: a.origem, since: diaDe(a.em) })));
  definir("envios", []);
  definir("edicao", { id: "", subject: "", message: "" });
  definir("videos", (m.videos ?? []).filter((v) => v.status !== "usado" && v.status !== "aguardando_envio").map((v): VideoDaCaixa => ({ id: numero(v.id), name: v.nome, size: tamanho(v.tamanho), source: ORIGEM_VIDEO[v.origem] ?? v.origem, client: v.clienteId, dest: "Criar tarefa de conteúdo", progress: 100, transcript: "" })));
  // Áreas do desenho que o banco não guarda desse jeito: começam vazias, sem números inventados.
  definir("reunioes", []);
  definir("campanhas", []);
  definir("criativos", []);

  if (m.bio) aoMudar("bio:", mudarBio);
  if (m.formularios) aoMudar("formularios", mudarFormularios);
  aoMudar("comentarios", mudarComentarios);
  aoMudar<Record<string, string>>("hashtags:", (a, d, chave) => {
    const id = chave.slice(9);
    if (Object.keys(d).some((k) => k !== "Instagram" && a[k] !== d[k]) || !("Instagram" in d)) semLigacao("Grupos de hashtags além do Instagram");
    if ((a.Instagram ?? "") !== (d.Instagram ?? "")) adiar(chave, 1_500, () => void gravar("Hashtags", () => salvarHashtagsClienteAcao(id, "instagram", read<Record<string, string>>(chave, d).Instagram ?? "")));
  });
  const soNaTela: Record<string, string> = {
    assinantes: "Assinantes", envios: "Edição da newsletter", edicao: "Edição da newsletter", prospeccao: "Prospecção", "saude:": "Saúde do perfil", "perfilGoogle:": "Perfil do Google", "avaliacoes:": "Resposta de avaliação",
    reunioes: "Reunião", campanhas: "Campanha", criativos: "Criativo",
    "planilha:": "Planilha da lista", "mapa:": "Mapa da lista", "inserir:": "Conteúdo inserido na lista", "colecao:": "Coleção da lista", "arquivos:": "Arquivos da lista", modelosVisualizacao: "Modelo de visualização", agentesEmma: "Agente da Emma",
  };
  for (const [chave, nome] of Object.entries(soNaTela)) aoMudar(chave, () => semLigacao(nome));
  for (const [nome, parte] of [["O Biolytics", m.bio], ["Os formulários", m.formularios], ["Os comentários", m.comentarios], ["O Google Meu Negócio", m.google], ["A caixa de vídeos", m.videos]] as const) if (!parte) window.setTimeout(() => avisar(`${nome}: não foi possível carregar. Recarregue a página.`), 1_500);
}
