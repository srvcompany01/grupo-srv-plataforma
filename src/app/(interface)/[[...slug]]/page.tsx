import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { destinoPorPapel, rotaPublica } from "@/dominio/acesso";
import { extrairFaq, SITE } from "@/dominio/blog";
import { doLinkPublico } from "@/dominio/enderecos";
import { usuarioAtual } from "@/infra/supabase/sessao";
import { postPublicado } from "@/servicos/blog";
import { cabecalhoDaBio, contarCliqueDaBio } from "@/servicos/interface-publica";

/** Enviar mídia ao Instagram e ao Google pode demorar: as ações da tela herdam este limite. */
export const maxDuration = 300;

type Props = { params: Promise<{ slug?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const caminhoDe = async (params: Props["params"]) => ((await params).slug ?? []).map(decodeURIComponent).join("/");

/** O que os buscadores e os apps de conversa leem: título, resumo e capa do artigo; nome do cliente na bio. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const caminho = await caminhoDe(params);
  const link = doLinkPublico(caminho);
  if (/^(l|f|r|c|cliente|oauth)\//.test(caminho)) {
    const robots = { index: false, follow: false };
    if (link?.tipo !== "bio") return { robots };
    const b = await cabecalhoDaBio(link.slug);
    return b ? { title: b.nome, icons: { icon: b.logo ?? "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1 1%22/%3E" }, robots } : { robots };
  }
  if (link?.tipo !== "blog") return {};
  if (link.tela !== "artigo") return { title: "Blog do Grupo SRV", description: "Artigos do Grupo SRV sobre marketing e vendas.", ...(link.tela === "inicio" ? { alternates: { canonical: `${SITE}/blog` } } : link.tela === "busca" ? { robots: { index: false, follow: true } } : {}) };
  const p = await postPublicado(link.valor);
  if (!p) return { title: "Artigo não encontrado", robots: { index: false } };
  const url = p.canonical || `${SITE}/blog/${p.slug}`;
  const title = p.ogTitulo || p.seoTitulo || p.titulo;
  const description = p.ogDescricao || p.resumo;
  const images = p.capa ? [{ url: `${SITE}${p.capa}`, alt: p.capaAlt, width: 1200, height: 630 }] : undefined;
  return {
    title: p.seoTitulo || p.titulo, description: p.resumo, keywords: [p.palavraChave, ...p.palavrasSecundarias].filter(Boolean), alternates: { canonical: url },
    robots: p.indexar ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } } : { index: false, follow: true },
    openGraph: { type: "article", url, title, description, locale: "pt_BR", siteName: "Grupo SRV", publishedTime: p.publicadoEm, modifiedTime: p.atualizadoEm, section: p.categoria?.nome, tags: p.tags.length ? p.tags : undefined, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** Dados do artigo para os buscadores. Não aparece na tela. */
async function DadosDoArtigo({ slug }: { slug: string }) {
  const p = await postPublicado(slug);
  if (!p) return null;
  const org = { "@type": "Organization", "@id": `${SITE}/#organizacao`, name: "Grupo SRV", url: SITE, logo: `${SITE}/marca/simbolo.png` };
  const faq = extrairFaq(p.conteudo);
  const dados = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BlogPosting", headline: p.titulo, description: p.resumo, mainEntityOfPage: p.canonical || `${SITE}/blog/${p.slug}`, datePublished: p.publicadoEm, dateModified: p.atualizadoEm, image: p.capa ? `${SITE}${p.capa}` : undefined, inLanguage: "pt-BR", publisher: org, author: p.autor && p.autor.slug !== "equipe-grupo-srv" ? { "@type": "Person", name: p.autor.nome, url: `${SITE}/blog/autor/${p.autor.slug}`, jobTitle: p.autor.cargo || undefined } : org },
      ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.pergunta, acceptedAnswer: { "@type": "Answer", text: f.resposta } })) }] : []),
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }} />;
}

/** As telas são desenhadas pelo layout raiz. Aqui o servidor só confere quem pode abrir o endereço. */
export default async function Page({ params, searchParams }: Props) {
  const caminho = await caminhoDe(params);
  const link = doLinkPublico(caminho);
  if (link?.tipo === "bio") {
    const o = (await searchParams).o;
    await contarCliqueDaBio(link.slug, typeof o === "string" ? o : null);
    return null;
  }
  if (link?.tipo === "blog" && link.tela === "artigo") return <DadosDoArtigo slug={link.valor} />;
  if (rotaPublica(`/${caminho}`)) return null;
  const eu = await usuarioAtual();
  const destino = destinoPorPapel(`/${caminho}`, eu?.papel ?? null, eu?.ativo ?? false);
  if (destino) redirect(destino);
  return null;
}
