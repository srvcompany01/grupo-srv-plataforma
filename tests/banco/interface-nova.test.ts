import { describe, expect, it } from 'vitest'
import { comoUsuario, criarBanco, type Banco } from '../ajuda/banco'
import { criarCliente, criarLista, criarTarefa, criarUsuario, statusDaLista } from '../ajuda/cenario'

async function montar() {
  const db = await criarBanco()
  const ana = await criarUsuario(db, { role: 'admin' })
  const bia = await criarUsuario(db, { role: 'admin' })
  const fora = await criarUsuario(db, { role: 'cliente' })
  const cliente = await criarCliente(db, 'Acme')
  const lista = await criarLista(db, { spaceId: null, clientId: cliente })
  const tarefa = await criarTarefa(db, { listId: lista, responsaveis: [ana] })
  return { db, ana, bia, fora, lista, tarefa }
}
const regras = (db: Banco, lista: string, valor: unknown) =>
  db.query(`insert into interface_dados (escopo, alvo, chave, valor) values ('lista', $1, 'automacoes', $2)`, [lista, JSON.stringify(valor)])
const avisos = async (db: Banco, user: string, kind: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from notifications where user_id = $1 and kind = $2`, [user, kind])).rows[0].n

describe('dados da interface nova', () => {
  it('equipe grava na tarefa; cliente não lê nem grava; o que é de uma pessoa é só dela', async () => {
    const { db, ana, bia, fora, tarefa } = await montar()
    await comoUsuario(db, ana, (tx) => tx.query(`insert into interface_dados (escopo, alvo, chave, valor) values ('tarefa', $1, 'checklist', '[1]')`, [tarefa]))
    await comoUsuario(db, ana, (tx) => tx.query(`insert into interface_dados (escopo, alvo, chave, valor) values ('pessoa', $1, 'rascunhos', '[]')`, [ana]))
    expect((await comoUsuario(db, bia, (tx) => tx.query(`select chave from interface_dados`))).rows).toEqual([{ chave: 'checklist' }])
    expect((await comoUsuario(db, fora, (tx) => tx.query(`select chave from interface_dados`))).rows).toEqual([])
    await expect(comoUsuario(db, fora, (tx) => tx.query(`insert into interface_dados (escopo, alvo, chave, valor) values ('tarefa', $1, 'x', '1')`, [tarefa]))).rejects.toThrow()
    await expect(comoUsuario(db, bia, (tx) => tx.query(`insert into interface_dados (escopo, alvo, chave, valor) values ('pessoa', $1, 'x', '1')`, [ana]))).rejects.toThrow()
  })

  it('seguir avisa de comentário novo; deixar de seguir para de avisar', async () => {
    const { db, ana, bia, tarefa } = await montar()
    const comentar = () => comoUsuario(db, ana, (tx) => tx.query(`select criar_comentario($1, 'oi', true)`, [tarefa]))
    await comoUsuario(db, bia, (tx) => tx.query(`select seguir_tarefa($1, true)`, [tarefa]))
    await comentar()
    expect(await avisos(db, bia, 'seguindo')).toBe(1)
    await comoUsuario(db, bia, (tx) => tx.query(`select seguir_tarefa($1, false)`, [tarefa]))
    await comentar()
    expect(await avisos(db, bia, 'seguindo')).toBe(1)
  })

  it('só quem escreveu atribui o comentário, e a pessoa é avisada', async () => {
    const { db, ana, bia, tarefa } = await montar()
    const id = (await comoUsuario(db, ana, (tx) => tx.query<{ c: string }>(`select criar_comentario($1, 'revisar', true) as c`, [tarefa]))).rows[0].c
    await expect(comoUsuario(db, bia, (tx) => tx.query(`select atribuir_comentario($1, $2)`, [id, bia]))).rejects.toThrow()
    await comoUsuario(db, ana, (tx) => tx.query(`select atribuir_comentario($1, $2)`, [id, bia]))
    expect((await db.query(`select assigned_to from comments where id = $1`, [id])).rows).toEqual([{ assigned_to: bia }])
    expect(await avisos(db, bia, 'atribuido')).toBe(1)
  })

  it('automação: ao mudar o status, atribui, cria subtarefa e avisa; regra desligada não roda', async () => {
    const { db, ana, bia, lista, tarefa } = await montar()
    const status = await statusDaLista(db, lista)
    const alvo = status[1].id
    await regras(db, lista, [
      { id: '1', ligada: true, quando: 'status', statusId: alvo, entao: 'atribuir', pessoaId: bia },
      { id: '2', ligada: true, quando: 'status', statusId: alvo, entao: 'subtarefa', texto: 'Revisar' },
      { id: '3', ligada: true, quando: 'status', statusId: alvo, entao: 'avisar' },
      { id: '4', ligada: false, quando: 'status', statusId: alvo, entao: 'subtarefa', texto: 'Não' },
      { id: '5', ligada: true, quando: 'status', statusId: alvo, entao: 'status', paraStatusId: 'não existe' },
    ])
    await comoUsuario(db, ana, (tx) => tx.query(`update tasks set status_id = $2 where id = $1`, [tarefa, alvo]))
    expect((await db.query(`select title from tasks where parent_task_id = $1`, [tarefa])).rows).toEqual([{ title: 'Revisar' }])
    expect((await db.query(`select count(*)::int as n from task_assignees where task_id = $1`, [tarefa])).rows).toEqual([{ n: 2 }])
    expect(await avisos(db, bia, 'automacao')).toBe(1)
  })

  it('automação: ao criar tarefa e no dia do vencimento', async () => {
    const { db, ana, lista } = await montar()
    const status = await statusDaLista(db, lista)
    await regras(db, lista, [
      { id: '1', ligada: true, quando: 'criada', entao: 'status', paraStatusId: status[1].id },
      { id: '2', ligada: true, quando: 'vence_hoje', entao: 'avisar' },
    ])
    const nova = await criarTarefa(db, { listId: lista, responsaveis: [ana] })
    expect((await db.query(`select status_id from tasks where id = $1`, [nova])).rows).toEqual([{ status_id: status[1].id }])
    await db.query(`update tasks set due_date = '2026-12-29' where id = $1`, [nova])
    await db.query(`select automacoes_do_dia('2026-12-29')`)
    expect(await avisos(db, ana, 'automacao')).toBe(1)
  })

  it('automação: envia a mensagem no canal da lista em nome de quem mexeu na tarefa', async () => {
    const { db, ana, lista, tarefa } = await montar()
    const status = await statusDaLista(db, lista)
    const canal = (await db.query<{ id: string }>(`insert into chat_channels (name) values ('lista-teste') returning id`)).rows[0].id
    await regras(db, lista, [{ id: '1', ligada: true, quando: 'status', statusId: status[1].id, entao: 'canal', canalId: canal, texto: 'Pronto' }])
    await comoUsuario(db, ana, (tx) => tx.query(`update tasks set status_id = $2 where id = $1`, [tarefa, status[1].id]))
    expect((await db.query(`select author_id, body from chat_messages where channel_id = $1`, [canal])).rows).toEqual([{ author_id: ana, body: 'Automação: Pronto' }])
  })
})
