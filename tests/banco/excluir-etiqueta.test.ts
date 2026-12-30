import { expect, it } from 'vitest'
import type { Supabase } from '@/infra/supabase/servidor'
import { excluir } from '@/servicos/etiquetas'
import { criarBanco, executar, ler } from '../ajuda/banco'
import { adicionarMembro, criarLista, criarTarefa, criarUsuario, idEspaco, idInterno } from '../ajuda/cenario'

it('excluir a etiqueta a tira de todas as tarefas; membro não exclui, gestor do espaço exclui', async () => {
  const db = await criarBanco()
  const [espaco, cliente, admin, gestor, membro] = await Promise.all([idEspaco(db, 'Conteúdo'), idInterno(db), criarUsuario(db, { role: 'admin' }), criarUsuario(db, { role: 'membro' }), criarUsuario(db, { role: 'membro' })])
  await adicionarMembro(db, espaco, gestor, 'gestor')
  await adicionarMembro(db, espaco, membro, 'membro')
  const lista = await criarLista(db, { spaceId: espaco, clientId: cliente })
  const tarefas = [await criarTarefa(db, { listId: lista, responsaveis: [admin] }), await criarTarefa(db, { listId: lista, responsaveis: [admin] })]
  const etiqueta = (await db.query<{ id: string }>(`insert into tags (space_id, name) values ($1, 'Urgente') returning id`, [espaco])).rows[0].id
  for (const t of tarefas) await db.query(`insert into task_tags (task_id, tag_id) values ($1, $2)`, [t, etiqueta])

  expect(await executar(db, membro, `delete from tags where id = $1`, [etiqueta])).toBe(0)
  expect(await executar(db, gestor, `delete from tags where id = $1`, [etiqueta])).toBe(1)
  expect(await ler(db, admin, `select 1 from task_tags where tag_id = $1`, [etiqueta])).toEqual([])
  expect(await ler(db, admin, `select id from tasks where id = any($1)`, [tarefas])).toHaveLength(2)
})

it('quem não gere o espaço recebe o motivo e nada é apagado', async () => {
  const sb = { rpc: async () => ({ data: false, error: null }), from: () => { throw new Error('não deveria mexer nas tabelas') } } as unknown as Supabase
  await expect(excluir(sb, 'espaco', 'Urgente')).rejects.toMatchObject({ code: 'P0001' })
})
