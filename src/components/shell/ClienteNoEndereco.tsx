"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/** Nas páginas do servidor o cliente mora no endereço (?cliente=): aqui ele acompanha a caixa seletora do topo. */
export function ClienteNoEndereco({ client, setClient, paginaEscolhe }: { client: string; setClient: (id: string) => void; paginaEscolhe: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const doEndereco = search.get("cliente") ?? "all";
  const visto = useRef<string | null>(null);
  useEffect(() => {
    const abrindo = visto.current === null;
    // Ao abrir a tela, vale o cliente já escolhido. Depois, vale o que mudou por último.
    // Só a página com caixa própria pode voltar para "todos" tirando o cliente do endereço.
    const enderecoMudou = !abrindo && doEndereco !== visto.current && (paginaEscolhe || doEndereco !== "all");
    if (enderecoMudou || (abrindo && doEndereco !== "all")) { visto.current = doEndereco; if (doEndereco !== client) setClient(doEndereco); return; }
    visto.current = client;
    if (client === doEndereco) return;
    const q = new URLSearchParams(search);
    if (client === "all") q.delete("cliente"); else q.set("cliente", client);
    router.replace(q.size ? `${pathname}?${q}` : pathname);
  }, [doEndereco, client]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
