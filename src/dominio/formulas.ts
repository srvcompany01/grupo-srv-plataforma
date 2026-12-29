/**
 * Fórmulas dos campos personalizados, no estilo do ClickUp: operadores, funções e referência a outros campos
 * com field("Nome") ou {Nome}. Avaliador próprio: o texto vira uma árvore e só as funções desta lista rodam
 * (nada de eval nem Function).
 */

export type DataF = { data: number } // dias desde 1970-01-01
export type Valor = number | string | boolean | null | DataF | Valor[]
export type Resultado = { ok: true; valor: Valor } | { ok: false; erro: string }

/** Devolve o valor de um campo citado na fórmula; `undefined` = não existe. */
export type Resolver = (referencia: string) => Valor | undefined

const LIMITE_TEXTO = 4000
const LIMITE_SIMBOLOS = 1200
const LIMITE_NIVEIS = 64
const LIMITE_RESULTADO = 5000

export class ErroDeFormula extends Error {}
const falha = (m: string): never => { throw new ErroDeFormula(m) }

/* ---------- Símbolos ---------- */
type Simbolo = { t: 'num' | 'txt' | 'nome' | 'ref' | 'op' | 'sinal' | 'fim'; v: string; de: number; ate: number }
const ASPAS: Record<string, string> = { '"': '"', "'": "'", '“': '”', '‘': '’' }
const OPERADORES = ['<=', '>=', '<>', '!=', '==', '+', '-', '*', '/', '%', '^', '&', '=', '<', '>']

function separar(texto: string): Simbolo[] {
  if (texto.length > LIMITE_TEXTO) falha(`A fórmula passou de ${LIMITE_TEXTO} caracteres.`)
  const saida: Simbolo[] = []
  let i = 0
  while (i < texto.length) {
    const c = texto[i], de = i
    if (/\s/.test(c)) { i++; continue }
    if (ASPAS[c]) {
      const fim = ASPAS[c]
      let v = ''
      i++
      for (;;) {
        if (i >= texto.length) falha('Há um texto sem fechar as aspas.')
        if (texto[i] === '\\' && i + 1 < texto.length) { v += texto[i + 1]; i += 2; continue }
        if (texto[i] === fim || (fim === '”' && texto[i] === '"')) { i++; break }
        v += texto[i++]
      }
      saida.push({ t: 'txt', v, de, ate: i })
    } else if (c === '{') {
      const f = texto.indexOf('}', i + 1)
      if (f < 0) falha('Há uma chave { sem fechar.')
      saida.push({ t: 'ref', v: texto.slice(i + 1, f).trim(), de, ate: (i = f + 1) })
    } else if (/\d/.test(c) || (c === '.' && /\d/.test(texto[i + 1] ?? ''))) {
      const m = /^(\d+(\.\d+)?|\.\d+)/.exec(texto.slice(i))!
      saida.push({ t: 'num', v: m[0], de, ate: (i += m[0].length) })
    } else if (/[\p{L}_]/u.test(c)) {
      const m = /^[\p{L}_][\p{L}\p{N}_.]*/u.exec(texto.slice(i))!
      saida.push({ t: 'nome', v: m[0], de, ate: (i += m[0].length) })
    } else if (c === '(' || c === ')' || c === ',' || c === ';') {
      saida.push({ t: 'sinal', v: c === ';' ? ',' : c, de, ate: ++i })
    } else {
      const op = OPERADORES.find((o) => texto.startsWith(o, i))
      if (!op) falha(`Símbolo não reconhecido: “${c}”.`)
      saida.push({ t: 'op', v: op!, de, ate: (i += op!.length) })
    }
    if (saida.length > LIMITE_SIMBOLOS) falha('A fórmula ficou grande demais.')
  }
  saida.push({ t: 'fim', v: '', de: texto.length, ate: texto.length })
  return saida
}

/* ---------- Árvore ---------- */
type No =
  | { k: 'lit'; v: Valor }
  | { k: 'ref'; nome: string }
  | { k: 'menos' | 'porcento'; a: No }
  | { k: 'op'; op: string; a: No; b: No }
  | { k: 'fn'; nome: string; args: No[] }

const FORCA: Record<string, number> = { '=': 1, '==': 1, '!=': 1, '<>': 1, '<': 1, '<=': 1, '>': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '%': 4, '^': 6 }

function montar(texto: string): No {
  const s = separar(texto)
  let i = 0, nivel = 0
  const ver = () => s[i]
  const andar = () => s[i++]
  const esperar = (v: string) => { if (ver().t !== 'sinal' || ver().v !== v) falha(v === ')' ? 'Falta fechar um parêntese.' : `Esperava “${v}”.`); andar() }
  const comecaValor = (x: Simbolo) => x.t === 'num' || x.t === 'txt' || x.t === 'nome' || x.t === 'ref' || (x.t === 'sinal' && x.v === '(')

  function expressao(minima: number): No {
    if (++nivel > LIMITE_NIVEIS) falha('Há parênteses ou funções demais, um dentro do outro.')
    let esq = prefixo()
    for (;;) {
      const x = ver()
      if (x.t !== 'op') break
      // "10%" é porcentagem; "10 % 3" é o resto da divisão.
      if (x.v === '%' && !comecaValor(s[i + 1])) { andar(); esq = { k: 'porcento', a: esq }; continue }
      const forca = FORCA[x.v]
      if (forca < minima) break
      andar()
      esq = { k: 'op', op: x.v, a: esq, b: expressao(x.v === '^' ? forca : forca + 1) }
    }
    nivel--
    return esq
  }

  function prefixo(): No {
    const x = andar()
    if (x.t === 'num') return { k: 'lit', v: Number(x.v) }
    if (x.t === 'txt') return { k: 'lit', v: x.v }
    if (x.t === 'ref') return { k: 'ref', nome: x.v }
    if (x.t === 'op' && x.v === '-') return { k: 'menos', a: expressao(5) }
    if (x.t === 'op' && x.v === '+') return expressao(5)
    if (x.t === 'sinal' && x.v === '(') { const e = expressao(1); esperar(')'); return e }
    if (x.t === 'nome') {
      const nome = x.v.toUpperCase()
      if (ver().t === 'sinal' && ver().v === '(') {
        andar()
        if (nome === 'FIELD') {
          const alvo = andar()
          if (alvo.t !== 'txt') falha('Use field("Nome do campo"), com o nome entre aspas.')
          esperar(')')
          return { k: 'ref', nome: alvo.v }
        }
        const args: No[] = []
        if (!(ver().t === 'sinal' && ver().v === ')')) {
          for (;;) {
            args.push(expressao(1))
            if (ver().t === 'sinal' && ver().v === ',') { andar(); continue }
            break
          }
        }
        esperar(')')
        const f = FUNCOES.get(nome)
        if (!f) falha(`A função ${nome} não existe.`)
        const [min, max] = f!.args
        if (args.length < min || args.length > max) falha(`Confira os argumentos de ${f!.sintaxe}.`)
        return { k: 'fn', nome, args }
      }
      if (nome === 'TRUE' || nome === 'VERDADEIRO') return { k: 'lit', v: true }
      if (nome === 'FALSE' || nome === 'FALSO') return { k: 'lit', v: false }
      falha(`“${x.v}” não foi reconhecido. Para citar um campo, use field("${x.v}").`)
    }
    return falha(x.t === 'fim' ? 'A fórmula está incompleta.' : `“${x.v}” está fora de lugar.`)
  }

  if (ver().t === 'fim') falha('Escreva a fórmula.')
  const raiz = expressao(1)
  if (ver().t !== 'fim') falha(`“${ver().v}” está fora de lugar. Falta um operador ou uma vírgula?`)
  return raiz
}

/* ---------- Conversões ---------- */
export const ehData = (v: Valor): v is DataF => typeof v === 'object' && v !== null && !Array.isArray(v)
const vazio = (v: Valor) => v === null || v === '' || (Array.isArray(v) && v.length === 0)

export function dataDeTexto(t: string): DataF | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(T.*)?$/.exec(t.trim())
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t.trim())
  if (!iso && !br) return null
  const [a, m, d] = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : [Number(br![3]), Number(br![2]), Number(br![1])]
  const x = montarData(a, m, d)
  const p = partes(x)
  return p.mes === m && p.dia === d ? x : null
}
function montarData(ano: number, mes: number, dia: number): DataF {
  if (![ano, mes, dia].every(Number.isFinite) || Math.abs(ano) > 9999 || Math.abs(mes) > 120_000 || Math.abs(dia) > 4_000_000) falha('Data fora do intervalo.')
  const d = new Date(Date.UTC(2000, 0, 1))
  d.setUTCFullYear(Math.trunc(ano), Math.trunc(mes) - 1, Math.trunc(dia))
  return { data: Math.round(d.getTime() / 864e5) }
}
function partes(d: DataF) {
  const x = new Date(d.data * 864e5)
  if (Number.isNaN(x.getTime())) falha('Data fora do intervalo.')
  return { ano: x.getUTCFullYear(), mes: x.getUTCMonth() + 1, dia: x.getUTCDate(), semana: x.getUTCDay() }
}
export const dataIso = (d: DataF) => { const p = partes(d); return `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}` }
const dataBr = (d: DataF) => dataIso(d).split('-').reverse().join('/')

function texto(v: Valor): string {
  if (v === null) return ''
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (typeof v === 'number') return v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 10 })
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return v.map(texto).join(', ')
  return dataBr(v)
}
function numero(v: Valor): number {
  if (vazio(v)) return 0
  if (typeof v === 'number') return v
  if (typeof v === 'boolean') return v ? 1 : 0
  if (typeof v === 'string') { const n = Number(v.trim().replace(',', '.')); if (Number.isFinite(n)) return n }
  if (ehData(v)) return falha('Uma data não vira número. Use DAYS(data final, data inicial) para contar dias.')
  return falha(`“${texto(v).slice(0, 40)}” não é um número.`)
}
function logico(v: Valor): boolean {
  if (vazio(v)) return false
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') return !/^(false|falso|não|nao)$/i.test(v.trim())
  return true
}
function data(v: Valor): DataF | null {
  if (vazio(v)) return null
  if (ehData(v)) return v
  if (typeof v === 'string') { const d = dataDeTexto(v); if (d) return d }
  return falha(`“${texto(v).slice(0, 40)}” não é uma data.`)
}
const finito = (n: number) => (Number.isFinite(n) ? n : falha('O resultado não é um número válido.'))
const curto = (t: string) => (t.length > LIMITE_RESULTADO ? falha('O texto do resultado ficou grande demais.') : t)

function comparar(a: Valor, b: Valor): number {
  if (ehData(a) || ehData(b)) return data(a)!.data - data(b)!.data
  const n = (v: Valor) => typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))
  if ((typeof a === 'number' || typeof b === 'number') && n(a) && n(b)) return numero(a) - numero(b)
  return texto(a).localeCompare(texto(b), 'pt-BR', { sensitivity: 'accent' })
}

function operar(op: string, a: Valor, b: Valor): Valor {
  switch (op) {
    case '&': return curto(texto(a) + texto(b))
    case '=': case '==': case '!=': case '<>': {
      const igual = vazio(a) || vazio(b) ? vazio(a) && vazio(b) : typeof a === 'boolean' || typeof b === 'boolean' ? logico(a) === logico(b) : comparar(a, b) === 0
      return op === '=' || op === '==' ? igual : !igual
    }
    case '<': case '<=': case '>': case '>=': {
      // Sem valor de um dos lados não há o que comparar.
      if (vazio(a) || vazio(b)) return false
      const c = comparar(a, b)
      return op === '<' ? c < 0 : op === '<=' ? c <= 0 : op === '>' ? c > 0 : c >= 0
    }
  }
  if (ehData(a) || ehData(b)) {
    if (a === null || b === null) return null
    if (op === '-' && ehData(a) && ehData(b)) return a.data - b.data
    if (op === '+' && ehData(a) && !ehData(b)) return { data: a.data + Math.trunc(numero(b)) }
    if (op === '+' && ehData(b) && !ehData(a)) return { data: b.data + Math.trunc(numero(a)) }
    if (op === '-' && ehData(a)) return { data: a.data - Math.trunc(numero(b)) }
    return falha('Com datas só dá para somar ou tirar dias, ou subtrair uma data de outra.')
  }
  const x = numero(a), y = numero(b)
  if ((op === '/' || op === '%') && y === 0) falha('Divisão por zero.')
  return finito(op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : op === '/' ? x / y : op === '%' ? x % y : x ** y)
}

/* ---------- Funções ---------- */
type Contexto = { hoje: DataF; v: (no: No) => Valor }
export type Funcao = { nome: string; grupo: 'Lógica' | 'Matemática' | 'Texto' | 'Data'; sintaxe: string; descricao: string; args: [number, number]; rodar: (a: No[], c: Contexto) => Valor }

const N = 99
const todos = (a: No[], c: Contexto): Valor[] => a.flatMap((x) => { const v = c.v(x); return Array.isArray(v) ? v : [v] })
const preenchidos = (a: No[], c: Contexto) => todos(a, c).filter((v) => !vazio(v))
const numeros = (a: No[], c: Contexto) => preenchidos(a, c).map(numero)
function extremo(a: No[], c: Contexto, sinal: 1 | -1): Valor {
  const v = preenchidos(a, c)
  if (!v.length) return null
  if (v.some(ehData)) return v.map((x) => data(x)!).reduce((m, x) => ((x.data - m.data) * sinal > 0 ? x : m))
  return v.map(numero).reduce((m, x) => ((x - m) * sinal > 0 ? x : m))
}
function arredondar(a: No[], c: Contexto, como: (n: number) => number): number {
  const casas = a[1] ? Math.max(-12, Math.min(12, Math.trunc(numero(c.v(a[1]))))) : 0
  const f = 10 ** casas, n = numero(c.v(a[0]))
  // O ajuste corrige 1.005 * 100 = 100.49999999999999.
  return finito((Math.sign(n) * como(Math.abs(n) * f * (1 + Number.EPSILON))) / f)
}
const comData = (a: No[], c: Contexto, fn: (d: DataF) => Valor): Valor => { const d = data(c.v(a[0])); return d ? fn(d) : null }
const util = (dia: number, feriados: Set<number>) => { const s = partes({ data: dia }).semana; return s !== 0 && s !== 6 && !feriados.has(dia) }
const feriadosDe = (a: No[], c: Contexto) => new Set(todos(a, c).flatMap((v) => { const d = data(v); return d ? [d.data] : [] }))
function somarMeses(d: DataF, meses: number, fimDoMes: boolean): DataF {
  const p = partes(d)
  const ultimo = partes(montarData(p.ano, p.mes + meses + 1, 0)).dia
  return montarData(p.ano, p.mes + meses, fimDoMes ? ultimo : Math.min(p.dia, ultimo))
}

const f = (nome: string, grupo: Funcao['grupo'], sintaxe: string, descricao: string, args: [number, number], rodar: Funcao['rodar']): Funcao => ({ nome, grupo, sintaxe, descricao, args, rodar })

export const LISTA_DE_FUNCOES: Funcao[] = [
  f('IF', 'Lógica', 'IF(condição, se verdadeiro, se falso)', 'Escolhe um resultado conforme a condição.', [2, 3], (a, c) => (logico(c.v(a[0])) ? c.v(a[1]) : a[2] ? c.v(a[2]) : null)),
  f('IFS', 'Lógica', 'IFS(condição1, valor1, condição2, valor2, …)', 'Primeiro valor cuja condição for verdadeira.', [2, N], (a, c) => { for (let i = 0; i + 1 < a.length; i += 2) if (logico(c.v(a[i]))) return c.v(a[i + 1]); return null }),
  f('SWITCH', 'Lógica', 'SWITCH(valor, caso1, resultado1, …, padrão)', 'Compara um valor com cada caso.', [3, N], (a, c) => {
    const v = c.v(a[0])
    let i = 1
    for (; i + 1 < a.length; i += 2) if (operar('=', v, c.v(a[i])) === true) return c.v(a[i + 1])
    return i < a.length ? c.v(a[i]) : null
  }),
  f('AND', 'Lógica', 'AND(condição1, condição2, …)', 'Verdadeiro se todas forem.', [1, N], (a, c) => a.every((x) => logico(c.v(x)))),
  f('OR', 'Lógica', 'OR(condição1, condição2, …)', 'Verdadeiro se alguma for.', [1, N], (a, c) => a.some((x) => logico(c.v(x)))),
  f('XOR', 'Lógica', 'XOR(condição1, condição2, …)', 'Verdadeiro se um número ímpar delas for.', [1, N], (a, c) => a.filter((x) => logico(c.v(x))).length % 2 === 1),
  f('NOT', 'Lógica', 'NOT(condição)', 'Inverte a condição.', [1, 1], (a, c) => !logico(c.v(a[0]))),
  f('ISBLANK', 'Lógica', 'ISBLANK(valor)', 'Verdadeiro se o campo estiver vazio.', [1, 1], (a, c) => vazio(c.v(a[0]))),
  f('ISEVEN', 'Lógica', 'ISEVEN(número)', 'Verdadeiro se for par.', [1, 1], (a, c) => Math.trunc(numero(c.v(a[0]))) % 2 === 0),
  f('EXACT', 'Lógica', 'EXACT(texto1, texto2)', 'Textos iguais, inclusive maiúsculas.', [2, 2], (a, c) => texto(c.v(a[0])) === texto(c.v(a[1]))),

  f('SUM', 'Matemática', 'SUM(valor1, valor2, …)', 'Soma.', [1, N], (a, c) => finito(numeros(a, c).reduce((s, n) => s + n, 0))),
  f('AVERAGE', 'Matemática', 'AVERAGE(valor1, valor2, …)', 'Média dos valores preenchidos.', [1, N], (a, c) => { const n = numeros(a, c); return n.length ? finito(n.reduce((s, x) => s + x, 0) / n.length) : null }),
  f('MEDIAN', 'Matemática', 'MEDIAN(valor1, valor2, …)', 'Mediana.', [1, N], (a, c) => { const n = numeros(a, c).sort((x, y) => x - y), m = n.length >> 1; return !n.length ? null : n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2 }),
  f('MIN', 'Matemática', 'MIN(valor1, valor2, …)', 'Menor número ou data.', [1, N], (a, c) => extremo(a, c, -1)),
  f('MAX', 'Matemática', 'MAX(valor1, valor2, …)', 'Maior número ou data.', [1, N], (a, c) => extremo(a, c, 1)),
  f('COUNT', 'Matemática', 'COUNT(valor1, valor2, …)', 'Quantos estão preenchidos.', [1, N], (a, c) => preenchidos(a, c).length),
  f('COUNTBLANK', 'Matemática', 'COUNTBLANK(valor1, valor2, …)', 'Quantos estão vazios.', [1, N], (a, c) => todos(a, c).filter(vazio).length),
  f('PRODUCT', 'Matemática', 'PRODUCT(fator1, fator2, …)', 'Multiplica.', [1, N], (a, c) => { const n = numeros(a, c); return n.length ? finito(n.reduce((s, x) => s * x, 1)) : null }),
  f('ROUND', 'Matemática', 'ROUND(valor, casas)', 'Arredonda.', [1, 2], (a, c) => arredondar(a, c, Math.round)),
  f('ROUNDUP', 'Matemática', 'ROUNDUP(valor, casas)', 'Arredonda para cima.', [1, 2], (a, c) => arredondar(a, c, (n) => Math.ceil(n - 1e-9))),
  f('ROUNDDOWN', 'Matemática', 'ROUNDDOWN(valor, casas)', 'Arredonda para baixo.', [1, 2], (a, c) => arredondar(a, c, Math.floor)),
  f('TRUNC', 'Matemática', 'TRUNC(valor, casas)', 'Corta as casas decimais.', [1, 2], (a, c) => arredondar(a, c, Math.trunc)),
  f('ABS', 'Matemática', 'ABS(valor)', 'Tira o sinal de menos.', [1, 1], (a, c) => Math.abs(numero(c.v(a[0])))),
  f('MOD', 'Matemática', 'MOD(dividendo, divisor)', 'Resto da divisão.', [2, 2], (a, c) => operar('%', c.v(a[0]), c.v(a[1]))),
  f('QUOTIENT', 'Matemática', 'QUOTIENT(dividendo, divisor)', 'Parte inteira da divisão.', [2, 2], (a, c) => Math.trunc(operar('/', c.v(a[0]), c.v(a[1])) as number)),
  f('POWER', 'Matemática', 'POWER(base, expoente)', 'Potência.', [2, 2], (a, c) => operar('^', c.v(a[0]), c.v(a[1]))),
  f('SQRT', 'Matemática', 'SQRT(valor)', 'Raiz quadrada.', [1, 1], (a, c) => finito(Math.sqrt(numero(c.v(a[0]))))),
  f('LOG', 'Matemática', 'LOG(valor, base)', 'Logaritmo.', [1, 2], (a, c) => finito(Math.log(numero(c.v(a[0]))) / Math.log(a[1] ? numero(c.v(a[1])) : 10))),

  f('CONCATENATE', 'Texto', 'CONCATENATE(texto1, texto2, …)', 'Junta textos (o mesmo que &).', [1, N], (a, c) => curto(a.map((x) => texto(c.v(x))).join(''))),
  f('UPPER', 'Texto', 'UPPER(texto)', 'Tudo em maiúsculas.', [1, 1], (a, c) => texto(c.v(a[0])).toLocaleUpperCase('pt-BR')),
  f('LOWER', 'Texto', 'LOWER(texto)', 'Tudo em minúsculas.', [1, 1], (a, c) => texto(c.v(a[0])).toLocaleLowerCase('pt-BR')),
  f('PROPER', 'Texto', 'PROPER(texto)', 'Primeira letra de cada palavra maiúscula.', [1, 1], (a, c) => texto(c.v(a[0])).toLocaleLowerCase('pt-BR').replace(/(^|[\s-])(\p{L})/gu, (_m, s: string, l: string) => s + l.toLocaleUpperCase('pt-BR'))),
  f('TRIM', 'Texto', 'TRIM(texto)', 'Tira espaços sobrando.', [1, 1], (a, c) => texto(c.v(a[0])).replace(/\s+/g, ' ').trim()),
  f('LEN', 'Texto', 'LEN(texto)', 'Quantidade de caracteres.', [1, 1], (a, c) => texto(c.v(a[0])).length),
  f('LEFT', 'Texto', 'LEFT(texto, quantos)', 'Começo do texto.', [1, 2], (a, c) => texto(c.v(a[0])).slice(0, a[1] ? Math.max(0, numero(c.v(a[1]))) : 1)),
  f('RIGHT', 'Texto', 'RIGHT(texto, quantos)', 'Fim do texto.', [1, 2], (a, c) => { const t = texto(c.v(a[0])), n = a[1] ? Math.max(0, Math.trunc(numero(c.v(a[1])))) : 1; return n ? t.slice(-n) : '' }),
  f('MID', 'Texto', 'MID(texto, início, quantos)', 'Pedaço do meio (início começa em 1).', [3, 3], (a, c) => { const i = Math.max(1, Math.trunc(numero(c.v(a[1])))) - 1; return texto(c.v(a[0])).slice(i, i + Math.max(0, Math.trunc(numero(c.v(a[2]))))) }),
  f('FIND', 'Texto', 'FIND(procurado, texto)', 'Posição do trecho (diferencia maiúsculas); 0 se não achar.', [2, 3], (a, c) => texto(c.v(a[1])).indexOf(texto(c.v(a[0])), a[2] ? Math.max(0, numero(c.v(a[2])) - 1) : 0) + 1),
  f('SEARCH', 'Texto', 'SEARCH(procurado, texto)', 'Posição do trecho; 0 se não achar.', [2, 3], (a, c) => texto(c.v(a[1])).toLocaleLowerCase('pt-BR').indexOf(texto(c.v(a[0])).toLocaleLowerCase('pt-BR'), a[2] ? Math.max(0, numero(c.v(a[2])) - 1) : 0) + 1),
  f('REPLACE', 'Texto', 'REPLACE(texto, posição, tamanho, novo)', 'Troca um pedaço pela posição.', [4, 4], (a, c) => { const t = texto(c.v(a[0])), i = Math.max(1, Math.trunc(numero(c.v(a[1])))) - 1; return curto(t.slice(0, i) + texto(c.v(a[3])) + t.slice(i + Math.max(0, Math.trunc(numero(c.v(a[2])))))) }),
  f('SUBSTITUTE', 'Texto', 'SUBSTITUTE(texto, antigo, novo)', 'Troca todas as ocorrências.', [3, 3], (a, c) => { const de = texto(c.v(a[1])), t = texto(c.v(a[0])), para = texto(c.v(a[2])); if (!de) return t; const p = t.split(de); if (t.length + (p.length - 1) * para.length > LIMITE_RESULTADO) falha('O texto do resultado ficou grande demais.'); return p.join(para) }),

  f('TODAY', 'Data', 'TODAY()', 'Data de hoje.', [0, 0], (_a, c) => c.hoje),
  f('DATE', 'Data', 'DATE(ano, mês, dia)', 'Monta uma data.', [3, 3], (a, c) => montarData(numero(c.v(a[0])), numero(c.v(a[1])), numero(c.v(a[2])))),
  f('DAYS', 'Data', 'DAYS(data final, data inicial)', 'Dias entre duas datas.', [2, 2], (a, c) => { const fim = data(c.v(a[0])), ini = data(c.v(a[1])); return fim && ini ? fim.data - ini.data : null }),
  f('DATEDIF', 'Data', 'DATEDIF(data inicial, data final, "D"|"M"|"Y")', 'Diferença em dias, meses ou anos completos.', [2, 3], (a, c) => {
    const ini = data(c.v(a[0])), fim = data(c.v(a[1]))
    if (!ini || !fim) return null
    const u = a[2] ? texto(c.v(a[2])).toUpperCase() : 'D'
    if (u === 'D') return fim.data - ini.data
    if (u !== 'M' && u !== 'Y') falha('Em DATEDIF use "D", "M" ou "Y".')
    const sinal = fim.data >= ini.data ? 1 : -1
    const [x, y] = sinal > 0 ? [partes(ini), partes(fim)] : [partes(fim), partes(ini)]
    const meses = (y.ano - x.ano) * 12 + y.mes - x.mes - (y.dia < x.dia ? 1 : 0)
    return sinal * (u === 'M' ? meses : Math.trunc(meses / 12)) || 0
  }),
  f('YEAR', 'Data', 'YEAR(data)', 'Ano.', [1, 1], (a, c) => comData(a, c, (d) => partes(d).ano)),
  f('MONTH', 'Data', 'MONTH(data)', 'Mês (1 a 12).', [1, 1], (a, c) => comData(a, c, (d) => partes(d).mes)),
  f('DAY', 'Data', 'DAY(data)', 'Dia do mês.', [1, 1], (a, c) => comData(a, c, (d) => partes(d).dia)),
  f('WEEKDAY', 'Data', 'WEEKDAY(data)', 'Dia da semana (1 = domingo).', [1, 1], (a, c) => comData(a, c, (d) => partes(d).semana + 1)),
  f('WEEKNUM', 'Data', 'WEEKNUM(data)', 'Semana do ano.', [1, 1], (a, c) => comData(a, c, (d) => { const jan = montarData(partes(d).ano, 1, 1); return Math.floor((d.data - jan.data + partes(jan).semana) / 7) + 1 })),
  f('EDATE', 'Data', 'EDATE(data, meses)', 'Soma meses.', [2, 2], (a, c) => comData(a, c, (d) => somarMeses(d, Math.trunc(numero(c.v(a[1]))), false))),
  f('EOMONTH', 'Data', 'EOMONTH(data, meses)', 'Último dia do mês, somando meses.', [2, 2], (a, c) => comData(a, c, (d) => somarMeses(d, Math.trunc(numero(c.v(a[1]))), true))),
  f('NETWORKDAYS', 'Data', 'NETWORKDAYS(início, fim, feriados…)', 'Dias úteis entre as datas, contando as duas.', [2, N], (a, c) => {
    const ini = data(c.v(a[0])), fim = data(c.v(a[1]))
    if (!ini || !fim) return null
    if (Math.abs(fim.data - ini.data) > 36_600) falha('Intervalo grande demais para contar dias úteis.')
    const feriados = feriadosDe(a.slice(2), c)
    let n = 0
    for (let d = Math.min(ini.data, fim.data); d <= Math.max(ini.data, fim.data); d++) if (util(d, feriados)) n++
    return fim.data >= ini.data ? n : -n
  }),
  f('WORKDAY', 'Data', 'WORKDAY(data, dias úteis, feriados…)', 'Data depois de tantos dias úteis.', [2, N], (a, c) => comData(a, c, (d) => {
    let falta = Math.trunc(numero(c.v(a[1])))
    if (Math.abs(falta) > 10_000) falha('Quantidade de dias úteis grande demais.')
    const feriados = feriadosDe(a.slice(2), c), passo = Math.sign(falta)
    let dia = d.data
    for (let voltas = 0; falta !== 0 && voltas < 40_000; voltas++) { dia += passo; if (util(dia, feriados)) falta -= passo }
    return { data: dia }
  })),
]

const FUNCOES = new Map(LISTA_DE_FUNCOES.map((x) => [x.nome, x]))

export const OPERADORES_DA_AJUDA: [string, string][] = [
  ['+', 'Somar (ou somar dias a uma data)'], ['-', 'Subtrair (entre datas, dá os dias)'], ['*', 'Multiplicar'], ['/', 'Dividir'], ['^', 'Potência'], ['%', 'Porcentagem (10%)'],
  ['&', 'Juntar textos'], ['=', 'Igual'], ['!=', 'Diferente'], ['<', 'Menor'], ['<=', 'Menor ou igual'], ['>', 'Maior'], ['>=', 'Maior ou igual'],
]

/* ---------- Uso ---------- */
function percorrer(no: No, visitar: (n: No) => void): void {
  visitar(no)
  if (no.k === 'menos' || no.k === 'porcento') percorrer(no.a, visitar)
  if (no.k === 'op') { percorrer(no.a, visitar); percorrer(no.b, visitar) }
  if (no.k === 'fn') no.args.forEach((x) => percorrer(x, visitar))
}

const mensagem = (e: unknown) => (e instanceof ErroDeFormula ? e.message : 'Não foi possível calcular esta fórmula.')

/** `hoje` no formato AAAA-MM-DD. */
export function avaliarFormula(formula: string, resolver: Resolver, hoje: string): Resultado {
  try {
    const contexto: Contexto = {
      hoje: dataDeTexto(hoje) ?? montarData(1970, 1, 1),
      v: (no) => {
        switch (no.k) {
          case 'lit': return no.v
          case 'ref': { const v = resolver(no.nome); return v === undefined ? falha(`O campo “${no.nome.replace(/^#.*/, 'removido')}” não existe.`) : v }
          case 'menos': { const v = contexto.v(no.a); return v === null ? null : -numero(v) }
          case 'porcento': return numero(contexto.v(no.a)) / 100
          case 'op': return operar(no.op, contexto.v(no.a), contexto.v(no.b))
          case 'fn': return FUNCOES.get(no.nome)!.rodar(no.args, contexto)
        }
      },
    }
    return { ok: true, valor: contexto.v(montar(formula)) }
  } catch (e) {
    return { ok: false, erro: mensagem(e) }
  }
}

/** Confere a escrita e os campos citados, sem precisar de uma tarefa. Devolve o problema ou null. */
export function conferirFormula(formula: string, existe: (referencia: string) => boolean): string | null {
  try {
    let erro: string | null = null
    percorrer(montar(formula), (n) => { if (!erro && n.k === 'ref' && !existe(n.nome)) erro = `O campo “${n.nome}” não existe.` })
    return erro
  } catch (e) {
    return mensagem(e)
  }
}

/** Troca cada citação de campo (field("…") ou {…}) pelo que `novo` devolver; null mantém como está. */
export function trocarReferencias(formula: string, novo: (referencia: string) => string | null): string {
  let s: Simbolo[]
  try { s = separar(formula) } catch { return formula }
  let saida = '', ate = 0
  for (let i = 0; i < s.length; i++) {
    const x = s[i]
    let nome: string | null = null, fim = x.ate
    if (x.t === 'ref') nome = x.v
    else if (x.t === 'nome' && x.v.toUpperCase() === 'FIELD' && s[i + 1]?.v === '(' && s[i + 2]?.t === 'txt' && s[i + 3]?.v === ')') { nome = s[i + 2].v; fim = s[i + 3].ate; i += 3 }
    if (nome === null) continue
    const troca = novo(nome)
    if (troca === null) continue
    saida += formula.slice(ate, x.de) + citar(troca)
    ate = fim
  }
  return saida + formula.slice(ate)
}
export const citar = (nome: string) => `field("${nome.replace(/["\\]/g, '\\$&')}")`

/* ---------- Apresentação ---------- */
export type FormatoFormula = { formato?: 'auto' | 'numero' | 'moeda' | 'percentual'; decimals?: number; currency?: string }

export function formatarResultado(v: Valor, o: FormatoFormula = {}): string {
  if (v === null || v === '' || (Array.isArray(v) && !v.length)) return '—'
  if (typeof v === 'number') {
    const casas = o.decimals == null ? undefined : Math.max(0, Math.min(8, Math.trunc(o.decimals)))
    const fixo = casas === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: casas, maximumFractionDigits: casas }
    if (o.formato === 'moeda') return v.toLocaleString('pt-BR', { style: 'currency', currency: o.currency ?? 'BRL', ...(casas === undefined ? {} : fixo) })
    if (o.formato === 'percentual') return `${(v * 100).toLocaleString('pt-BR', fixo)}%`
    return v.toLocaleString('pt-BR', fixo)
  }
  return texto(v)
}

/** Chave para ordenar a coluna pelo resultado. */
export const chaveDeOrdem = (v: Valor): number | string => (typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : v === null ? '' : ehData(v) ? v.data : texto(v))

/** Modelos prontos do editor. */
export const MODELOS_DE_FORMULA: { nome: string; formula: string }[] = [
  {
    nome: 'Prazo (atrasado, vence hoje ou faltam dias)',
    formula: 'IFS(field("Concluída"), "Concluída", ISBLANK(field("Vencimento")), "Sem data", DAYS(field("Vencimento"), TODAY()) < 0, "Atrasado " & ABS(DAYS(field("Vencimento"), TODAY())) & " dia(s)", DAYS(field("Vencimento"), TODAY()) = 0, "Vence hoje", TRUE, "Faltam " & DAYS(field("Vencimento"), TODAY()) & " dia(s)")',
  },
  { nome: 'Dias até o vencimento', formula: 'DAYS(field("Vencimento"), TODAY())' },
  { nome: 'Duração em dias (início ao vencimento)', formula: 'DAYS(field("Vencimento"), field("Início"))' },
  { nome: 'Dias úteis até o vencimento', formula: 'NETWORKDAYS(TODAY(), field("Vencimento"))' },
  { nome: 'Tempo que ainda sobra (horas)', formula: 'ROUND(field("Tempo estimado") - field("Tempo rastreado"), 1)' },
]
