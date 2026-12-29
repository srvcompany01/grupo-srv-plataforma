"use client";

/** Onde o campo aparece: todos os espaços, ou espaços, pastas e listas escolhidos. */
import { Folder, List } from "lucide-react";
import { Checkbox } from "@/components/ui/field";
import { Segmented } from "@/components/ui/tabs";
import { cobre, listasDoAlcance, type Alcance } from "@/dominio/alcance";
import type { DadosGestaoCampos } from "@/servicos/campos-gestao";

export type Arvore = Pick<DadosGestaoCampos, "espacos" | "pastas" | "listas">;

export function SeletorDeLocais({ valor, mudar, arvore }: { valor: Alcance; mudar: (a: Alcance) => void; arvore: Arvore }) {
  const { espacos, pastas, listas } = arvore;
  const dl = new Map(listasDoAlcance(listas, espacos).map((l) => [l.id, l]));
  const com = (v: string[] | undefined, id: string, ligado: boolean) => (ligado ? [...(v ?? []).filter((x) => x !== id), id] : (v ?? []).filter((x) => x !== id));
  const acima = (espacoId: string | null) => { const ids: string[] = []; for (let e = espacoId; e && !ids.includes(e); e = espacos.find((x) => x.id === e)?.paiId ?? null) ids.push(e); return ids; };
  const espacoMarcado = (id: string | null) => acima(id).some((e) => valor.espacos?.includes(e));
  const marcarLista = (id: string, ligado: boolean) => {
    const lista = dl.get(id)!;
    const limpo: Alcance = { ...valor, listas: com(valor.listas, id, false), fora: com(valor.fora, id, false) };
    if (ligado) mudar(cobre(limpo, lista) ? limpo : { ...limpo, listas: com(limpo.listas, id, true) });
    else mudar(cobre(limpo, lista) ? { ...limpo, fora: com(limpo.fora, id, true) } : limpo);
  };
  const lista = (l: Arvore["listas"][number]) => (
    <li key={l.id} className="flex min-h-8 items-center gap-1.5 pl-5">
      <List size={13} aria-hidden className="text-faint" />
      <Checkbox label={l.nome} checked={cobre(valor, dl.get(l.id)!)} onChange={(v) => marcarLista(l.id, v)} />
    </li>
  );
  const pasta = (p: Arvore["pastas"][number]) => {
    const herdada = espacoMarcado(p.espacoId);
    return (
      <li key={p.id} className="pl-5">
        <span className="flex min-h-8 items-center gap-1.5">
          <Folder size={13} aria-hidden className="text-faint" />
          {herdada ? <label className="inline-flex items-center gap-2 text-muted"><input type="checkbox" checked disabled className="size-4" />{p.nome}</label>
            : <Checkbox label={p.nome} checked={!!valor.pastas?.includes(p.id)} onChange={(v) => mudar({ ...valor, pastas: com(valor.pastas, p.id, v), fora: (valor.fora ?? []).filter((x) => dl.get(x)?.pastaId !== p.id) })} />}
        </span>
        <ul>{listas.filter((l) => l.pastaId === p.id).map(lista)}</ul>
      </li>
    );
  };
  const soltas = (espacoId: string | null) => listas.filter((l) => l.espacoId === espacoId && !pastas.some((p) => p.id === l.pastaId));

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-xs font-medium text-muted">Localizações</legend>
      <Segmented label="Alcance do campo" value={valor.todos ? "todos" : "escolher"} onChange={(v) => mudar({ ...valor, todos: v === "todos" })}
        items={[{ id: "escolher", name: "Escolher locais" }, { id: "todos", name: "Todos os espaços" }]} />
      {valor.todos ? <p className="text-xs text-muted">Aparece em todas as listas, inclusive nas que forem criadas depois.</p> : (
        <ul className="max-h-64 overflow-y-auto rounded-lg border border-line p-2">
          {espacos.map((e) => (
            <li key={e.id} className="py-0.5">
              <span className="flex min-h-8 items-center gap-2 font-medium">
                <span aria-hidden className="size-2.5 rounded-sm" style={{ background: e.cor }} />
                <Checkbox label={e.paiId ? `${espacos.find((x) => x.id === e.paiId)?.nome ?? ""} › ${e.nome}` : e.nome} checked={espacoMarcado(e.id)}
                  onChange={(v) => mudar({ ...valor, espacos: com(valor.espacos, e.id, v), fora: (valor.fora ?? []).filter((x) => !dl.get(x)?.espacos.includes(e.id)) })} />
              </span>
              <ul>{pastas.filter((p) => p.espacoId === e.id).map(pasta)}{soltas(e.id).map(lista)}</ul>
            </li>
          ))}
          {pastas.some((p) => !p.espacoId) || soltas(null).length ? (
            <li className="py-0.5"><p className="text-xs font-medium text-faint">Sem espaço</p><ul>{pastas.filter((p) => !p.espacoId).map(pasta)}{soltas(null).map(lista)}</ul></li>
          ) : null}
        </ul>
      )}
    </fieldset>
  );
}
