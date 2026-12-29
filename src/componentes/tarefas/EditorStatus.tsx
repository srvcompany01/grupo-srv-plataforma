'use client'

import { Ic } from '@/componentes/app/Ic'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/componentes/ui/dialog'
import { ROTULO_CATEGORIA, type Categoria, type StatusLista } from '@/dominio/tarefas'
import { botaoFantasma, botaoPrimario, campo } from '@/lib/ui'
import {
  atualizarStatusAcao,
  criarStatusAcao,
  removerStatusAcao,
  reposicionarStatusAcao,
} from '@/acoes/tarefas'
import { avisar } from './avisar'
import { BotaoCorEmJanela } from '@/components/ui/seletor-cor-janela'
import { criarStatusComEfeitoAcao, definirAparenciaAcao } from '@/acoes/aparencia'
import type { Aparencia } from '@/dominio/aparencia'
import { aparenciaDe, guardarAparencia } from '@/lib/aparencia'

type S = StatusLista & { posicao: string }

export function EditorStatus({ listaId, status, aoFechar, aoMudar }: { listaId: string; status: S[]; /** Com `aoFechar`, a janela já abre e não tem botão próprio. */ aoFechar?: () => void; aoMudar?: () => void }) {
  const [pendente, iniciar] = useTransition()
  const confirmar = useConfirmar()
  const [novo, setNovo] = useState({ nome: '', cor: '#7c3aed', aparencia: null as Aparencia | null, categoria: 'in_progress' as Categoria })
  const rodar = (fn: () => Promise<Parameters<typeof avisar>[0]>) => iniciar(async () => { if (avisar(await fn())) aoMudar?.() })

  /** A cor vai para o status; o efeito (vidro ou degradê) fica no mapa de aparência. */
  function trocarCor(s: S, cor: string, aparencia: Aparencia | null) {
    const chave = `status:${s.id}`
    const mudouEfeito = JSON.stringify(aparenciaDe(chave) ?? null) !== JSON.stringify(aparencia)
    rodar(async () => {
      const r = cor !== s.cor ? await atualizarStatusAcao(s.id, { cor }) : null
      if (r?.erro || !mudouEfeito) return r
      const efeito = await definirAparenciaAcao(chave, aparencia)
      if (!efeito?.erro) guardarAparencia(chave, aparencia)
      return efeito
    })
  }

  function mover(i: number, direcao: -1 | 1) {
    const alvo = i + direcao
    if (alvo < 0 || alvo >= status.length) return
    const [antes, depois] = direcao < 0 ? [status[alvo - 1], status[alvo]] : [status[alvo], status[alvo + 1]]
    rodar(() => reposicionarStatusAcao(status[i].id, antes?.posicao ?? null, depois?.posicao ?? null))
  }

  return (
    <Dialog {...(aoFechar ? { open: true, onOpenChange: (v: boolean) => { if (!v) aoFechar() } } : {})}>
      {!aoFechar && <DialogTrigger className="botao botao-fantasma botao-mini"><Ic n="adjust" s={16} />Editar status</DialogTrigger>}
      <DialogContent className="max-w-lg">
        <DialogTitle>Status da lista</DialogTitle>
        <div className="space-y-2">
          {status.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2">
              <BotaoCorEmJanela rotulo={`Cor de ${s.nome}`} cor={s.cor} aparencia={aparenciaDe(`status:${s.id}`)} aoConcluir={(cor, a) => trocarCor(s, cor, a)} />
              <input
                defaultValue={s.nome}
                aria-label="Nome"
                onBlur={(e) => e.target.value.trim() && e.target.value !== s.nome && rodar(() => atualizarStatusAcao(s.id, { nome: e.target.value.trim() }))}
                className={campo}
              />
              <select
                defaultValue={s.categoria}
                aria-label="Categoria"
                onChange={(e) => rodar(() => atualizarStatusAcao(s.id, { categoria: e.target.value as Categoria }))}
                className={`${campo} w-36`}
              >
                {(Object.keys(ROTULO_CATEGORIA) as Categoria[]).map((c) => (
                  <option key={c} value={c}>
                    {ROTULO_CATEGORIA[c]}
                  </option>
                ))}
              </select>
              <button aria-label="Subir" disabled={pendente} onClick={() => mover(i, -1)} className={botaoFantasma}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button aria-label="Descer" disabled={pendente} onClick={() => mover(i, 1)} className={botaoFantasma}>
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                aria-label="Remover"
                disabled={pendente}
                onClick={async () => {
                  const destino = status.find((o) => o.id !== s.id && o.categoria === 'todo') ?? status.find((o) => o.id !== s.id)
                  if (destino && (await confirmar({ titulo: `Remover "${s.nome}"?`, descricao: `As tarefas dele vão para "${destino.nome}".`, confirmar: 'Remover', perigo: true }))) {
                    rodar(() => removerStatusAcao(s.id, destino.id))
                  }
                }}
                className={botaoFantasma}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            rodar(async () => {
              const r = novo.aparencia
                ? await criarStatusComEfeitoAcao(listaId, novo.nome, novo.cor, novo.categoria, novo.aparencia)
                : await criarStatusAcao(listaId, novo.nome, novo.cor, novo.categoria)
              if (!r?.erro) setNovo({ ...novo, nome: '' })
              return r
            })
          }}
          className="flex items-center gap-2 border-t border-borda pt-3"
        >
          <BotaoCorEmJanela rotulo="Cor do novo status" cor={novo.cor} aparencia={novo.aparencia} aoMudar={(cor, aparencia) => setNovo((n) => ({ ...n, cor, aparencia }))} />
          <input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} placeholder="Novo status" className={campo} />
          <select
            value={novo.categoria}
            onChange={(e) => setNovo({ ...novo, categoria: e.target.value as Categoria })}
            aria-label="Categoria"
            className={`${campo} w-36`}
          >
            {(Object.keys(ROTULO_CATEGORIA) as Categoria[]).map((c) => (
              <option key={c} value={c}>
                {ROTULO_CATEGORIA[c]}
              </option>
            ))}
          </select>
          <button disabled={pendente || !novo.nome.trim()} className={botaoPrimario}>
            Adicionar
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
