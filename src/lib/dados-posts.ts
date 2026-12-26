/**
 * Post da tarefa: rede, peça, legenda, data e aprovação do cliente. Só roda no navegador (veja dados-reais.ts).
 * Depois de gravar, o post é lido de novo: a tela sempre termina mostrando o que o banco tem.
 */
import { agendarPostAcao, alterarFormatoAcao, registrarMidiaAcao, removerMidiaAcao, salvarConteudoAcao } from "@/acoes/conteudo";
import { criarPostInterface, guardarPlanoInterface, marcarPublicadoInterface, postDaTarefaInterface, retirarDaAprovacaoInterface } from "@/acoes/interface-posts";
import type { Formato } from "@/dominio/conteudo";
import type { Alvo } from "@/dominio/publicacao";
import { dataEHoraEmBelem } from "@/dominio/prazo";
import type { PostCarga } from "@/servicos/interface-posts";
import { adiar, avisar, gravar, soltar, tamanho } from "./dados-reais";
import { enviarMidia } from "./envios/midia";
import { TODAY, type Post } from "./example";

type Peca = NonNullable<Post["media"]>[number];
type Dono = { id?: string };
type RefPost = { tela: Post; banco?: PostCarga; mudancas: number; legendaPresa: boolean };

const posts = new Map<string, RefPost>();
/** Qual arquivo do banco é cada peça da tela. */
const arquivos = new WeakMap<Peca, PostCarga["midias"][number]>();
let mostrar: (id: string, post: Post) => void = () => {};
export function ouvirPosts(fn: (id: string, post: Post) => void): () => void { mostrar = fn; return () => { mostrar = () => {}; }; }

const FORMATO: Record<string, Formato> = { "Imagem": "feed", "Carrossel": "feed", "Vídeo curto": "reels", "Stories": "stories" };
const alvosDe = (rede: Post["network"], antes: Alvo[] = []): Alvo[] => {
  if (rede === "Google Meu Negócio") return ["google"];
  const redes = antes.filter((a) => a !== "google");
  // A tela mostra uma rede só: o que o post já tinha a mais (Facebook) continua indo junto.
  return redes.length ? antes : ["instagram"];
};
const redeDe = (p: PostCarga): Post["network"] => (p.alvos.length === 1 && p.alvos[0] === "google" ? "Google Meu Negócio" : "Instagram");

function aprovacaoDe(p: PostCarga): Post["approval"] {
  if (p.status === "publicado") return "publicado";
  if (p.status === "falhou") return "rascunho";
  if (p.aprovacao === "ajuste") return "ajustes";
  if (p.aprovacao === "aguardando") return "aguardando";
  return p.aprovacao === "aprovado" || p.status === "agendado" || p.status === "publicando" ? "agendado" : "rascunho";
}
function formatoDe(p: PostCarga): string {
  if (p.formato === "stories") return "Stories";
  if (p.formato !== "feed") return "Vídeo curto";
  return p.midias.length > 1 ? "Carrossel" : p.midias[0]?.tipo === "video" ? "Vídeo curto" : "Imagem";
}
/** O post do banco no formato da interface. */
export function postDoBanco(id: string, p: PostCarga, prazo: string): Post {
  const quando = p.em ? dataEHoraEmBelem(p.em) : { data: prazo || TODAY, horario: "18:00" };
  const media = p.midias.map((m): Peca => { const peca: Peca = { name: m.nome, size: tamanho(m.tamanho), url: m.url || undefined, type: m.tipo === "video" ? "video/mp4" : "image/jpeg" }; arquivos.set(peca, m); return peca; });
  const tela: Post = { network: redeDe(p), format: formatoDe(p), caption: p.legenda, hashtags: "", date: quando.data, time: quando.horario, approval: aprovacaoDe(p), feedback: p.pedido || undefined, media };
  posts.set(id, { tela, banco: p, mudancas: 0, legendaPresa: false });
  return tela;
}
export const esquecerPosts = () => posts.clear();

async function reler(id: string, dono: Dono): Promise<void> {
  const ref = posts.get(id);
  if (!dono.id || !ref || ref.legendaPresa) return;
  const antes = ref.mudancas, p = await postDaTarefaInterface(dono.id);
  const agora = posts.get(id);
  if (!p || agora !== ref || ref.mudancas !== antes) return;
  const { hashtags, network, format } = ref.tela;
  const tela = postDoBanco(id, p, ref.tela.date);
  // O que o banco não guarda fica como a pessoa deixou até recarregar.
  tela.hashtags = hashtags;
  if (network === "Blog") tela.network = network;
  if (format === "Artigo" || FORMATO[format] === p.formato) tela.format = format;
  mostrar(id, tela);
}

/** Grava e, sem nada mais novo na tela, mostra como ficou no banco. */
function gravarPost(id: string, dono: Dono, o_que: string, fn: (tarefaId: string) => Promise<{ erro?: string } | null | undefined | void>): void {
  void gravar(o_que, async () => {
    if (!dono.id) return { erro: "a tarefa não está gravada." };
    const r = await fn(dono.id);
    await reler(id, dono).catch((e) => console.error(e));
    return r;
  });
}

const comoArquivo = async (p: Peca) => new File([await (await fetch(p.url!)).blob()], p.name, { type: p.type });
function enviarPecas(id: string, dono: Dono, pecas: Peca[]): void {
  for (const p of pecas) gravarPost(id, dono, `Arquivo “${p.name}”`, async (tarefaId) => {
    if (!p.url) return { erro: "o arquivo não pôde ser lido." };
    avisar(`Enviando “${p.name}”.`);
    try { await enviarMidia(tarefaId, await comoArquivo(p), () => {}); } catch (e) { return { erro: (e as Error).message }; }
    avisar(`“${p.name}” enviado.`);
  });
}

const salvarLegenda = (ref: RefPost, tarefaId: string, legenda: string) => salvarConteudoAcao(tarefaId, { ideia: ref.banco?.ideia ?? "", objetivo: ref.banco?.objetivo ?? "", legenda });

/**
 * Depois da resposta do cliente a versão fica congelada: nasce outra, com a legenda e as peças que estão na tela.
 * Ela já nasce esperando o cliente; se alguma peça não entrar, o post volta para rascunho em vez de ir incompleto.
 */
async function versaoNova(ref: RefPost, tarefaId: string, tela: Post): Promise<{ erro?: string } | null | undefined | void> {
  const r = await salvarLegenda(ref, tarefaId, tela.caption);
  if (r?.erro) return r;
  try {
    for (const p of tela.media ?? []) {
      const m = arquivos.get(p);
      if (m) { const x = await registrarMidiaAcao(tarefaId, { chave: m.chave, tipo: m.tipo, nome: m.nome, tamanho: m.tamanho }); if (x?.erro) throw new Error(x.erro); }
      else if (p.url) await enviarMidia(tarefaId, await comoArquivo(p), () => {});
    }
  } catch (e) {
    await retirarDaAprovacaoInterface(tarefaId);
    return { erro: `as peças não entraram na versão nova e o post voltou para rascunho. ${(e as Error).message}` };
  }
}

export function mudarPost(id: string, dono: Dono, novo: Post | undefined): void {
  if (!novo) return;
  let ref = posts.get(id);
  if (!ref) {
    ref = { tela: novo, mudancas: 0, legendaPresa: false };
    posts.set(id, ref);
    gravarPost(id, dono, "Post", (tarefaId) => criarPostInterface(tarefaId, { formato: FORMATO[novo.format] ?? "feed", alvos: alvosDe(novo.network), data: novo.date, hora: novo.time, legenda: novo.caption }));
    enviarPecas(id, dono, novo.media ?? []);
    return;
  }
  const meu = ref, antes = ref.tela;
  meu.tela = novo;
  meu.mudancas++;
  if (novo.hashtags !== antes.hashtags) avisar("Hashtags do post: ainda não ficam gravadas. Coloque na legenda para irem junto.", "sem:hashtags", 60_000);
  if (antes.approval === "publicado") return avisar("Este post já foi publicado: a mudança não é gravada.", "publicado", 10_000);

  if (novo.approval !== antes.approval) return mudarAprovacao(id, dono, meu, antes, novo);

  // O cliente pediu ajuste: legenda e peças novas só vão quando a equipe enviar de novo.
  const presa = antes.approval === "ajustes";
  if (novo.caption !== antes.caption) {
    if (presa) { meu.legendaPresa = true; avisar("A mudança é gravada quando você clicar em “Enviar para aprovação”.", "ajuste", 60_000); }
    else adiar(`legenda:${id}`, 1500, () => {
      if (meu.banco?.aprovacao === "aprovado") {
        avisar("O cliente já tinha aprovado este post. Com a legenda nova, ele volta para aprovação.");
        gravarPost(id, dono, "Legenda", (tarefaId) => versaoNova(meu, tarefaId, meu.tela));
      } else gravarPost(id, dono, "Legenda", (tarefaId) => salvarLegenda(meu, tarefaId, meu.tela.caption));
    });
  }
  if (novo.media !== antes.media) {
    const entrou = (novo.media ?? []).filter((p) => !antes.media?.includes(p)), saiu = (antes.media ?? []).filter((p) => !novo.media?.includes(p));
    if (presa) { meu.legendaPresa = true; avisar("A mudança é gravada quando você clicar em “Enviar para aprovação”.", "ajuste", 60_000); }
    else if (meu.banco?.aprovacao === "aprovado") {
      avisar("O cliente já tinha aprovado este post. Com a peça nova, ele volta para aprovação.");
      gravarPost(id, dono, "Peça", (tarefaId) => versaoNova(meu, tarefaId, meu.tela));
    } else {
      for (const p of saiu) { const m = arquivos.get(p); gravarPost(id, dono, `Arquivo “${p.name}”`, async () => (m ? removerMidiaAcao(m.id) : { erro: "ele ainda estava sendo enviado." })); }
      enviarPecas(id, dono, entrou);
    }
  }
  if (novo.format !== antes.format) {
    const f = FORMATO[novo.format];
    if (!f) avisar("O formato Artigo não existe nos posts gravados: some ao recarregar a página.");
    else if (f !== meu.banco?.formato) gravarPost(id, dono, "Formato", (tarefaId) => alterarFormatoAcao(tarefaId, f));
  }
  if (novo.network !== antes.network) {
    if (novo.network === "Blog") avisar("Os posts gravados vão para Instagram ou Google. Para o blog, use a tela Blog.");
    else marcarPlano(id, dono, meu);
  }
  if ((novo.date !== antes.date || novo.time !== antes.time) && novo.date && novo.time) adiar(`plano:${id}`, 900, () => marcarPlano(id, dono, meu));
}

const plano = (ref: RefPost) => ({ data: ref.tela.date, hora: ref.tela.time, alvos: alvosDe(ref.tela.network, ref.banco?.alvos), modo: ref.banco?.modo ?? ("aprovacao" as const), teste: ref.banco?.teste ?? null });
/** Post já marcado muda o agendamento de verdade; rascunho só guarda a data e a rede. */
function marcarPlano(id: string, dono: Dono, ref: RefPost): void {
  gravarPost(id, dono, "Data do post", (tarefaId) => {
    const p = plano(ref);
    return ref.banco?.status === "agendado" && ref.banco.aprovacao !== "ajuste" ? agendarPostAcao(tarefaId, p) : guardarPlanoInterface(tarefaId, { data: p.data, hora: p.hora, alvos: p.alvos });
  });
}

function mudarAprovacao(id: string, dono: Dono, ref: RefPost, antes: Post, novo: Post): void {
  soltar(`legenda:${id}`); soltar(`plano:${id}`);
  if (novo.approval === "aguardando") {
    if (novo.network === "Blog") { gravarPost(id, dono, "Aprovação do post", async () => ({ erro: "post de blog não vai para o portal do cliente." })); return; }
    gravarPost(id, dono, "Aprovação do post", async (tarefaId) => {
      if (antes.approval === "ajustes" && ref.banco?.aprovacao === "ajuste") {
        const r = await versaoNova(ref, tarefaId, novo);
        if (r?.erro) return r;
        ref.legendaPresa = false;
      }
      const r = await agendarPostAcao(tarefaId, { ...plano(ref), modo: "aprovacao" });
      // Não deu para marcar: o cliente não pode ficar com um post pela metade para aprovar.
      if (r?.erro) await retirarDaAprovacaoInterface(tarefaId);
      if (!r?.erro) avisar(r?.ok ?? "Post enviado ao portal do cliente.");
      return r;
    });
  } else if (novo.approval === "rascunho") gravarPost(id, dono, "Aprovação do post", (tarefaId) => retirarDaAprovacaoInterface(tarefaId));
  else if (novo.approval === "publicado") gravarPost(id, dono, "Post", (tarefaId) => marcarPublicadoInterface(tarefaId));
}
