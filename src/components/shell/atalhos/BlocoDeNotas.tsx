"use client";

/** Notas pessoais, abertas por cima de qualquer tela. */
import { ArrowLeft, ClipboardPlus, Plus, Search, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { carregarNotas, notas, salvarNotas } from "@/lib/atalhos";
import { extrasOk, quando } from "@/lib/dados-reais";
import { useVersion } from "@/lib/store";
import { Button, IconButton } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/field";
import { LoadingRows } from "@/components/ui/states";

export function BlocoDeNotas({ fechar }: { fechar: () => void }) {
  useVersion();
  const lista = notas();
  const [aberta, setAberta] = useState<string | null>(null);
  const [busca, setBusca] = useState<string | null>(null);
  const [excluir, setExcluir] = useState(false);
  useEffect(() => { void carregarNotas(); }, []);
  const nota = lista?.find((n) => n.id === aberta);
  const criar = () => {
    const n = { id: crypto.randomUUID(), titulo: "", texto: "", em: new Date().toISOString() };
    salvarNotas([n, ...(notas() ?? [])]);
    setAberta(n.id); setBusca(null); setExcluir(false);
  };
  const mudar = (parte: { titulo?: string; texto?: string }) => salvarNotas((notas() ?? []).map((n) => (n.id === aberta ? { ...n, ...parte, em: new Date().toISOString() } : n)));
  const mostradas = (lista ?? []).filter((n) => !busca || `${n.titulo} ${n.texto}`.toLowerCase().includes(busca.toLowerCase()));
  return (
    <section aria-label="Bloco de notas" onKeyDown={(e) => { if (e.key === "Escape") fechar(); }}
      className="no-print fixed right-2 top-14 z-40 flex h-[min(34rem,calc(100dvh-4.5rem))] w-[min(26rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-xl border border-line bg-raised shadow-pop">
      <header className="flex shrink-0 items-center gap-1 bg-warn-bg py-1.5 pl-3 pr-1.5">
        {nota ? <IconButton icon={ArrowLeft} label="Voltar às notas" onClick={() => { setAberta(null); setExcluir(false); }} /> : null}
        <h2 className="min-w-0 flex-1 truncate font-semibold">Bloco de notas</h2>
        {nota ? <IconButton icon={Trash2} label="Excluir esta nota" onClick={() => setExcluir(true)} /> : <IconButton icon={Search} label="Buscar nas notas" active={busca !== null} onClick={() => setBusca(busca === null ? "" : null)} />}
        <IconButton icon={Plus} label="Nova nota" onClick={criar} />
        <IconButton icon={X} label="Fechar bloco de notas" onClick={fechar} />
      </header>
      {extrasOk() ? null : <p role="note" className="shrink-0 border-b border-line px-3 py-1.5 text-xs text-warn">O banco ainda não foi atualizado: as notas ficam só neste navegador.</p>}
      {lista === null ? <LoadingRows rows={4} /> : nota ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
          {excluir ? <div role="alert" className="flex items-center gap-2 rounded-lg bg-bad-bg px-2 py-1.5"><span className="min-w-0 flex-1">Excluir esta nota? Não dá para desfazer.</span><Button size="sm" variant="danger" onClick={() => { salvarNotas((notas() ?? []).filter((n) => n.id !== aberta)); setAberta(null); setExcluir(false); }}>Excluir</Button><Button size="sm" onClick={() => setExcluir(false)}>Manter</Button></div> : null}
          <input aria-label="Título da nota" placeholder="Título" autoFocus maxLength={200} className="w-full border-0 bg-transparent text-base font-semibold outline-none placeholder:text-faint" value={nota.titulo} onChange={(e) => mudar({ titulo: e.target.value })} />
          <textarea aria-label="Texto da nota" placeholder="Escreva aqui. Salva sozinho." maxLength={20000} className="min-h-0 flex-1 resize-none border-0 bg-transparent outline-none placeholder:text-faint" value={nota.texto} onChange={(e) => mudar({ texto: e.target.value })} />
        </div>
      ) : !lista.length ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <ClipboardPlus size={56} aria-hidden className="text-faint" />
          <p className="text-lg font-semibold">Crie notas pessoais</p>
          <p className="text-muted">Guarde pensamentos e ideias e abra de qualquer tela. Só você vê.</p>
          <Button variant="primary" onClick={criar}>Criar uma nota</Button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {busca !== null ? <div className="p-2"><SearchInput aria-label="Buscar nas notas" autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} /></div> : null}
          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {mostradas.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => setAberta(n.id)} className="block w-full px-3 py-2 text-left hover:bg-hover">
                  <span className="block truncate font-medium">{n.titulo || n.texto.split("\n")[0] || "Nota sem título"}</span>
                  <span className="block truncate text-xs text-muted">{quando(n.em)} · {n.texto.slice(0, 90) || "Vazia"}</span>
                </button>
              </li>
            ))}
            {!mostradas.length ? <li className="p-3 text-muted">Nenhuma nota encontrada.</li> : null}
          </ul>
        </div>
      )}
    </section>
  );
}
