"use client";

import { ArrowLeft, Moon, Sun } from "lucide-react";
import { useState, type ReactNode } from "react";
import { EmptyState, ErrorState, LoadingRows, NoPermission } from "@/components/ui/states";
import { useApp } from "@/components/shell/app-context";
import { real } from "@/lib/dados-reais";

export const EXTERNAL_LIST: [string, string][] = [
  ["entrar", "Login"], ["nova-senha", "Nova senha"], ["portal", "Portal: posts para aprovar"], ["portal-post", "Portal: post aberto"], ["portal-documentos", "Portal: documentos"],
  ["link/aprovacao", "Link: aprovação de post"], ["link/relatorio", "Link: relatório do cliente"], ["link/formulario", "Link: formulário"], ["link/bio", "Link: bio com quiz"], ["link/quiz", "Link: quiz do WhatsApp"],
  ["blog-publico", "Blog: início"], ["blog-publico-artigo", "Blog: artigo"], ["blog-publico-autor", "Blog: autor"], ["blog-publico-categoria", "Blog: categoria"], ["blog-publico-busca", "Blog: busca"],
  ["maquina-de-vendas", "Máquina de Vendas"], ["maquina-de-vendas-v2", "Máquina de Vendas V2"], ["calculadora-roi", "Calculadora de ROI"], ["sobre", "Sobre"], ["privacidade", "Privacidade"], ["exclusao-de-dados", "Exclusão de dados"], ["autorizar-claude", "Autorização de acesso do Claude"],
];

/** A faixa de troca de telas e de estados só existe na versão de demonstração. */
const EXEMPLO = process.env.NEXT_PUBLIC_DADOS_EXEMPLO === "1";

/* ---------- Moldura comum ---------- */
export function Frame({ screen, empty, denied = "Este link não está disponível para você.", children }: { screen: string; empty: string; denied?: string; children: ReactNode }) {
  const app = useApp();
  const [state, setState] = useState("normal");
  const dark = app.theme === "escuro";
  const control = "h-7 min-w-0 rounded-md border border-line bg-surface px-1 text-muted max-md:h-9";
  return (
    <div className="flex h-dvh flex-col overflow-y-auto bg-bg">
      {!EXEMPLO ? (real() && screen.startsWith("portal") ? <div className="no-print border-b border-line bg-subtle px-3 py-1.5 text-xs"><button type="button" onClick={() => app.navigate("home")} className="inline-flex items-center gap-1 rounded font-medium text-link max-md:min-h-9"><ArrowLeft size={13} aria-hidden />Voltar à plataforma</button></div> : null) : <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-dashed border-line-strong bg-subtle px-3 py-1.5 text-xs text-muted">
        <button type="button" onClick={() => app.navigate("home")} className="inline-flex items-center gap-1 rounded font-medium text-link max-md:min-h-9"><ArrowLeft size={13} aria-hidden />Voltar à plataforma</button>
        <label className="flex min-w-0 items-center gap-1.5">Tela externa<select value={screen} onChange={(e) => app.navigate(e.target.value)} className={control}>{EXTERNAL_LIST.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <label className="flex items-center gap-1.5">Estado<select value={state} onChange={(e) => setState(e.target.value)} className={control}><option value="normal">Normal</option><option value="carregando">Carregando</option><option value="vazio">Vazio</option><option value="erro">Erro</option><option value="permissao">Sem permissão</option></select></label>
        <button type="button" onClick={() => app.setTheme(dark ? "claro" : "escuro")} className="ml-auto inline-flex items-center gap-1 rounded max-md:min-h-9">{dark ? <Sun size={13} aria-hidden /> : <Moon size={13} aria-hidden />}{dark ? "Tema claro" : "Tema escuro"}</button>
      </div>}
      {state === "normal" ? children : (
        <main className="mx-auto w-full max-w-xl p-4">
          <div className="rounded-xl border border-line bg-surface">
            {state === "carregando" ? <LoadingRows rows={6} /> : state === "erro" ? <ErrorState onRetry={() => setState("normal")} /> : state === "vazio" ? <EmptyState title="Ainda não há nada aqui" text={empty} /> : <NoPermission text={denied} />}
          </div>
        </main>
      )}
    </div>
  );
}

