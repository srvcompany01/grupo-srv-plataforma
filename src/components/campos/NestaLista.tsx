"use client";

/** Os campos que a lista tem, com o alcance de cada um: só a lista, a pasta, o espaço ou todos os espaços. */
import { useEffect, useState } from "react";
import { camposDaListaComLocalAcao, moverCampoDaListaAcao, type NivelDoCampo } from "@/acoes/campos-alcance";
import { Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { CATALOGO_CAMPOS } from "@/dominio/personalizacao";

type Dados = NonNullable<Awaited<ReturnType<typeof camposDaListaComLocalAcao>>>;

export function NestaLista({ listaId, filtro, antes }: { listaId: string; filtro: (nome: string) => boolean; antes: () => Promise<void> }) {
  const toast = useToast();
  const [dados, setDados] = useState<Dados | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [gravando, setGravando] = useState(false);
  useEffect(() => {
    let vivo = true;
    // Um campo recém-criado pode ainda estar a caminho do banco.
    antes().then(() => camposDaListaComLocalAcao(listaId)).then((d) => { if (vivo) { setDados(d); setFalhou(!d); } }, () => { if (vivo) setFalhou(true); });
    return () => { vivo = false; };
  }, [listaId, antes]);
  const mover = async (campoId: string, nivel: NivelDoCampo) => {
    setGravando(true);
    const r = await moverCampoDaListaAcao(campoId, listaId, nivel);
    if (r?.erro) { toast(r.erro); setGravando(false); return; }
    toast(r?.ok ?? "Local do campo atualizado.");
    // A interface carrega os campos de cada lista ao abrir: recarregar mostra o novo alcance em todas.
    await antes();
    window.location.reload();
  };
  if (falhou) return <p className="text-muted">Não foi possível carregar os campos desta lista.</p>;
  if (!dados) return <p className="text-muted">Carregando…</p>;
  const campos = dados.campos.filter((c) => filtro(c.nome));
  if (!campos.length) return <p className="text-muted">Nenhum campo nesta lista.</p>;
  return (
    <ul aria-label="Campos desta lista" className="flex flex-col gap-2">
      {campos.map((c) => (
        <li key={c.id} className="rounded-lg border border-line p-2">
          <p className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-medium">{c.nome}</span><span className="text-xs text-faint">{CATALOGO_CAMPOS.find((x) => x.tipo === c.tipo)?.nome}</span></p>
          <Select aria-label={`Onde o campo ${c.nome} aparece`} value={c.nivel} disabled={!dados.podeMudar || gravando} onChange={(e) => void mover(c.id, e.target.value as NivelDoCampo)}>
            <option value="lista">Nesta lista</option>
            {dados.pasta ? <option value="pasta">Em toda a pasta {dados.pasta}</option> : null}
            {dados.espaco ? <option value="espaco">Em todo o espaço {dados.espaco}</option> : null}
            <option value="todos">Em todos os espaços</option>
          </Select>
        </li>
      ))}
      {dados.podeMudar ? null : <li className="text-xs text-muted">Só um administrador muda o alcance dos campos.</li>}
    </ul>
  );
}
