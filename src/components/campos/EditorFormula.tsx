"use client";

/** Editor de fórmula como o do ClickUp: modo simples, modo avançado com campos e funções, e pré-visualização. */
import { useMemo, useRef, useState } from "react";
import { Field, Input, SearchInput, Select, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/tabs";
import { CAMPOS_DA_TAREFA, calcularCampoDeFormula, campoCitado, formulaParaEditar, formulaParaGravar, nativoCitado, semAcento, type AmbienteDeFormula, type CampoDeFormula } from "@/dominio/formula-campos";
import { citar, conferirFormula, formatarResultado, LISTA_DE_FUNCOES, MODELOS_DE_FORMULA, OPERADORES_DA_AJUDA, type FormatoFormula } from "@/dominio/formulas";

export type ContaDoCampo = { formula: string; formato: NonNullable<FormatoFormula["formato"]>; decimals?: number };
export type Previa = { titulo: string; ambiente: AmbienteDeFormula };

const NUMERICOS = new Set(["number", "money", "rating", "progress", "progressAuto", "voting", "rollup", "aggregate", "formula", "dropdown", "progress_manual", "progress_auto", "vote"]);
const semIdDoBanco = (id: string) => !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id);

/** O problema da fórmula (ou null), para quem for gravar. */
export function erroDaFormula(formula: string, campos: CampoDeFormula[]): string | null {
  if (!formula.trim()) return "Escreva a fórmula.";
  return conferirFormula(formula, (ref) => !!campoCitado(campos, ref) || !!nativoCitado(ref));
}

const SIMPLES = /^\s*field\("((?:[^"\\]|\\.)*)"\)\s*([-+*/])\s*(?:field\("((?:[^"\\]|\\.)*)"\)|(\d+(?:\.\d+)?))\s*$/;
const soltar = (s: string) => s.replace(/\\(.)/g, "$1");

export function EditorFormula({ conta, mudar, campos, previas = [] }: { conta: ContaDoCampo; mudar: (c: ContaDoCampo) => void; campos: CampoDeFormula[]; previas?: Previa[] }) {
  const [texto, setTexto] = useState(() => formulaParaEditar(conta.formula, campos));
  const [modo, setModo] = useState(() => (!conta.formula || SIMPLES.test(formulaParaEditar(conta.formula, campos)) ? "simples" : "avancado"));
  const [aba, setAba] = useState("campos");
  const [busca, setBusca] = useState("");
  const area = useRef<HTMLDivElement>(null);
  const inicial = SIMPLES.exec(texto);
  const [a, setA] = useState(inicial ? soltar(inicial[1]) : "");
  const [op, setOp] = useState(inicial?.[2] ?? "-");
  const [b, setB] = useState(inicial?.[3] !== undefined ? soltar(inicial[3]) : inicial?.[4] !== undefined ? "#numero" : "");
  const [numero, setNumero] = useState(inicial?.[4] ?? "1");

  const escrever = (t: string) => { setTexto(t); mudar({ ...conta, formula: formulaParaGravar(t, campos, semIdDoBanco) }); };
  const montar = (x: string, o: string, y: string, n: string) => {
    setA(x); setOp(o); setB(y); setNumero(n);
    escrever(x && y ? `${citar(x)} ${o} ${y === "#numero" ? Number(n.replace(",", ".")) || 0 : citar(y)}` : "");
  };
  const operandos = useMemo(() => [...new Set([
    ...campos.filter((c) => c.tipo === "date" || NUMERICOS.has(c.tipo)).map((c) => c.nome),
    ...CAMPOS_DA_TAREFA.filter((c) => c.tipo === "data" || c.tipo === "numero").map((c) => c.nome),
  ])], [campos]);
  const inserir = (trecho: string) => {
    const el = area.current?.querySelector("textarea");
    const de = el?.selectionStart ?? texto.length, ate = el?.selectionEnd ?? texto.length;
    escrever(texto.slice(0, de) + trecho + texto.slice(ate));
    window.setTimeout(() => { el?.focus(); el?.setSelectionRange(de + trecho.length, de + trecho.length); });
  };
  const achou = (s: string) => semAcento(s).includes(semAcento(busca));
  const problema = texto.trim() ? erroDaFormula(texto, campos) : null;
  const linha = "flex min-h-8 w-full flex-col items-start rounded-md px-2 py-1 text-left hover:bg-hover max-md:min-h-11";

  return (
    <div className="flex flex-col gap-3">
      <Field label="Modelo pronto">{(p) => (
        <Select {...p} value="" onChange={(e) => { const m = MODELOS_DE_FORMULA.find((x) => x.nome === e.target.value); if (m) { setModo("avancado"); escrever(m.formula); } }}>
          <option value="">Escolher um modelo…</option>
          {MODELOS_DE_FORMULA.map((m) => <option key={m.nome}>{m.nome}</option>)}
        </Select>
      )}</Field>
      <Segmented label="Modo do editor" value={modo} onChange={setModo} items={[{ id: "simples", name: "Simples" }, { id: "avancado", name: "Avançado" }]} />

      {modo === "simples" ? (
        <div className="flex flex-col gap-2">
          <Select aria-label="Primeiro valor" value={a} onChange={(e) => montar(e.target.value, op, b, numero)}><option value="">Primeiro campo…</option>{operandos.map((n) => <option key={n}>{n}</option>)}</Select>
          <Select aria-label="Operação" value={op} onChange={(e) => montar(a, e.target.value, b, numero)}><option value="+">Somar (+)</option><option value="-">Subtrair (−)</option><option value="*">Multiplicar (×)</option><option value="/">Dividir (÷)</option></Select>
          <Select aria-label="Segundo valor" value={b} onChange={(e) => montar(a, op, e.target.value, numero)}><option value="">Segundo campo…</option><option value="#numero">Um número fixo</option>{operandos.map((n) => <option key={n}>{n}</option>)}</Select>
          {b === "#numero" ? <Input aria-label="Número" inputMode="decimal" value={numero} onChange={(e) => montar(a, op, b, e.target.value)} /> : null}
          {texto.trim() && !SIMPLES.test(texto) ? <p className="text-xs text-muted">Há uma fórmula avançada escrita. Escolher aqui troca o texto dela.</p> : null}
        </div>
      ) : (
        <div ref={area} className="flex flex-col gap-2">
          <Field label="Fórmula" hint={'Cite um campo com field("Nome"). Separe os argumentos com vírgula.'}>{(p) => <Textarea {...p} rows={5} spellCheck={false} value={texto} onChange={(e) => escrever(e.target.value)} className="font-mono text-xs" />}</Field>
          <Segmented label="Ajuda da fórmula" value={aba} onChange={setAba} items={[{ id: "campos", name: "Campos" }, { id: "funcoes", name: "Funções" }, { id: "operadores", name: "Operadores" }]} />
          <SearchInput aria-label="Pesquisar na ajuda da fórmula" placeholder="Pesquisar" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <ul className="max-h-44 overflow-y-auto rounded-lg border border-line p-1">
            {aba === "campos" ? [...campos.map((c) => c.nome), ...CAMPOS_DA_TAREFA.map((c) => c.nome)].filter(achou).map((n, i) => (
              <li key={`${n}-${i}`}><button type="button" className={linha} onClick={() => inserir(citar(n))}>{n}</button></li>
            )) : null}
            {aba === "funcoes" ? LISTA_DE_FUNCOES.filter((f) => achou(`${f.nome} ${f.grupo} ${f.descricao}`)).map((f) => (
              <li key={f.nome}><button type="button" className={linha} onClick={() => inserir(f.args[1] === 0 ? `${f.nome}()` : `${f.nome}(`)}><code className="text-xs font-semibold">{f.sintaxe}</code><span className="text-xs text-muted">{f.grupo}: {f.descricao}</span></button></li>
            )) : null}
            {aba === "operadores" ? OPERADORES_DA_AJUDA.filter(([o, d]) => achou(`${o} ${d}`)).map(([o, d]) => (
              <li key={o}><button type="button" className={linha} onClick={() => inserir(` ${o} `)}><span><code className="mr-2 font-semibold">{o}</code><span className="text-xs text-muted">{d}</span></span></button></li>
            )) : null}
          </ul>
        </div>
      )}

      {problema ? <p role="alert" className="text-xs text-bad">{problema}</p> : null}

      <div className="grid grid-cols-2 gap-2">
        <Field label="Mostrar como">{(p) => (
          <Select {...p} value={conta.formato} onChange={(e) => mudar({ ...conta, formato: e.target.value as ContaDoCampo["formato"] })}>
            <option value="auto">Automático</option><option value="numero">Número</option><option value="moeda">Moeda (R$)</option><option value="percentual">Percentual (0,5 = 50%)</option>
          </Select>
        )}</Field>
        <Field label="Casas decimais">{(p) => <Input {...p} type="number" min={0} max={8} placeholder="Auto" value={conta.decimals ?? ""} onChange={(e) => mudar({ ...conta, decimals: e.target.value === "" ? undefined : Math.max(0, Math.min(8, Number(e.target.value))) })} />}</Field>
      </div>

      <section aria-label="Pré-visualização" className="rounded-lg border border-line p-2">
        <h4 className="pb-1 text-xs font-medium text-faint">Pré-visualização</h4>
        {!texto.trim() ? <p className="text-xs text-muted">Escreva a fórmula para ver o resultado.</p> : problema ? <p className="text-xs text-muted">Corrija a fórmula para ver o resultado.</p> : !previas.length ? <p className="text-xs text-muted">Ainda não há tarefa nesta lista para mostrar um exemplo.</p> : (
          <ul>{previas.map((x, i) => {
            const r = calcularCampoDeFormula({ id: "previa", nome: "", tipo: "formula", formula: formulaParaGravar(texto, campos, semIdDoBanco) }, x.ambiente);
            return <li key={i} className="flex items-center gap-2 py-0.5 text-xs"><span className="min-w-0 flex-1 truncate text-muted">{x.titulo}</span><strong className={r.ok ? "tabular-nums" : "text-bad"}>{r.ok ? formatarResultado(r.valor, conta) : r.erro}</strong></li>;
          })}</ul>
        )}
      </section>
    </div>
  );
}
