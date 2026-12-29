import { describe, expect, it } from 'vitest'
import { calcularCampoDeFormula, formulaParaEditar, formulaParaGravar, type AmbienteDeFormula } from '@/dominio/formula-campos'
import { MODELOS_DE_FORMULA, avaliarFormula, conferirFormula, formatarResultado } from '@/dominio/formulas'

const HOJE = '2026-12-29'
const conta = (f: string) => {
  const r = avaliarFormula(f, () => undefined, HOJE)
  return r.ok ? formatarResultado(r.valor) : `erro: ${r.erro}`
}

const ambiente = (vencimento: string | null, concluida = false): AmbienteDeFormula => ({
  hoje: HOJE,
  tarefa: { titulo: 'Post', vencimento, concluida, inicio: '2026-12-20', estimativaHoras: 5, rastreadoHoras: 2 },
  campos: [
    { id: '11111111-1111-4111-8111-111111111111', nome: 'Valor', tipo: 'money' },
    { id: '22222222-2222-4222-8222-222222222222', nome: 'Dobro', tipo: 'formula', formula: 'field("Valor") * 2' },
  ],
  valorDe: () => 100,
})
const noCampo = (formula: string, amb = ambiente('2027-01-02')) => {
  const r = calcularCampoDeFormula({ id: 'f', nome: 'F', tipo: 'formula', formula }, amb)
  return r.ok ? formatarResultado(r.valor) : `erro: ${r.erro}`
}

describe('fórmulas', () => {
  it('faz as contas e respeita a ordem das operações', () => {
    expect(conta('1 + 2 * 3')).toBe('7')
    expect(conta('(1 + 2) * 3')).toBe('9')
    expect(conta('2 ^ 3 ^ 2')).toBe('512')
    expect(conta('200 * 10%')).toBe('20')
    expect(conta('ROUND(10 / 3, 2)')).toBe('3,33')
  })

  it('tem as funções do ClickUp', () => {
    expect(conta('IF(2 > 1, "sim", "não")')).toBe('sim')
    expect(conta('SUM(1, 2, 3)')).toBe('6')
    expect(conta('AVERAGE(2, 4)')).toBe('3')
    expect(conta('MIN(4, 2) + MAX(4, 2)')).toBe('6')
    expect(conta('DAYS(DATE(2027, 1, 5), TODAY())')).toBe('7')
    expect(conta('DATEDIF(DATE(2026, 1, 1), DATE(2026, 3, 1), "M")')).toBe('2')
    expect(conta('CONCATENATE("a", "-", 1)')).toBe('a-1')
    expect(conta('NETWORKDAYS(DATE(2026, 12, 28), DATE(2027, 1, 3))')).toBe('5')
  })

  it('explica o erro em vez de executar o que não conhece', () => {
    for (const f of ['1 / 0', 'alert(1)', 'constructor', '"a" +', 'field("Nada")', '('.repeat(500), 'process.exit()']) expect(conta(f)).toMatch(/^erro: /)
    expect(conferirFormula('field("Nada") + 1', () => false)).toMatch(/Nada/)
    expect(conferirFormula('SUM(1, 2)', () => false)).toBeNull()
  })

  it('usa campos da lista, da tarefa e outras fórmulas', () => {
    expect(noCampo('field("Valor") + field("Dobro")')).toBe('300')
    expect(noCampo('DAYS(field("Vencimento"), TODAY())')).toBe('4')
    expect(noCampo('field("Tempo estimado") - field("Tempo rastreado")')).toBe('3')
    expect(noCampo('')).toBe('4')
  })

  it('modelo Prazo: faltam, vence hoje, atrasado, sem data e concluída', () => {
    const prazo = MODELOS_DE_FORMULA[0].formula
    expect(noCampo(prazo)).toBe('Faltam 4 dia(s)')
    expect(noCampo(prazo, ambiente(HOJE))).toBe('Vence hoje')
    expect(noCampo(prazo, ambiente('2026-12-27'))).toBe('Atrasado 2 dia(s)')
    expect(noCampo(prazo, ambiente(null))).toBe('Sem data')
    expect(noCampo(prazo, ambiente(null, true))).toBe('Concluída')
    for (const m of MODELOS_DE_FORMULA) expect(noCampo(m.formula)).not.toMatch(/^erro/)
  })

  it('grava o id do campo, para renomear não quebrar', () => {
    const campos = ambiente(null).campos
    const gravada = formulaParaGravar('field("valor") + 1', campos)
    expect(gravada).toBe(`field("#${campos[0].id}") + 1`)
    expect(formulaParaEditar(gravada, [{ id: campos[0].id, nome: 'Preço' }])).toBe('field("Preço") + 1')
  })

  it('percebe fórmula que volta para ela mesma', () => {
    const amb = ambiente(null)
    amb.campos.push({ id: 'a', nome: 'A', tipo: 'formula', formula: 'field("B")' }, { id: 'b', nome: 'B', tipo: 'formula', formula: 'field("A")' })
    expect(noCampo('field("A")', amb)).toMatch(/ela mesma/)
  })
})
