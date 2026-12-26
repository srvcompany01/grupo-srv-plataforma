/**
 * Portal do cliente com dados reais. Só roda no navegador (veja dados-reais.ts).
 * Aqui só entra o que o servidor liberou para esta empresa: os exemplos e os dados da equipe não são carregados.
 */
import { carregarPortal, responderPortal } from "@/acoes/interface-portal";
import type { PostPortal } from "@/servicos/portal-conteudo";
import { dataDeHoje } from "@/dominio/filtros";
import { dataEHoraEmBelem } from "@/dominio/prazo";
import { carregar } from "./dados-gerais";
import { real } from "./dados-reais";
import { CLIENTS, definirHoje, SUBTASKS, TASKS, TODAY, type Post, type Task } from "./example";
import { DOCS } from "@/screens/gestao";

let aberto: { slug: string | null } | null = null;
/** Quem está usando é um cliente, com os dados dele carregados? */
export const noPortal = () => aberto !== null;
/** Entrou com e-mail e senha (e não pelo link do cliente)? */
export const naConta = () => real() || (aberto !== null && aberto.slug === null);

const trocar = <T,>(alvo: T[], novos: T[]) => { alvo.length = 0; for (const x of novos) alvo.push(x); };

function aprovacaoDe(p: PostPortal): Post["approval"] {
  if (p.status === "publicado") return "publicado";
  return p.aprovacao === "aguardando" ? "aguardando" : p.aprovacao === "ajuste" ? "ajustes" : "agendado";
}
function postDe(p: PostPortal): Post {
  const em = p.publicarEm ? dataEHoraEmBelem(p.publicarEm) : { data: TODAY, horario: "18:00" };
  const video = p.midias[0]?.tipo === "video";
  return {
    network: p.alvos.length === 1 && p.alvos[0] === "google" ? "Google Meu Negócio" : "Instagram",
    format: p.formato === "stories" ? "Stories" : p.formato !== "feed" || (video && p.midias.length === 1) ? "Vídeo curto" : p.midias.length > 1 ? "Carrossel" : "Imagem",
    caption: p.legenda, hashtags: "", date: em.data, time: em.horario, approval: aprovacaoDe(p),
    feedback: p.aprovacao === "ajuste" ? p.respostas.find((r) => r.versao === p.versao)?.comentario : undefined,
    media: p.midias.map((m, i) => ({ name: `Peça ${i + 1}`, size: "", url: m.url || undefined, type: m.tipo === "video" ? "video/mp4" : "image/jpeg" })),
  };
}

/** Devolve falso quando o link não vale ou a conta não tem empresa. Quem é da equipe vê o portal com os dados da equipe. */
export async function abrirPortal(slug: string | null): Promise<boolean> {
  const r = await carregarPortal(slug);
  if (r === "equipe") { await carregar(); return true; }
  if (!r.length) return false;
  definirHoje(dataDeHoje(new Date()));
  trocar(CLIENTS, r.map((c) => ({ id: c.id, name: c.nome, color: c.cor, segment: "", contact: "", since: "", plan: 0 })));
  trocar(TASKS, r.flatMap((c) => c.posts.map((p): Task => ({
    id: p.id, title: p.titulo, client: c.id, status: "", priority: "normal", start: "", due: "", owners: [], list: "", department: "", tags: [], description: "", recurrence: "", seconds: 0, format: "", channel: "", comments: [], history: [], attachments: [], post: postDe(p),
  }))));
  trocar(SUBTASKS, []);
  trocar(DOCS, r.flatMap((c) => c.docs.map((d) => ({ id: d.id, title: d.titulo, client: c.id, updated: dataEHoraEmBelem(d.atualizadoEm).data, portal: true, pages: d.paginas.map((p) => ({ id: p.id, title: p.titulo, html: p.html })) }))));
  aberto = { slug };
  return true;
}

export const responder = (tarefaId: string, decisao: "aprovado" | "ajuste", comentario = "") =>
  responderPortal(aberto?.slug ?? null, tarefaId, decisao, comentario).catch((e): { ok?: string; erro?: string } => { console.error(e); return { erro: "Não foi possível enviar a resposta. Confira a internet e tente de novo." }; });
