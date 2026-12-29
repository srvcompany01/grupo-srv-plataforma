/** Blog da equipe com dados reais: artigos e autores. Só roda no navegador (veja dados-reais.ts). */
import { enviarImagemAcao, excluirPostAcao, salvarAutorAcao } from "@/acoes/editor-blog";
import { salvarArtigoInterface } from "@/acoes/interface-blog";
import { renderizar } from "@/dominio/blog";
import { ARTICLES, type Article } from "@/screens/gestao";
import type { ArtigoCarga, AutorCarga, BlogEquipe } from "@/servicos/interface-blog";
import { avisar, gravar, semLigacao } from "./dados-reais";
import { TODAY } from "./example";
import { guardaTudo, htmlParaMarkdown } from "./html-markdown";
import { aoMudar, definir, touch } from "./store";

const guardados = new Map<string, ArtigoCarga>();
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const diaDe = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Belem" }).format(new Date(iso));
const noFuturo = (iso: string) => new Date(iso) > new Date();

function paraArtigo(p: ArtigoCarga): Article {
  guardados.set(p.id, p);
  return {
    id: p.id, title: p.titulo, slug: p.slug, author: p.autor, category: p.categoria, client: "", excerpt: p.resumo, body: p.html, cover: p.capa ?? undefined, keyword: p.palavraChave,
    status: p.status === "revisao" ? "Em revisão" : p.status === "publicado" ? (p.publicadoEm && noFuturo(p.publicadoEm) ? "Agendado" : "Publicado") : "Rascunho", date: p.publicadoEm ? diaDe(p.publicadoEm) : TODAY,
  };
}
const porNaLista = (a: Article, antes = a.id) => { const i = ARTICLES.findIndex((x) => x.id === antes); if (i >= 0) ARTICLES[i] = a; else ARTICLES.unshift(a); touch(); };

async function enviarCapa(url: string): Promise<string> {
  const arquivo = await (await fetch(url)).blob();
  const r = await enviarImagemAcao(arquivo.type, arquivo.size);
  if ("erro" in r) throw new Error(r.erro);
  const envio = await fetch(r.url, { method: "PUT", headers: { "Content-Type": arquivo.type }, body: arquivo });
  if (!envio.ok) throw new Error("A imagem de capa não subiu.");
  return r.chave;
}

/** Salva o que está no editor. Devolve o artigo guardado, ou null quando não deu. */
export async function salvarArtigo(a: Article, html: string, palavraChave: string, status: string): Promise<Article | null> {
  const salvo = guardados.get(a.id);
  if (!a.title.trim()) { avisar("Dê um título ao artigo."); return null; }
  if (a.client) avisar("O cliente do artigo não fica gravado: o blog guarda artigos da Grupo SRV.");
  if (/<img[^>]+src="(blob|data):/i.test(html)) { avisar("Imagem dentro do texto ainda não pode ser enviada por esta tela. Tire a imagem e salve de novo."); return null; }
  const mudouTexto = !salvo || html !== salvo.html;
  if (salvo && mudouTexto && !guardaTudo(salvo.html, renderizar)) { avisar("Este artigo tem partes que esta tela não consegue guardar sem perder formatação. O texto não foi salvo."); return null; }
  let resposta: Article | null = null;
  await gravar("Artigo", async () => {
    let capa: string | null | undefined;
    if (!a.cover && salvo?.capa) capa = null;
    else if (a.cover && a.cover !== salvo?.capa) try { capa = await enviarCapa(a.cover); } catch (e) { return { erro: e instanceof Error ? e.message : "A imagem de capa não subiu." }; }
    // Publicar: hoje ou antes sai agora; data futura fica agendada para as 9h. Quem já está no ar não muda de data à toa.
    let quando: string | null | undefined = null;
    if (status === "Publicado") {
      const igual = salvo?.status === "publicado" && salvo.publicadoEm && diaDe(salvo.publicadoEm) === a.date;
      quando = igual ? undefined : a.date > TODAY ? `${a.date}T09:00:00-03:00` : a.date < TODAY && salvo?.status === "publicado" ? `${a.date}T09:00:00-03:00` : new Date().toISOString();
    } else if (salvo?.status === "rascunho" || !salvo) quando = undefined;
    const r = await salvarArtigoInterface(salvo ? a.id : null, {
      titulo: a.title, slug: a.slug, resumo: a.excerpt, autor: a.author, categoria: a.category === "Importado" ? "" : a.category, palavraChave,
      ...(mudouTexto ? { conteudo: htmlParaMarkdown(html) } : {}), ...(capa !== undefined ? { capa } : {}), ...(salvo ? { visto: salvo.visto } : {}),
    }, quando);
    if (r.artigo) { resposta = paraArtigo(r.artigo); porNaLista(resposta, a.id); }
    if (r.erro) avisar(r.erro); else if (r.feito) avisar(r.feito);
  });
  return resposta;
}

export async function excluirArtigo(id: string): Promise<void> {
  const tirar = () => { const i = ARTICLES.findIndex((a) => a.id === id); if (i >= 0) ARTICLES.splice(i, 1); touch(); };
  if (!UUID.test(id)) { tirar(); return; }
  await gravar("Artigo", async () => {
    const r = await excluirPostAcao(id);
    if (r?.erro) { avisar(r.erro); return; }
    tirar(); avisar("Artigo excluído.");
  });
}

/** Texto importado (Markdown ou HTML) sem a primeira linha, que vira o título: mantém subtítulos, listas, negrito e links. */
export function corpoImportado(texto: string): string {
  const md = /<\w+[^>]*>/.test(texto) ? htmlParaMarkdown(texto) : texto;
  return renderizar(md.replace(/^\s*[^\n]*\n?/, "").trim());
}

/** O formulário da tela não mostra os links do autor: ficam aqui para não se perderem ao salvar. */
const links = new Map<string, string[]>();
type Autor = Omit<AutorCarga, "links">;
/** Autor criado nesta tela → id do banco. Guarda a promessa: editar logo depois de criar espera a criação terminar. */
const autoresNovos = new Map<string, Promise<string | null>>();
async function salvarAutor(d: Autor) {
  const dados = { nome: d.nome, cargo: d.cargo ?? "", bio: d.bio ?? "", links: links.get(d.id) };
  const id = UUID.test(d.id) ? d.id : await autoresNovos.get(d.id) ?? null;
  if (id) return salvarAutorAcao(id, dados);
  const criacao = salvarAutorAcao(null, dados);
  autoresNovos.set(d.id, criacao.then((r) => r?.id ?? null, () => null));
  return criacao;
}
function mudarAutores(antes: Autor[], depois: Autor[]): void {
  if (antes.some((a) => !depois.some((d) => d.id === a.id))) semLigacao("Exclusão de autor");
  for (const d of depois) {
    const a = antes.find((x) => x.id === d.id);
    if (a && a.nome === d.nome && a.cargo === d.cargo && a.bio === d.bio) continue;
    void gravar(`Autor ${d.nome}`, async () => { const r = await salvarAutor(d); if (r?.ok) avisar(r.ok); return r; });
  }
}

export function aplicarBlog(b: BlogEquipe | null): void {
  ARTICLES.splice(0, ARTICLES.length, ...(b?.artigos ?? []).map(paraArtigo));
  definir("cadastro:autor", (b?.autores ?? []).map(({ links: l, ...a }): Autor => { links.set(a.id, l); return a; }));
  if (b) aoMudar("cadastro:autor", mudarAutores);
  aoMudar("marcaBlog:", () => semLigacao("Contexto da marca do blog"));
  if (!b) window.setTimeout(() => avisar("O blog: não foi possível carregar. Recarregue a página."), 1500);
}
