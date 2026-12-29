"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { statusDaListaAcao } from "@/acoes/tarefas";
import { ConfirmarProvider } from "@/componentes/ConfirmarProvider";
import { EditorStatus } from "@/componentes/tarefas/EditorStatus";
import { Toaster } from "@/componentes/ui/sonner";
import { Dialog } from "@/components/ui/dialog";

type Dados = NonNullable<Awaited<ReturnType<typeof statusDaListaAcao>>>;

/** "Configurar status" com os status reais da lista (a mesma janela de antes, que grava no banco). */
export function StatusDaLista({ listaId, onClose }: { listaId: string; onClose: () => void }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [versao, setVersao] = useState(0);
  const mudou = useRef(false);
  const buscar = useCallback(() => {
    statusDaListaAcao(listaId).then((s) => { if (s) { setDados(s); setVersao((v) => v + 1); } else onClose(); }, (e) => { console.error(e); onClose(); });
  }, [listaId, onClose]);
  useEffect(() => { buscar(); }, [listaId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!dados) return null;
  // Sem permissão, remover um status moveria as tarefas e falharia depois: nem abre a edição.
  if (!dados.podeGerir) return <Dialog open onClose={onClose} title="Status das tarefas"><p className="text-muted">Só o gestor do espaço ou um administrador muda os status desta lista.</p></Dialog>;
  return (
    <ConfirmarProvider>
      {/* Ao fechar depois de mudar, a página recarrega para as tarefas aparecerem nos status novos. */}
      <EditorStatus key={versao} listaId={listaId} status={dados.status} aoMudar={() => { mudou.current = true; buscar(); }} aoFechar={() => { if (mudou.current) window.location.reload(); else onClose(); }} />
      <Toaster position="bottom-right" />
    </ConfirmarProvider>
  );
}
