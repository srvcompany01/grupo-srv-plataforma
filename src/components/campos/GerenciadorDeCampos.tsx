"use client";

/** Gerenciador de campos personalizados, como o do ClickUp: por localização, com tabela, busca e filtro por tipo. */
import { ChevronRight, Folder, List, MoreHorizontal, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { adicionarAoLocalAcao, definirLocaisAcao } from "@/acoes/campos-alcance";
import { removerCampoDaLista } from "@/acoes/campos";
import { arquivarCampoGestaoAcao } from "@/acoes/config/campos";
import { excluirCampoInterface } from "@/acoes/interface";
import { Confirm } from "@/components/blocks";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, SearchInput, Select } from "@/components/ui/field";
import { Flutuante } from "@/components/ui/flutuante";
import { MenuItem, MenuSeparator } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { IconeVisual } from "@/componentes/IconeVisual";
import { cobre, lerAlcance, listasDoAlcance, locaisDoCampo, type Alcance } from "@/dominio/alcance";
import { semAcento } from "@/dominio/formula-campos";
import { CATALOGO_CAMPOS } from "@/dominio/personalizacao";
import { cn } from "@/lib/cn";
import type { CampoGestao, DadosGestaoCampos } from "@/servicos/campos-gestao";
import { DialogoDoCampo, type Alvo } from "./DialogoDoCampo";

type No = { tipo: "todos" } | { tipo: "workspace" } | { tipo: "espaco"; id: string } | { tipo: "pasta"; id: string } | { tipo: "lista"; id: string };
const dataCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Belem", day: "2-digit", month: "2-digit", year: "2-digit" });
const tipoDe = (t: string) => CATALOGO_CAMPOS.find((i) => i.tipo === t);
const iniciais = (nome: string) => nome.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

export function GerenciadorDeCampos({ campos, espacos, pastas, listas }: DadosGestaoCampos) {
  const toast = useToast();
  const router = useRouter();
  const [no, setNo] = useState<No>({ tipo: "todos" });
  const [busca, setBusca] = useState("");
  const [buscaLocal, setBuscaLocal] = useState("");
  const [tipo, setTipo] = useState("");
  const [abertos, setAbertos] = useState<string[]>([]);
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const [existente, setExistente] = useState<string | null>(null);
  const [excluir, setExcluir] = useState<CampoGestao | null>(null);
  const [apagar, setApagar] = useState<CampoGestao | null>(null);

  // As listas já abertas na interface guardam os campos de quando ela carregou: ao sair daqui, recarrega.
  const sujo = useRef(false);
  useEffect(() => () => { if (sujo.current) window.setTimeout(() => window.location.reload(), 0); }, []);
  const salvo = () => { sujo.current = true; router.refresh(); };

  const arvore = { espacos, pastas, listas };
  const info = useMemo(() => {
    const dl = listasDoAlcance(listas, espacos);
    return new Map(campos.map((c) => {
      const alcance = lerAlcance(c.configuracao);
      const efetivas = new Set([...c.listaIds, ...dl.filter((l) => cobre(alcance, l)).map((l) => l.id)]);
      return [c.id, { alcance, efetivas, locais: locaisDoCampo(alcance, c.listaIds, dl) }];
    }));
  }, [campos, espacos, listas]);
  const acima = (espacoId: string | null) => { const ids: string[] = []; for (let e = espacoId; e && !ids.includes(e); e = espacos.find((x) => x.id === e)?.paiId ?? null) ids.push(e); return ids; };
  const noLocal = (c: CampoGestao, onde: No): boolean => {
    const { alcance, efetivas } = info.get(c.id)!;
    if (onde.tipo === "todos") return true;
    if (onde.tipo === "workspace") return !!alcance.todos;
    if (onde.tipo === "lista") return efetivas.has(onde.id);
    const aqui = onde.id;
    const espacoDe = onde.tipo === "espaco" ? aqui : pastas.find((p) => p.id === aqui)?.espacoId ?? null;
    return !!alcance.todos || acima(espacoDe).some((e) => alcance.espacos?.includes(e)) || (onde.tipo === "pasta" && !!alcance.pastas?.includes(onde.id));
  };
  const quantos = (onde: No) => campos.filter((c) => noLocal(c, onde)).length;

  const nomeDoNo = (): ReactNode => {
    if (no.tipo === "todos") return "Todos os campos personalizados";
    if (no.tipo === "workspace") return "Campos do espaço de trabalho";
    const l = no.tipo === "lista" ? listas.find((x) => x.id === no.id) : undefined;
    const p = pastas.find((x) => x.id === (no.tipo === "pasta" ? no.id : l?.pastaId));
    const e = espacos.find((x) => x.id === (no.tipo === "espaco" ? no.id : p?.espacoId ?? l?.espacoId));
    return [e?.nome ?? "Sem espaço", p?.nome, l?.nome].filter(Boolean).join(" / ");
  };
  const visiveis = campos.filter((c) => noLocal(c, no) && semAcento(c.nome).includes(semAcento(busca)) && (!tipo || c.tipo === tipo));

  const localizacoes = (c: CampoGestao): string[] => {
    const { locais } = info.get(c.id)!;
    if (locais.todos) return ["Todos os espaços"];
    return [
      ...(locais.espacos ?? []).map((id) => espacos.find((x) => x.id === id)?.nome),
      ...(locais.pastas ?? []).map((id) => pastas.find((x) => x.id === id)?.nome),
      ...(locais.listas ?? []).map((id) => listas.find((x) => x.id === id)?.nome),
    ].filter((n): n is string => !!n);
  };

  const feito = (r: { ok?: string; erro?: string } | null | undefined) => { toast(r?.erro ?? r?.ok ?? "Salvo."); if (!r?.erro) salvo(); };
  const todosOsEspacos = async (c: CampoGestao) => feito(await definirLocaisAcao(c.id, { todos: true }));
  /** Tira o campo só do local que está aberto, quando ele foi definido ali (ou a lista é o local aberto). */
  const podeTirar = (c: CampoGestao) => {
    const a = info.get(c.id)!.alcance;
    return no.tipo === "lista" || (no.tipo === "espaco" && !!a.espacos?.includes(no.id)) || (no.tipo === "pasta" && !!a.pastas?.includes(no.id)) || (no.tipo === "workspace" && !!a.todos);
  };
  const tirar = async (c: CampoGestao) => {
    const { locais } = info.get(c.id)!;
    if (no.tipo === "lista") return feito(await removerCampoDaLista(no.id, c.id));
    const aqui = "id" in no ? no.id : null;
    const sem = (v: string[] | undefined) => (v ?? []).filter((x) => x !== aqui);
    const destino: Alcance = no.tipo === "workspace" ? {} : { ...locais, espacos: sem(locais.espacos), pastas: sem(locais.pastas) };
    feito(await definirLocaisAcao(c.id, destino));
  };
  const locaisIniciais = (): Alcance => (no.tipo === "workspace" ? { todos: true } : no.tipo === "espaco" ? { espacos: [no.id] } : no.tipo === "pasta" ? { pastas: [no.id] } : no.tipo === "lista" ? { listas: [no.id] } : {});

  const item = (onde: No, nome: string, icone: ReactNode, recuo = 0, abre?: string) => {
    const ativo = no.tipo === onde.tipo && (!("id" in no) || ("id" in onde && no.id === onde.id));
    const aberto = !!abre && (abertos.includes(abre) || !!buscaLocal);
    const n = quantos(onde);
    return (
      <span className={cn("flex min-h-8 items-center gap-1 rounded-lg pr-2 max-md:min-h-11", ativo ? "bg-tint font-semibold text-tint-ink" : "hover:bg-hover")} style={{ paddingLeft: `${recuo * 0.9}rem` }}>
        {abre ? <button type="button" aria-label={`${aberto ? "Recolher" : "Expandir"} ${nome}`} aria-expanded={aberto} onClick={() => setAbertos(aberto ? abertos.filter((x) => x !== abre) : [...abertos, abre])} className="flex size-6 shrink-0 items-center justify-center rounded text-faint"><ChevronRight size={13} aria-hidden className={cn(aberto && "rotate-90")} /></button> : <span aria-hidden className="size-6 shrink-0" />}
        <button type="button" aria-current={ativo ? "page" : undefined} onClick={() => { setNo(onde); if (abre && !abertos.includes(abre)) setAbertos([...abertos, abre]); }} className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left">
          {icone}<span className="min-w-0 flex-1 truncate">{nome}</span>{n ? <span className="text-xs text-faint">{n}</span> : null}
        </button>
      </span>
    );
  };

  const bate = (nome: string) => !buscaLocal || semAcento(nome).includes(semAcento(buscaLocal));
  const iconeLista = <List size={14} aria-hidden className="shrink-0 text-muted" />;
  const noLista = (l: (typeof listas)[number], recuo: number) => (bate(l.nome) ? <li key={l.id}>{item({ tipo: "lista", id: l.id }, l.nome, iconeLista, recuo)}</li> : null);
  const soltas = (espacoId: string | null) => listas.filter((l) => l.espacoId === espacoId && !pastas.some((p) => p.id === l.pastaId));
  const pastaTemBusca = (p: (typeof pastas)[number]) => bate(p.nome) || listas.some((l) => l.pastaId === p.id && bate(l.nome));
  const noPasta = (p: (typeof pastas)[number], recuo: number) => (pastaTemBusca(p) ? (
    <li key={p.id}>
      {item({ tipo: "pasta", id: p.id }, p.nome, <Folder size={14} aria-hidden className="shrink-0 text-muted" />, recuo, p.id)}
      {abertos.includes(p.id) || buscaLocal ? <ul>{listas.filter((l) => l.pastaId === p.id).map((l) => noLista(l, recuo + 1))}</ul> : null}
    </li>
  ) : null);
  const temBusca = (e: (typeof espacos)[number]): boolean => bate(e.nome) || pastas.some((p) => p.espacoId === e.id && pastaTemBusca(p)) || soltas(e.id).some((l) => bate(l.nome)) || espacos.some((x) => x.paiId === e.id && temBusca(x));
  const noEspaco = (e: (typeof espacos)[number], recuo: number): ReactNode => (temBusca(e) ? (
    <li key={e.id}>
      {item({ tipo: "espaco", id: e.id }, e.nome, <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: e.cor }} />, recuo, e.id)}
      {abertos.includes(e.id) || buscaLocal ? <ul>{espacos.filter((x) => x.paiId === e.id).map((x) => noEspaco(x, recuo + 1))}{pastas.filter((p) => p.espacoId === e.id).map((p) => noPasta(p, recuo + 1))}{soltas(e.id).map((l) => noLista(l, recuo + 1))}</ul> : null}
    </li>
  ) : null);
  const semEspaco = pastas.filter((p) => !p.espacoId), listasSemEspaco = soltas(null);

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start">
      <nav aria-label="Gerenciador de campos personalizados" className="shrink-0 rounded-xl border border-line bg-surface p-2 md:w-64">
        <h2 className="px-2 pb-2 pt-1 font-semibold">Gerenciador de campos personalizados</h2>
        <ul>
          <li>{item({ tipo: "todos" }, "Todos os campos personalizados", null)}</li>
          <li>{item({ tipo: "workspace" }, "Campos do espaço de trabalho", null)}</li>
        </ul>
        <div className="mt-2 border-t border-line pt-2">
          <p className="px-2 pb-1 text-xs font-medium text-faint">Por localização</p>
          <SearchInput aria-label="Pesquisar localização" placeholder="Pesquisar localização" value={buscaLocal} onChange={(e) => setBuscaLocal(e.target.value)} />
          <ul className="mt-1 max-h-[60vh] overflow-y-auto">
            {espacos.filter((e) => !e.paiId || !espacos.some((x) => x.id === e.paiId)).map((e) => noEspaco(e, 0))}
            {semEspaco.length || listasSemEspaco.length ? <li><p className="px-2 pt-2 text-xs font-medium text-faint">Sem espaço</p><ul>{semEspaco.map((p) => noPasta(p, 0))}{listasSemEspaco.map((l) => noLista(l, 0))}</ul></li> : null}
          </ul>
        </div>
      </nav>

      <section aria-label="Campos personalizados" className="min-w-0 flex-1">
        <h2 className="pb-2 text-base font-semibold">{nomeDoNo()}</h2>
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <Input type="search" aria-label="Pesquisar campos" placeholder="Pesquisar..." value={busca} onChange={(e) => setBusca(e.target.value)} className="!w-52 max-sm:!w-full" />
          <span className="w-48 max-sm:w-full"><Select aria-label="Filtrar por tipo de campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Tipo de campo</option>
            {CATALOGO_CAMPOS.filter((i) => campos.some((c) => c.tipo === i.tipo)).map((i) => <option key={i.tipo} value={i.tipo}>{i.nome}</option>)}
          </Select></span>
          <span className="ml-auto flex flex-wrap gap-2">
            {no.tipo !== "todos" ? <Button onClick={() => setExistente("")}>Adicionar um existente</Button> : null}
            <Button variant="primary" icon={Plus} onClick={() => setAlvo({ tipo: "novo", locais: locaisIniciais() })}>Criar novo</Button>
          </span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table aria-label="Campos" className="w-full min-w-max border-collapse text-left">
            <thead><tr className="border-b border-line text-xs text-muted">{["Nome", "Tipo", "Criado por", "Data de criação", "Localizações"].map((n) => <th key={n} scope="col" className="h-9 px-3 font-medium">{n}</th>)}<th scope="col" className="w-10"><span className="sr-only">Ações</span></th></tr></thead>
            <tbody>
              {visiveis.map((c) => {
                const onde = localizacoes(c);
                return (
                  <tr key={c.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="h-11 max-w-72 px-3"><button type="button" onClick={() => setAlvo({ tipo: "editar", campo: c })} className="flex items-center gap-2 text-left hover:underline"><span style={{ color: c.cor }}><IconeVisual icone={c.icone} className="h-4 w-4" /></span><span className="truncate" style={c.icone === "nenhum" ? { color: c.cor } : undefined}>{c.nome}</span></button></td>
                    <td className="px-3"><span title={tipoDe(c.tipo)?.nome} className="inline-flex items-center gap-1.5 whitespace-nowrap text-muted"><IconeVisual icone={tipoDe(c.tipo)?.icone ?? "type"} className="h-4 w-4" />{tipoDe(c.tipo)?.nome ?? c.tipo}</span></td>
                    <td className="px-3">{c.criadoPor ? <span title={c.criadoPor} aria-label={c.criadoPor} className="inline-flex size-6 items-center justify-center rounded-full bg-subtle text-[10px] font-bold">{iniciais(c.criadoPor)}</span> : <span className="text-faint">—</span>}</td>
                    <td className="px-3 tabular-nums">{c.criadoEm ? dataCurta.format(new Date(c.criadoEm)) : "—"}</td>
                    <td className="px-3"><button type="button" aria-label={`Mudar localizações de ${c.nome}: ${onde.join(", ") || "nenhuma"}`} onClick={() => setAlvo({ tipo: "locais", campo: c, locais: info.get(c.id)!.locais })} className="flex max-w-80 flex-wrap items-center gap-1 rounded-md px-1 py-0.5 text-left hover:bg-subtle">
                      {onde.length ? onde.slice(0, 3).map((n, i) => <span key={`${n}-${i}`} className="rounded-md bg-subtle px-1.5 py-0.5 text-xs">{n}</span>) : <span className="text-xs text-faint">Nenhuma</span>}
                      {onde.length > 3 ? <span className="text-xs text-faint">+{onde.length - 3}</span> : null}
                    </button></td>
                    <td className="pr-2 text-right"><MenuDoCampo nome={c.nome} itens={[
                      ["Editar campo", () => setAlvo({ tipo: "editar", campo: c })],
                      ["Mudar localizações", () => setAlvo({ tipo: "locais", campo: c, locais: info.get(c.id)!.locais })],
                      info.get(c.id)!.alcance.todos ? null : ["Colocar em todos os espaços", () => void todosOsEspacos(c)],
                      podeTirar(c) ? ["Remover deste local", () => void tirar(c)] : null,
                      null,
                      ["Arquivar campo", () => setExcluir(c)],
                      ["Excluir campo de vez", () => setApagar(c)],
                    ]} /></td>
                  </tr>
                );
              })}
              {visiveis.length ? null : <tr><td colSpan={6} className="px-3 py-8 text-center text-muted"><Search size={16} aria-hidden className="mx-auto mb-1" />{campos.length ? "Nenhum campo aqui com esses filtros." : "Nenhum campo criado ainda. Comece em “Criar novo”."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {alvo ? <DialogoDoCampo key={alvo.tipo === "novo" ? "novo" : `${alvo.tipo}-${alvo.campo.id}`} alvo={alvo} arvore={arvore} campos={campos} listasDoCampo={alvo.tipo === "novo" ? new Set() : info.get(alvo.campo.id)?.efetivas ?? new Set()} fechar={() => setAlvo(null)} salvo={salvo} /> : null}

      <Dialog open={existente !== null} onClose={() => setExistente(null)} title="Adicionar um existente">
        <div className="flex flex-col gap-2">
          <SearchInput aria-label="Pesquisar campo existente" placeholder="Pesquisar..." value={existente ?? ""} onChange={(e) => setExistente(e.target.value)} />
          <ul>
            {campos.filter((c) => !noLocal(c, no) && semAcento(c.nome).includes(semAcento(existente ?? ""))).map((c) => (
              <li key={c.id}><button type="button" className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover max-md:min-h-11" onClick={async () => {
                setExistente(null);
                const onde = no;
                if (onde.tipo === "workspace") await todosOsEspacos(c);
                else if (onde.tipo !== "todos") feito(await adicionarAoLocalAcao(c.id, { tipo: onde.tipo, id: onde.id }));
              }}><span style={{ color: c.cor }}><IconeVisual icone={c.icone} className="h-4 w-4" /></span><span className="min-w-0 flex-1 truncate">{c.nome}</span><span className="text-xs text-faint">{localizacoes(c).slice(0, 2).join(", ")}</span></button></li>
            ))}
          </ul>
          {campos.some((c) => !noLocal(c, no)) ? null : <p className="text-muted">Todos os campos já estão neste local.</p>}
        </div>
      </Dialog>

      <Confirm open={!!apagar} title="Excluir campo de vez" action="Excluir de vez" onClose={() => setApagar(null)} text={`Excluir “${apagar?.nome ?? ""}” de vez? O campo e todos os valores preenchidos nele são apagados em todas as listas. Não dá para desfazer.`}
        onConfirm={() => { const c = apagar!; void excluirCampoInterface(c.id).then((r) => { if (r?.erro) toast(r.erro); else { toast(`Campo “${c.nome}” excluído.`); salvo(); } }); }} />
      <Confirm open={!!excluir} title="Arquivar campo" text={`Arquivar “${excluir?.nome ?? ""}”? Ele some de todas as localizações, mas os valores já preenchidos ficam guardados no banco.`} action="Arquivar" onClose={() => setExcluir(null)} onConfirm={() => { const c = excluir!; void arquivarCampoGestaoAcao(c.id).then(feito); }} />
    </div>
  );
}

function MenuDoCampo({ nome, itens }: { nome: string; itens: ([string, () => void] | null)[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <span ref={ref} className="inline-flex"><IconButton icon={MoreHorizontal} label={`Ações do campo ${nome}`} aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(!aberto)} /></span>
      <Flutuante ancora={ref} aberto={aberto} fechar={() => setAberto(false)} label={`Campo ${nome}`} role="menu">
        {aberto ? <div className="w-60">{itens.map((x, i) => (x ? <MenuItem key={x[0]} onSelect={() => { setAberto(false); x[1](); }}>{x[0]}</MenuItem> : i === itens.length - 2 ? <MenuSeparator key={i} /> : null))}</div> : null}
      </Flutuante>
    </>
  );
}
