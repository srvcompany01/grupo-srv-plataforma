"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, NoPermission } from "@/components/ui/states";
import { rotaPublica } from "@/dominio/acesso";
import { doLinkPublico, doPortal, enderecoDaPagina, noEnderecoDoCliente, paginaDoEndereco } from "@/dominio/enderecos";
import { abrirPortal } from "@/lib/dados-portal";
import { carregar } from "@/lib/dados-gerais";
import { abrirLink, caminhoInterno, enderecoDoBlog } from "@/lib/dados-publicos";
import { EXTERNAL } from "@/screens/registry";
import { Confirmar } from "./confirmar";

/** Só para comparar as telas com o desenho original: mostra os dados de exemplo no lugar dos reais. */
const EXEMPLO = process.env.NEXT_PUBLIC_DADOS_EXEMPLO === "1";
const LOGIN = ["login", "entrar"];
const ehExterna = (path: string) => EXTERNAL.some((x) => path === x.id || path.startsWith(x.id + "~"));

const Moldura = ({ children }: { children: React.ReactNode }) => <main className="p-3 md:p-5"><div className="max-w-4xl rounded-xl border border-line bg-surface">{children}</div></main>;

/** As telas só aparecem depois que chegam os dados que quem abriu pode ver. As públicas não carregam nada. */
export function Client({ dominioDaBio, children }: { dominioDaBio?: string; children: React.ReactNode }) {
  const pathname = caminhoInterno(usePathname(), dominioDaBio);
  const router = useRouter();
  const path = decodeURIComponent(pathname.replace(/^\//, "")) || "entrada";
  const link = doPortal(path);
  const publico = EXEMPLO ? null : doLinkPublico(path);
  // De onde vêm os dados desta tela: do link do cliente, da conta de quem entrou ou de lugar nenhum.
  const origem = EXEMPLO ? null : link ? `cliente/${link.slug}` : publico ? `publico/${path}` : rotaPublica(`/${path}`) ? null : "conta";
  const [carga, setCarga] = useState<{ origem: string | null; estado: "pronto" | "erro" | "negado"; tela?: string }>({ origem: null, estado: "pronto" });
  // Telas que são páginas do servidor: o conteúdo vem pronto em `children` e entra no meio da casca.
  const pagina = EXEMPLO ? null : paginaDoEndereco(path);
  const tela = link?.tela ?? (publico && carga.tela) ?? pagina ?? path;
  const slug = link?.slug;
  const go = useCallback((p: string) => {
    const blog = enderecoDoBlog(p);
    if (blog) window.location.assign(blog);
    else router.push(noEnderecoDoCliente(slug, p) ?? (EXEMPLO ? null : enderecoDaPagina(p)) ?? (p === "entrada" ? "/" : `/${p}`));
  }, [router, slug]);

  // Outra pessoa pode entrar nesta mesma aba: nada do que foi carregado antes pode sobrar.
  const trocou = carga.origem !== null && carga.estado === "pronto" && (LOGIN.includes(path) || (origem !== null && origem !== carga.origem));
  useEffect(() => { if (trocou) window.location.reload(); }, [trocou]);

  const esperando = origem !== null && carga.origem !== origem;
  const portal = tela.split("~")[0].startsWith("portal");
  useEffect(() => {
    if (!esperando || trocou) return;
    let vivo = true;
    const fim = (estado: "pronto" | "erro" | "negado", tela?: string) => { if (vivo) setCarga({ origem, estado, tela }); };
    const aberto = doLinkPublico(path);
    if (aberto) { abrirLink(aberto).then((t) => fim(t ? "pronto" : "negado", t ?? undefined), (e) => { console.error(e); fim("erro"); }); return () => { vivo = false; }; }
    (slug || portal ? abrirPortal(slug ?? null) : carregar().then(() => true)).then((ok) => fim(ok ? "pronto" : "negado"), (e) => { console.error(e); fim("erro"); });
    return () => { vivo = false; };
  }, [esperando, trocou, origem, slug, portal, path]);

  // O que o servidor manda para os outros endereços (dados do artigo para buscadores) sai sempre.
  const com = (tela: React.ReactNode) => <>{tela}{pagina ? null : children}</>;
  if (path === "auth/confirmar") return com(<Moldura><Confirmar /></Moldura>);
  if (trocou || esperando) return com(<Moldura><LoadingRows rows={8} /></Moldura>);
  if (origem && carga.estado === "erro") return com(<Moldura><ErrorState onRetry={() => setCarga({ origem: null, estado: "pronto" })} /></Moldura>);
  // Endereço público que a interface não tem: nunca cair nas telas da equipe com dados de exemplo.
  if ((origem && carga.estado === "negado") || (origem === null && !EXEMPLO && !ehExterna(tela))) return com(<Moldura><NoPermission text="Este link não está disponível para você." action={<Button onClick={() => router.push("/entrar")}>Ir para o login</Button>} /></Moldura>);
  return com(<AppShell key={carga.origem ?? "publica"} path={tela} go={go} pagina={pagina ? children : null} />);
}
