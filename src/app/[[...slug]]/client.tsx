"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, NoPermission } from "@/components/ui/states";
import { rotaPublica } from "@/dominio/acesso";
import { doPortal, noEnderecoDoCliente } from "@/dominio/enderecos";
import { abrirPortal } from "@/lib/dados-portal";
import { carregar } from "@/lib/dados-gerais";
import { EXTERNAL } from "@/screens/registry";
import { Confirmar } from "./confirmar";

/** Só para comparar as telas com o desenho original: mostra os dados de exemplo no lugar dos reais. */
const EXEMPLO = process.env.NEXT_PUBLIC_DADOS_EXEMPLO === "1";
const LOGIN = ["login", "entrar"];
const ehExterna = (path: string) => EXTERNAL.some((x) => path === x.id || path.startsWith(x.id + "~"));

const Moldura = ({ children }: { children: React.ReactNode }) => <main className="p-3 md:p-5"><div className="max-w-4xl rounded-xl border border-line bg-surface">{children}</div></main>;

/** As telas só aparecem depois que chegam os dados que quem abriu pode ver. As públicas não carregam nada. */
export function Client() {
  const pathname = usePathname();
  const router = useRouter();
  const path = decodeURIComponent(pathname.replace(/^\//, "")) || "home";
  const link = doPortal(path);
  // De onde vêm os dados desta tela: do link do cliente, da conta de quem entrou ou de lugar nenhum.
  const origem = EXEMPLO ? null : link ? `cliente/${link.slug}` : rotaPublica(`/${path}`) ? null : "conta";
  const [carga, setCarga] = useState<{ origem: string | null; estado: "pronto" | "erro" | "negado" }>({ origem: null, estado: "pronto" });
  const tela = link?.tela ?? path;
  const slug = link?.slug;
  const go = useCallback((p: string) => router.push(noEnderecoDoCliente(slug, p) ?? (p === "home" ? "/" : `/${p}`)), [router, slug]);

  // Outra pessoa pode entrar nesta mesma aba: nada do que foi carregado antes pode sobrar.
  const trocou = carga.origem !== null && carga.estado === "pronto" && (LOGIN.includes(path) || (origem !== null && origem !== carga.origem));
  useEffect(() => { if (trocou) window.location.reload(); }, [trocou]);

  const esperando = origem !== null && carga.origem !== origem;
  const portal = tela.split("~")[0].startsWith("portal");
  useEffect(() => {
    if (!esperando || trocou) return;
    let vivo = true;
    const fim = (estado: "pronto" | "erro" | "negado") => { if (vivo) setCarga({ origem, estado }); };
    (slug || portal ? abrirPortal(slug ?? null) : carregar().then(() => true)).then((ok) => fim(ok ? "pronto" : "negado"), (e) => { console.error(e); fim("erro"); });
    return () => { vivo = false; };
  }, [esperando, trocou, origem, slug, portal]);

  if (path === "auth/confirmar") return <Moldura><Confirmar /></Moldura>;
  if (trocou || esperando) return <Moldura><LoadingRows rows={8} /></Moldura>;
  if (origem && carga.estado === "erro") return <Moldura><ErrorState onRetry={() => setCarga({ origem: null, estado: "pronto" })} /></Moldura>;
  // Endereço público que a interface não tem: nunca cair nas telas da equipe com dados de exemplo.
  if ((origem && carga.estado === "negado") || (origem === null && !EXEMPLO && !ehExterna(tela))) return <Moldura><NoPermission text="Este link não está disponível para você." action={<Button onClick={() => router.push("/entrar")}>Ir para o login</Button>} /></Moldura>;
  return <AppShell key={carga.origem ?? "publica"} path={tela} go={go} />;
}
