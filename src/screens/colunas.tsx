"use client";

/** O menu do cabeçalho das colunas: classificar, agrupar, editar, mover, ocultar, duplicar e excluir campo. */
import { ArrowDownAZ, ArrowDownUp, ArrowLeftToLine, ArrowRightToLine, Bot, Copy, EyeOff, Layers, ListMinus, Plus, Settings, Trash2, UserRoundCog, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { idDaLista } from "@/lib/dados-reais";
import { EditorFormula, erroDaFormula, type ContaDoCampo } from "@/components/campos/EditorFormula";
import { camposParaFormula, previasDaLista } from "@/lib/formula-tarefa";
import { STANDARD_OPTIONS, type CustomField } from "@/lib/lists";
import { useStored } from "@/lib/store";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { MenuItem, MenuSeparator } from "@/components/ui/menu";
import { useApp } from "@/components/shell/app-context";
import { SeletorVisual, type Visual } from "@/components/ui/seletor-icone";
import { foiEscolhido } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
import { chaveDoCampo, salvarAparencia } from "@/lib/dados-reais";
import { FIELD_TYPES, FieldIcon } from "./campos";

export interface ConfigColunas { nativas: string[]; ocultas: string[]; ordem: string[]; larguras: Record<string, number> }
const PADRAO: ConfigColunas = { nativas: ["cliente", "status", "prioridade", "vence", "responsavel"], ocultas: [], ordem: [], larguras: {} };

/** Quais colunas aparecem, em que ordem e com que largura, por lista. Fica guardado neste navegador. */
export function useColunas(lista: string): [ConfigColunas, (mudanca: Partial<ConfigColunas>) => void] {
  const chave = `grupo-srv:colunas:${idDaLista(lista) ?? lista}`;
  const ler = useCallback((): ConfigColunas => {
    try {
      const x = JSON.parse(window.localStorage.getItem(chave) ?? "null") as Partial<ConfigColunas> | null;
      const textos = (v: unknown, se: string[]) => (Array.isArray(v) ? v.filter((i): i is string => typeof i === "string") : se);
      const larguras = Object.fromEntries(Object.entries(x?.larguras ?? {}).filter(([, v]) => typeof v === "number" && v > 0));
      return x ? { nativas: textos(x.nativas, PADRAO.nativas), ocultas: textos(x.ocultas, []), ordem: textos(x.ordem, []), larguras } : PADRAO;
    } catch { return PADRAO; }
  }, [chave]);
  const [estado, setEstado] = useState<{ chave: string; config: ConfigColunas }>({ chave: "", config: PADRAO });
  useEffect(() => { setEstado({ chave, config: ler() }); }, [chave, ler]);
  const config = estado.chave === chave ? estado.config : PADRAO;
  const mudar = (mudanca: Partial<ConfigColunas>) => {
    const proxima = { ...config, ...mudanca };
    setEstado({ chave, config: proxima });
    try { window.localStorage.setItem(chave, JSON.stringify(proxima)); } catch { /* vale só até recarregar */ }
  };
  return [config, mudar];
}

export interface AcoesDaColuna {
  classificar: () => void; classificarTudo: () => void; sentido?: 1 | -1; sentidoTudo?: 1 | -1;
  agrupar?: () => void; editar?: () => void; permissoes?: () => void; inicio?: () => void; fim?: () => void;
  automatizar?: () => void; ocultar?: () => void; duplicar?: () => void; remover?: () => void; excluir?: () => void;
}

export function MenuDaColuna({ a, fechar }: { a: AcoesDaColuna; fechar: () => void }) {
  const item = (icone: typeof Bot, nome: string, fn: (() => void) | undefined, dica?: string) => (fn ? <MenuItem icon={icone} hint={dica} onSelect={() => { fechar(); fn(); }}>{nome}</MenuItem> : null);
  const seta = (s?: 1 | -1) => (s === 1 ? "crescente" : s === -1 ? "decrescente" : undefined);
  return (
    <div className="w-60">
      {item(ArrowDownUp, "Classificar", a.classificar, seta(a.sentido))}
      {item(ArrowDownAZ, "Ordenar coluna inteira", a.classificarTudo, seta(a.sentidoTudo))}
      {item(Layers, "Grupo", a.agrupar)}
      {a.editar || a.permissoes ? <MenuSeparator /> : null}
      {item(Settings, "Editar campo", a.editar)}
      {item(UserRoundCog, "Privacidade e permissões", a.permissoes)}
      {a.inicio || a.automatizar ? <MenuSeparator /> : null}
      {item(ArrowLeftToLine, "Mover para o início", a.inicio)}
      {item(ArrowRightToLine, "Mover para o final", a.fim)}
      {item(Bot, "Automatizar", a.automatizar)}
      {a.ocultar || a.remover || a.excluir ? <MenuSeparator /> : null}
      {item(EyeOff, "Ocultar coluna", a.ocultar)}
      {item(Copy, "Duplicar", a.duplicar)}
      {item(ListMinus, "Remover desta lista", a.remover)}
      {item(Trash2, "Excluir campo de vez", a.excluir)}
    </div>
  );
}

type Opcao = { antes: string; nome: string };
function Opcoes({ opcoes, mudar }: { opcoes: Opcao[]; mudar: (o: Opcao[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-xs font-medium text-muted">Opções</legend>
      {opcoes.map((o, i) => (
        <span key={i} className="flex items-center gap-1">
          <Input aria-label={`Opção ${i + 1}`} value={o.nome} onChange={(e) => mudar(opcoes.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
          <IconButton icon={X} label={`Tirar a opção ${o.nome || i + 1}`} size={14} onClick={() => mudar(opcoes.filter((_, j) => j !== i))} />
        </span>
      ))}
      <Button type="button" variant="ghost" size="sm" icon={Plus} className="self-start" onClick={() => mudar([...opcoes, { antes: "", nome: "" }])}>Adicionar opção</Button>
    </fieldset>
  );
}
const limpar = (o: Opcao[]) => [...new Set(o.map((x) => x.nome.trim()).filter(Boolean))];

/** Nome e opções de um campo criado por você. Renomear uma opção leva junto as tarefas que a usam. */
export function EditarCampo({ campo, fechar }: { campo: CustomField | null; fechar: () => void }) {
  const app = useApp();
  const [nome, setNome] = useState("");
  const [opcoes, setOpcoes] = useState<Opcao[]>([]);
  const [conta, setConta] = useState<ContaDoCampo>({ formula: "", formato: "auto" });
  useEffect(() => { if (campo) setConta({ formula: campo.formula ?? "", formato: campo.formato ?? "auto", decimals: campo.decimals }); }, [campo?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [visual, setVisual] = useState<Visual | null>(null);
  useEffect(() => { if (campo) { setNome(campo.name); setVisual(null); setOpcoes(campo.options.map((o) => ({ antes: o, nome: o }))); } }, [campo?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const comOpcoes = campo?.kind === "dropdown" || campo?.kind === "labels";
  // A fórmula citando campos desta lista; a pré-visualização usa as tarefas dela.
  const lista = campo?.kind === "formula" ? app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists)).find((l) => app.setupOf(l).fields.includes(campo.id)) : undefined;
  const paraConta = campo?.kind === "formula" ? camposParaFormula(app, lista, campo.id) : [];
  // Sem texto, o campo antigo continua mostrando os dias até o vencimento.
  const erro = campo?.kind === "formula" && conta.formula ? erroDaFormula(conta.formula, paraConta) : null;
  const salvar = () => {
    if (!campo || !nome.trim() || erro) return;
    app.updateField(campo.id, { name: nome.trim(), ...(comOpcoes ? { options: limpar(opcoes) } : {}), ...(campo.kind === "formula" && conta.formula ? conta : {}), ...(visual ? { cor: visual.cor, icone: visual.icone, aparencia: visual.aparencia } : {}) });
    if (visual) salvarAparencia(chaveDoCampo(campo.id), visual.aparencia);
    const trocas = new Map(opcoes.filter((o) => o.antes && o.nome.trim() && o.nome.trim() !== o.antes).map((o) => [o.antes, o.nome.trim()]));
    if (comOpcoes && trocas.size) for (const t of app.allTasks) {
      const atual = app.values[t.id]?.[campo.id];
      const novo = atual?.split("\n").map((v) => trocas.get(v) ?? v).join("\n");
      if (atual && novo !== atual) app.setValue(t.id, campo.id, novo!);
    }
    fechar();
  };
  return (
    <Dialog open={!!campo} onClose={fechar} title="Editar campo" footer={<><Button onClick={fechar}>Cancelar</Button><Button variant="primary" disabled={!nome.trim() || !!erro} onClick={salvar}>Salvar</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); salvar(); }} className="flex flex-col gap-3">
        <Field label="Nome do campo">{(p) => <Input {...p} value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} />}</Field>
        {comOpcoes ? <Opcoes opcoes={opcoes} mudar={setOpcoes} /> : null}
        {campo?.kind === "formula" ? <EditorFormula key={campo.id} conta={{ ...conta, formula: conta.formula || campo.formula || "" }} mudar={setConta} campos={paraConta} previas={previasDaLista(lista, app)} /> : null}
        {!campo ? null : visual ? <SeletorVisual valor={visual} aoMudar={setVisual} padrao={FIELD_TYPES[campo.kind].icon} />
          : <Button type="button" variant="ghost" className="self-start" onClick={() => setVisual({ cor: foiEscolhido(campo.icone) && campo.cor ? campo.cor : "#1d66c9", icone: campo.icone ?? "", aparencia: campo.aparencia ?? aparenciaDe(chaveDoCampo(campo.id)) ?? null })}><FieldIcon kind={campo.kind} field={campo} size={20} />Cor e ícone</Button>}
        <button type="submit" className="sr-only" tabIndex={-1}>Salvar</button>
      </form>
    </Dialog>
  );
}

/** Opções de Formato e Departamento, que valem para a equipe toda. */
export function EditarPadrao({ campo, fechar }: { campo: "format" | "department" | null; fechar: () => void }) {
  const [padrao, setPadrao] = useStored("opcoesPadrao", STANDARD_OPTIONS);
  const [opcoes, setOpcoes] = useState<Opcao[]>([]);
  useEffect(() => { if (campo) setOpcoes(padrao[campo].options.map((o) => ({ antes: o, nome: o }))); }, [campo]); // eslint-disable-line react-hooks/exhaustive-deps
  const salvar = () => { if (campo) setPadrao({ ...padrao, [campo]: { ...padrao[campo], options: limpar(opcoes) } }); fechar(); };
  return (
    <Dialog open={!!campo} onClose={fechar} title={campo ? `Editar campo ${padrao[campo].name}` : "Editar campo"} footer={<><Button onClick={fechar}>Cancelar</Button><Button variant="primary" onClick={salvar}>Salvar</Button></>}>
      <Opcoes opcoes={opcoes} mudar={setOpcoes} />
    </Dialog>
  );
}
