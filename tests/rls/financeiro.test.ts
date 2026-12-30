import { beforeAll, describe, expect, it } from 'vitest'
import { criarBanco, executar, ler, type Banco } from '../ajuda/banco'
import { criarUsuario } from '../ajuda/cenario'

describe('financeiro: só o dono vê; o que vem do banco é só leitura', () => {
  let db: Banco
  const c = { admin: '', gestor: '', membro: '' }
  beforeAll(async () => {
    db = await criarBanco()
    c.admin = await criarUsuario(db, { role: 'admin' })
    c.gestor = await criarUsuario(db, { role: 'gestor' })
    c.membro = await criarUsuario(db, { role: 'membro' })
    await db.query(`insert into bank_transactions (external_id, occurred_at, amount_cents, kind) values ('t1', now(), 1000, 'receita')`)
    await db.query(`insert into finance_entries (kind, category, amount_cents, occurred_on) values ('entrada', 'Mensalidade', 5000, current_date)`)
  })
  const sel = (u: string, tabela: string) => ler(db, u, `select 1 from ${tabela}`).then((l) => l.length)

  it('sem dono definido: lançamentos seguem com os admins e o banco não aparece', async () => {
    expect(await sel(c.admin, 'finance_entries')).toBe(1)
    expect(await sel(c.admin, 'bank_transactions')).toBe(0)
  })

  it('com o dono definido: só ele', async () => {
    await db.query(`update profiles set role = 'admin' where id = $1`, [c.gestor])
    await db.query('insert into finance_owner values ($1)', [c.admin])
    expect([await sel(c.admin, 'bank_transactions'), await sel(c.admin, 'finance_entries')]).toEqual([1, 1])
    expect([await sel(c.gestor, 'bank_transactions'), await sel(c.gestor, 'finance_entries')]).toEqual([0, 0])
    expect(await sel(c.membro, 'bank_transactions')).toBe(0)
  })

  it('nem o dono altera o que veio do banco', async () => {
    await expect(executar(db, c.admin, `update bank_transactions set amount_cents = 1`)).rejects.toThrow()
    await expect(executar(db, c.admin, `delete from bank_transactions`)).rejects.toThrow()
    await expect(executar(db, c.admin, `insert into bank_transactions (external_id, occurred_at, amount_cents, kind) values ('t2', now(), 1, 'receita')`)).rejects.toThrow()
  })

  it('o dono cadastra previsões; os outros não', async () => {
    const inserir = `insert into finance_pipeline (name, amount_cents, expected_on) values ('Proposta', 100, current_date)`
    expect(await executar(db, c.admin, inserir)).toBe(1)
    await expect(executar(db, c.gestor, inserir)).rejects.toThrow()
  })
})
