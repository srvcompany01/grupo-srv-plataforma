"use client";

import { useCallback, useEffect, useState } from "react";
import { documentosDaListaAcao } from "@/acoes/documentos";
import { ConfirmarProvider } from "@/componentes/ConfirmarProvider";
import { VisaoDocumentos } from "@/componentes/documentos/VisaoDocumentos";
import { Toaster } from "@/componentes/ui/sonner";
import { ErrorState, LoadingRows } from "@/components/ui/states";

type Dados = NonNullable<Awaited<ReturnType<typeof documentosDaListaAcao>>>;

/** Visualização "Documentos" de uma lista, com os documentos reais (a mesma da tela Documentos). */
export function DocumentosDaLista({ listaId }: { listaId: string }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [falhou, setFalhou] = useState(false);
  const buscar = useCallback(() => {
    documentosDaListaAcao(listaId).then((d) => { setDados(d); setFalhou(!d); }, (e) => { console.error(e); setFalhou(true); });
  }, [listaId]);
  useEffect(() => { buscar(); }, [buscar]);
  if (falhou) return <ErrorState onRetry={buscar} />;
  if (!dados) return <LoadingRows rows={4} />;
  return (
    <ConfirmarProvider>
      <div className="tela-antiga">
        <VisaoDocumentos listaId={listaId} docs={dados.docs} candidatos={dados.candidatos} clientes={dados.clientes} clienteDaLista={null} aoMudar={buscar} />
      </div>
      <Toaster position="bottom-right" />
    </ConfirmarProvider>
  );
}
