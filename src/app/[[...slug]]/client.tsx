"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { ErrorState, LoadingRows } from "@/components/ui/states";
import { carregar } from "@/lib/dados-gerais";
import { real } from "@/lib/dados-reais";
import { EXTERNAL } from "@/screens/registry";

/** Só para comparar as telas com o desenho original: mostra os dados de exemplo no lugar dos reais. */
const EXEMPLO = process.env.NEXT_PUBLIC_DADOS_EXEMPLO === "1";
const LOGIN = ["login", "entrar"];

/** As telas da equipe só aparecem depois que os dados de quem entrou chegam. */
function ComDados({ path, go }: { path: string; go: (path: string) => void }) {
  const [estado, setEstado] = useState<"esperando" | "pronto" | "erro">(() => (EXEMPLO || real() ? "pronto" : "esperando"));
  useEffect(() => {
    if (estado !== "esperando") return;
    let vivo = true;
    carregar().then(() => vivo && setEstado("pronto"), (e) => { console.error(e); if (vivo) setEstado("erro"); });
    return () => { vivo = false; };
  }, [estado]);
  if (estado === "pronto") return <AppShell path={path} go={go} />;
  return <main className="p-3 md:p-5"><div className="max-w-4xl rounded-xl border border-line bg-surface">{estado === "erro" ? <ErrorState onRetry={() => setEstado("esperando")} /> : <LoadingRows rows={8} />}</div></main>;
}

export function Client() {
  const pathname = usePathname();
  const router = useRouter();
  const path = decodeURIComponent(pathname.replace(/^\//, "")) || "home";
  const go = useCallback((p: string) => router.push(p === "home" ? "/" : `/${p}`), [router]);
  // Outra pessoa pode entrar nesta mesma aba: nada do que foi carregado antes pode sobrar.
  const trocouDePessoa = LOGIN.includes(path);
  useEffect(() => { if (trocouDePessoa && real()) window.location.reload(); }, [trocouDePessoa]);
  const externa = EXTERNAL.some((x) => path === x.id || path.startsWith(x.id + "~"));
  return externa ? <AppShell key="externa" path={path} go={go} /> : <ComDados key="interna" path={path} go={go} />;
}
