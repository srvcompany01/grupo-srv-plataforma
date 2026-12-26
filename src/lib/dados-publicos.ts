"use client";

/**
 * Páginas abertas por link, sem login: bio, formulário, blog e autorização do Claude. Só roda no navegador (veja dados-reais.ts).
 * Aqui só entra o que a própria página mostra: os exemplos saem da memória e nenhum dado da equipe é carregado.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { enviarFormularioAcao, salvarEtapaFormularioAcao } from "@/acoes/f/token";
import { decidirAcao } from "@/acoes/oauth/autorizar";
import { carregarAutorizacao, carregarBio, carregarBlog, carregarFormulario, carregarRelatorio } from "@/acoes/interface-publica";
import { caminhoInternoDaBio, hostEhDaBio, origemDaBio } from "@/dominio/bio";
import { SITE_PUBLICO, type LinkPublico } from "@/dominio/enderecos";
import { dataDeHoje } from "@/dominio/filtros";
import { destinoWhatsappFormulario, leadQualificado, perguntasVisiveis, validarResposta } from "@/dominio/formularios";
import { dataEHoraEmBelem } from "@/dominio/prazo";
import type { ArtigoPublico, BioPublica, FormularioPublico } from "@/servicos/interface-publica";
import { ARTICLES } from "@/screens/gestao";
import type { BioPage } from "./bio";
import type { Block, FormDoc } from "./forms";
import { CLIENTS, definirHoje, SUBTASKS, TASKS } from "./example";
import { formularioDe, respostasDe, valorDe, type FimFormulario } from "./formulario-real";
import { abrirRelatorio, relatorioAberto } from "./dados-relatorio";
import { definirEu } from "./profile";
import { eventoFunil, registrarConversao, utmDaUrl } from "./rastreio-formulario";
import { definir } from "./store";

const trocar = <T,>(alvo: T[], novos: T[]) => { alvo.length = 0; for (const x of novos) alvo.push(x); };
const COR = "#a3174f";

let bio: { slug: string; dados: BioPublica } | null = null;
let formulario: { token: string; dados: FormularioPublico } | null = null;
let blog: ArtigoPublico[] | null = null;
let autorizacao: { pedido: Record<string, string> } | null = null;

/** Página aberta por link: o título da aba é o que o servidor já pôs (nome do cliente, título do artigo). */
export const linkAberto = () => !!(bio ?? formulario ?? blog ?? autorizacao ?? relatorioAberto());

/** Endereço do navegador → endereço interno. No domínio da bio e no site, alguns endereços são mais curtos. */
export function caminhoInterno(pathname: string, dominioDaBio: string | undefined): string {
  if (typeof window === "undefined") return pathname;
  if (hostEhDaBio(window.location.hostname, dominioDaBio)) return caminhoInternoDaBio(pathname) ?? pathname;
  return window.location.hostname === SITE_PUBLICO && pathname.replace(/\/$/, "") === "/blog" ? "/blog-publico" : pathname;
}

/** Carrega a página do link e devolve a tela que a mostra. null = o link não vale. */
export async function abrirLink(link: LinkPublico): Promise<string | null> {
  const limpar = () => { definirHoje(dataDeHoje(new Date())); trocar(CLIENTS, []); trocar(TASKS, []); trocar(SUBTASKS, []); trocar(ARTICLES, []); definir("formularios", []); };
  if (link.tipo === "bio") {
    const d = await carregarBio(link.slug);
    if (!d) return null;
    limpar();
    bio = { slug: link.slug, dados: d };
    trocar(CLIENTS, [{ id: link.slug, name: d.nome, color: COR, segment: "", contact: "", since: "", plan: 0 }]);
    definir(`bio:${link.slug}`, {
      links: [...(d.temWhatsapp ? [{ title: d.botao, url: "" }] : []), ...d.links.map((l) => ({ title: l.rotulo, url: l.id }))],
      questions: d.perguntas.map((p) => ({ text: p.pergunta, options: p.opcoes.join("\n") })), final: "", phone: "",
    } satisfies BioPage);
    definir(`quiz:${link.slug}`, []);
    return `link/bio~${link.slug}`;
  }
  if (link.tipo === "formulario") {
    const d = await carregarFormulario(link.token, link.slug);
    if (!d) return null;
    limpar();
    formulario = { token: link.token, dados: d };
    if (d.cliente) trocar(CLIENTS, [{ id: "cliente", name: d.cliente.nome, color: d.cliente.cor || COR, segment: "", contact: "", since: "", plan: 0 }]);
    definir("formularios", [formularioDe(link.token, d, { client: d.cliente ? "cliente" : "" })]);
    definir(`respostas:${link.token}`, []);
    return `link/formulario~${link.token}`;
  }
  if (link.tipo === "relatorio") {
    const d = await carregarRelatorio(link.token);
    if (!d) return null;
    limpar();
    abrirRelatorio(d);
    trocar(CLIENTS, [{ id: link.token, name: d.cliente, color: COR, segment: "", contact: "", since: "", plan: 0 }]);
    return `link/relatorio~${link.token}`;
  }
  if (link.tipo === "autorizar") {
    const pedido = Object.fromEntries(new URLSearchParams(window.location.search));
    const d = await carregarAutorizacao(pedido);
    if (d === "entrar") { window.location.replace(`/oauth/entrar?voltar=${encodeURIComponent(window.location.pathname + window.location.search)}`); return new Promise(() => {}); }
    if (!d) return null;
    limpar();
    autorizacao = { pedido };
    definirEu({ name: d.nome, email: "", phone: "", photo: "" });
    return "autorizar-claude";
  }
  const lista = await carregarBlog(link.tela === "artigo" ? link.valor : undefined);
  if (!lista) return null;
  limpar();
  blog = lista;
  trocar(ARTICLES, lista.map((a) => ({ id: a.slug, title: a.titulo, slug: a.slug, author: a.autor?.nome ?? "Grupo SRV", category: a.categoria?.nome ?? "Blog", client: "", status: "Publicado", date: dataEHoraEmBelem(a.publicadoEm).data, excerpt: a.resumo, body: a.html, cover: a.capa ?? undefined })));
  if (link.tela === "inicio") return "blog-publico";
  if (link.tela === "busca") return `blog-publico-busca~${link.valor || new URLSearchParams(window.location.search).get("q") || ""}`;
  if (link.tela === "artigo") return `blog-publico-artigo~${link.valor}`;
  const nome = lista.map((a) => (link.tela === "autor" ? a.autor : a.categoria)).find((x) => x && (x.slug === link.valor || x.nome === link.valor))?.nome;
  return nome ? `blog-publico-${link.tela}~${nome}` : null;
}

/** Tela do blog → endereço público dela. null = a tela não é do blog aberto por link. */
export function enderecoDoBlog(tela: string): string | null {
  if (!blog || !tela.startsWith("blog-publico")) return null;
  const at = tela.indexOf("~");
  const nome = at < 0 ? tela : tela.slice(0, at), valor = at < 0 ? "" : tela.slice(at + 1);
  if (nome === "blog-publico") return window.location.hostname === SITE_PUBLICO ? "/blog" : "/blog-publico";
  if (nome === "blog-publico-busca") return `/blog/busca?q=${encodeURIComponent(valor)}`;
  if (nome === "blog-publico-artigo") return `/blog/${encodeURIComponent(valor)}`;
  const area = nome === "blog-publico-autor" ? "autor" : "categoria";
  const slug = blog.map((a) => (area === "autor" ? a.autor : a.categoria)).find((x) => x?.nome === valor)?.slug;
  return slug ? `/blog/${area}/${slug}` : null;
}

/* ---------- Página da bio ---------- */
const enviarAviso = (url: string, corpo?: string) => { if (!navigator.sendBeacon?.(url, corpo)) void fetch(url, { method: "POST", body: corpo, keepalive: true }).catch(() => undefined); };

/** Ligações reais da página da bio aberta por link. null = página de exemplo. */
export function useBioPublica(aviso: (m: string) => void) {
  const [pronto, setPronto] = useState<{ url: string; mensagem: string } | null>(null);
  const base = () => window.location.pathname.replace(/\/$/, "");
  const origem = () => origemDaBio(new URLSearchParams(window.location.search).get("o"));
  useEffect(() => { if (bio) enviarAviso(`${base()}/v?o=${encodeURIComponent(origem())}`); }, []);
  if (!bio) return null;
  const { dados } = bio;
  const concluir = async (respostas: string[]) => {
    try {
      const r = await fetch(`${base()}/quiz`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "concluir", escolhas: respostas.map((v, i) => dados.perguntas[i]?.opcoes.indexOf(v) ?? -1), origem: origem() }) });
      const d = r.status === 204 ? null : ((await r.json()) as { url?: string; erro?: string });
      if (!d?.url) { aviso(d?.erro ?? "Não foi possível abrir o WhatsApp agora."); return null; }
      const feito = { url: d.url, mensagem: new URL(d.url).searchParams.get("text") ?? "" };
      setPronto(feito);
      return feito;
    } catch { aviso("Sem conexão. Tente de novo."); return null; }
  };
  return {
    mensagem: pronto?.mensagem,
    /** Toque em um botão. Devolve falso quando o botão abre as perguntas. */
    tocar(i: number): boolean {
      const whats = dados.temWhatsapp && i === 0;
      if (!whats) { const l = dados.links[i - (dados.temWhatsapp ? 1 : 0)]; if (l) window.location.assign(`${base()}/ir/${l.id}`); return true; }
      setPronto(null);
      enviarAviso(`${base()}/quiz`, JSON.stringify({ acao: "iniciar" }));
      if (dados.perguntas.length) return false;
      void concluir([]).then((d) => { if (d) window.location.assign(d.url); });
      return true;
    },
    concluir,
    async abrirWhatsapp(respostas: string[]) { const d = pronto ?? (await concluir(respostas)); if (d) window.location.assign(d.url); },
  };
}

/* ---------- Formulário ---------- */
const cookie = (n: string) => document.cookie.split("; ").find((c) => c.startsWith(`${n}=`))?.slice(n.length + 1);

/** Ligações reais do formulário aberto por link. null = formulário de exemplo ou prévia da equipe. */
export function useFormularioPublico(form: FormDoc, aviso: (m: string) => void) {
  const f = formulario?.token === form.id ? formulario : null;
  const [valores, setValores] = useState<Record<string, string>>({});
  const [fim, setFim] = useState<FimFormulario | null>(null);
  const [enviado, setEnviado] = useState(false);
  const sessao = useRef("");
  const comecou = useRef(false);
  const respostas = useMemo(() => (f ? respostasDe(f.dados.campos, valores) : {}), [f, valores]);
  useEffect(() => {
    if (!f || enviado || !Object.keys(respostas).length) return;
    const { config, nome, campos } = f.dados;
    if (config.eventosFunil && !comecou.current) { comecou.current = true; eventoFunil(config, nome, "primeiro_campo"); }
    if (!config.salvarPorEtapa) return;
    const espera = setTimeout(() => {
      sessao.current ||= crypto.randomUUID();
      void salvarEtapaFormularioAcao(f.token, sessao.current, respostas, Object.keys(respostas).length ? perguntasVisiveis(campos, respostas).findLastIndex((c) => respostas[c.key] !== undefined) : 0, utmDaUrl()).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(espera);
  }, [f, respostas, enviado]);
  const desenho = useMemo(() => (f ? formularioDe(f.token, f.dados, { client: form.client }, valores, fim) : form), [f, form, valores, fim]);
  if (!f) return null;
  const { config, nome, campos } = f.dados;
  const enviar = async (v: Record<string, string>): Promise<boolean> => {
    const r = respostasDe(campos, v);
    const visiveis = perguntasVisiveis(campos, r);
    const falha = visiveis.map((c) => validarResposta(c, r[c.key])).find(Boolean);
    if (falha) { aviso(falha); return false; }
    const fd = new FormData();
    for (const c of visiveis) {
      const valor = r[c.key];
      if (c.tipo === "statement" || valor === undefined) continue;
      if (Array.isArray(valor)) valor.forEach((x) => fd.append(c.key, x));
      else fd.set(c.key, typeof valor === "boolean" ? (valor ? "on" : "off") : String(valor));
    }
    fd.set("website", "");
    if (sessao.current) fd.set("__sessao", sessao.current);
    const utm = utmDaUrl();
    if (config.capturarUtm) for (const [k, x] of Object.entries(utm)) fd.set(`__${k}`, x);
    const eventId = crypto.randomUUID();
    fd.set("__event_id", eventId);
    fd.set("__url", window.location.href.slice(0, 500));
    const fbp = cookie("_fbp"), fbc = cookie("_fbc") ?? (utm.fbclid ? `fb.1.${Date.now()}.${utm.fbclid}` : undefined);
    if (fbp) fd.set("__fbp", fbp);
    if (fbc) fd.set("__fbc", fbc);
    try {
      const x = await enviarFormularioAcao(f.token, fd);
      if ("erro" in x) { aviso(x.erro); return false; }
      const texto = config.botaoFinal.trim();
      const whats = x.whatsapp ? destinoWhatsappFormulario(x.whatsapp) : null;
      if (x.whatsapp) copiar.current = whats?.copiarAntes ? x.whatsapp.mensagem : "";
      setFim({
        titulo: x.regra?.titulo, texto: x.regra?.texto,
        botao: whats ? { texto: texto || "Enviar pelo WhatsApp", acao: "whatsapp", url: whats.url }
          : x.regra ? (x.regra.destino === "link" && x.regra.link ? { texto: texto || "Continuar", acao: "link", url: x.regra.link } : null)
          : config.destinoFinal === "link" && config.linkFinal && texto ? { texto, acao: "link", url: config.linkFinal } : null,
      });
      setEnviado(true);
      registrarConversao(config, nome, eventId, config.eventosFunil && leadQualificado(config, campos, r));
      return true;
    } catch (e) { console.error(e); aviso("Não foi possível enviar agora. Suas respostas foram mantidas; tente de novo."); return false; }
  };
  return {
    form: desenho, config, enviar, aoResponder: setValores,
    valido: (b: Block, v: string) => { const c = campos.find((x) => x.key === b.id); return !c || !validarResposta(c, valorDe(c, v)); },
    async abrir(b: Block) {
      if (!b.url) return;
      if (b.action === "whatsapp" && copiar.current) {
        try { await navigator.clipboard.writeText(copiar.current); aviso("Mensagem copiada. Cole na conversa do WhatsApp."); } catch { aviso("Escreva ou cole suas respostas na conversa do WhatsApp."); }
      }
      window.location.assign(b.url);
    },
  };
}
/** Resumo longo demais para o endereço do WhatsApp: vai pela área de transferência. */
const copiar = { current: "" };

/* ---------- Autorização do Claude ---------- */
/** Resposta ao pedido de acesso. null = tela de exemplo. O servidor cuida do resto e volta para o app do Claude. */
export function decisaoClaude(): ((autorizar: boolean, escrever: boolean) => Promise<void>) | null {
  const a = autorizacao;
  if (!a) return null;
  return async (autorizar, escrever) => {
    const fd = new FormData();
    for (const k of ["client_id", "redirect_uri", "state", "code_challenge", "scope"]) fd.set(k, a.pedido[k] ?? "");
    fd.set("escopo", escrever ? "write" : "read");
    fd.set("decisao", autorizar ? "autorizar" : "cancelar");
    await decidirAcao(fd);
  };
}

/* ---------- Blog ---------- */
export const noBlogPublico = () => blog !== null;
export const bioDoAutor = (nome: string): string | null => (blog ? blog.find((a) => a.autor?.nome === nome)?.autor?.bio ?? "" : null);

export async function assinarBlog(email: string): Promise<string | null> {
  try {
    const r = await fetch("/api/blog/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: "", email, website: "", origem: window.location.pathname.slice(0, 80) }) });
    const d = (await r.json()) as { ok: boolean; erro?: string };
    return d.ok ? null : d.erro ?? "Não foi possível inscrever agora.";
  } catch { return "Não foi possível inscrever agora."; }
}

/** De onde veio a visita (só a categoria), pela UTM ou pelo site anterior. */
function origemDaVisita(): string {
  const utm = new URLSearchParams(window.location.search).get("utm_source")?.toLowerCase() ?? "";
  let ref = "";
  try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch { /* sem site anterior */ }
  const fonte = `${utm} ${ref}`;
  const achou = ([["chatgpt|openai", "chatgpt"], ["perplexity", "perplexity"], ["gemini|bard", "gemini"], ["copilot", "copilot"], ["google", "google"], ["bing", "bing"], ["instagram", "instagram"], ["facebook|fb\\.", "facebook"], ["linkedin|lnkd", "linkedin"], ["whatsapp|wa\\.me", "whatsapp"]] as const).find(([r]) => new RegExp(r).test(fonte));
  return achou ? achou[1] : !fonte.trim() || ref === window.location.hostname ? "direto" : "outro";
}

/** Medição do artigo: visita e origem, rolagem, leitura engajada e cliques. Vai junto ao sair da página. Nada de dado pessoal. */
export function useMedirLeitura(slug: string | undefined) {
  useEffect(() => {
    if (!blog || !slug) return;
    const fila = new Set<string>(["page_view", `origem:${origemDaVisita()}`]);
    const enviados = new Set<string>();
    const inicio = Date.now();
    let maior = 0;
    const enviar = () => {
      const novos = [...fila].filter((e) => !enviados.has(e));
      if (!novos.length) return;
      novos.forEach((e) => enviados.add(e));
      enviarAviso("/api/blog/eventos", JSON.stringify({ slug, eventos: novos }));
    };
    const rolar = () => {
      const r = document.querySelector("article")?.getBoundingClientRect();
      if (!r) return;
      maior = Math.max(maior, Math.min(1, Math.max(0, (window.innerHeight - r.top) / Math.max(1, r.height))));
      for (const p of [25, 50, 75, 90]) if (maior * 100 >= p) fila.add(`scroll_${p}`);
      if (maior >= 0.5 && Date.now() - inicio >= 30_000) fila.add("engaged_view");
    };
    const clicar = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a")?.getAttribute("href")?.startsWith("/blog/")) { fila.add("internal_link_click"); enviar(); }
    };
    const sair = () => { if (document.visibilityState === "hidden") { rolar(); enviar(); } };
    enviar();
    window.addEventListener("scroll", rolar, { passive: true });
    document.addEventListener("click", clicar);
    document.addEventListener("visibilitychange", sair);
    window.addEventListener("pagehide", enviar);
    const relogio = setInterval(rolar, 10_000);
    return () => { window.removeEventListener("scroll", rolar); document.removeEventListener("click", clicar); document.removeEventListener("visibilitychange", sair); window.removeEventListener("pagehide", enviar); clearInterval(relogio); enviar(); };
  }, [slug]);
}
