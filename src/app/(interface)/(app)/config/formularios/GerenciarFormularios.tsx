'use client'

import { Archive, BarChart3, Copy, CopyPlus, ExternalLink, PencilLine, Plus } from 'lucide-react'
import { useState, useTransition } from 'react'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Grid, Toolbar } from '@/components/blocks'
import { useApp } from '@/components/shell/app-context'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Badge } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { SearchInput, Select, Switch } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import { configuracaoFormulario } from '@/dominio/formularios'
import type { DadosFormularios, Formulario } from '@/servicos/formularios'
import { alternarFormularioAcao, arquivarFormularioAcao, duplicarFormularioAcao } from '@/acoes/config/formularios'
import { EstudioFormulario, type Aba } from './EstudioFormulario'

export function GerenciarFormularios({ formularios, listas, clientes, equipe }: DadosFormularios) {
  const [editando, setEditando] = useState<{ form: Formulario | null; aba?: Aba } | null>(null)
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState('todos')
  const [pendente, iniciar] = useTransition()
  const confirmar = useConfirmar()
  const { client } = useApp()
  const caminhos = new Map(listas.map((l) => [l.id, l.caminho]))
  const pessoas = new Map(equipe.map((p) => [p.id, p.nome]))
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const visiveis = formularios.filter((f) =>
    (client === 'all' || !f.clienteId || f.clienteId === client) && (status === 'todos' || (status === 'ativos' ? f.ativo : !f.ativo)) &&
    [f.nome, f.descricao, caminhos.get(f.listaId), f.landing].some((v) => v?.toLocaleLowerCase('pt-BR').includes(termo)),
  )
  const podeCriar = listas.length > 0 && equipe.length > 0
  const ativos = formularios.filter((f) => f.ativo).length

  const copiar = async (f: Formulario) => {
    try {
      await navigator.clipboard.writeText(f.urlPublica ?? `${window.location.origin}/f/${f.token}`)
      avisar({ ok: 'Link copiado.' }, true)
    } catch {
      avisar({ erro: 'Não foi possível copiar. Abra o formulário e copie o endereço do navegador.' })
    }
  }
  const arquivar = async (f: Formulario) => {
    if (!(await confirmar({ titulo: `Arquivar "${f.nome}"?`, descricao: 'O link deixa de funcionar. As tarefas já criadas continuam nas listas.', confirmar: 'Arquivar', perigo: true }))) return
    iniciar(async () => void avisar(await arquivarFormularioAcao(f.id), true))
  }

  if (editando) return <EstudioFormulario key={editando.form?.id ?? 'novo'} formulario={editando.form} abaInicial={editando.aba} dados={{ listas, clientes, equipe }} aoFechar={() => setEditando(null)} />

  const novo = () => setEditando({ form: null })
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        <SearchInput aria-label="Buscar formulários" placeholder="Buscar formulário" className="w-56 max-sm:w-full" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <span className="w-44"><Select aria-label="Filtrar por status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="todos">Todos os status</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option></Select></span>
        <span className="text-xs text-muted" aria-live="polite">{visiveis.length} de {formularios.length} · {ativos} {ativos === 1 ? 'ativo' : 'ativos'}</span>
        <Button variant="primary" icon={Plus} className="ml-auto" disabled={!podeCriar || pendente} onClick={novo}>Novo formulário</Button>
      </Toolbar>
      {!podeCriar && <p className="rounded-lg bg-warn-bg px-3 py-2 text-warn" role="status">{!listas.length ? 'Crie uma lista antes de montar um formulário.' : 'Cadastre uma pessoa ativa na equipe para receber as tarefas.'}</p>}
      {!visiveis.length ? (
        <Card><EmptyState title="Nenhum formulário" text="Crie o primeiro formulário ou mude o cliente." action={<Button variant="primary" disabled={!podeCriar} onClick={novo}>Novo formulário</Button>} /></Card>
      ) : (
        <Grid min="17rem">
          {visiveis.map((f) => {
            const estado = !f.publicadoEm ? 'Rascunho' : f.ativo ? 'Publicado' : 'Inativo'
            return (
              <article key={f.id} aria-label={f.nome} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-surface">
                <button type="button" disabled={pendente} aria-label={`Editar ${f.nome}`} onClick={() => setEditando({ form: f })} className="flex h-24 items-end justify-between gap-2 p-3 text-left text-white" style={{ background: `linear-gradient(135deg, ${configuracaoFormulario(f.configuracao).corBotao}, #1c1d22 140%)` }}>
                  <span className="min-w-0 text-base font-semibold leading-tight [overflow-wrap:anywhere]">{f.nome}</span><PencilLine size={16} aria-hidden />
                </button>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-1.5"><Badge tone={estado === 'Publicado' ? 'ok' : 'neutral'}>{estado}</Badge>{f.temRascunho && f.publicadoEm && <Badge tone="warn">Alterações não publicadas</Badge>}</div>
                  {f.descricao && <p className="line-clamp-3 whitespace-pre-line text-muted">{f.descricao}</p>}
                  <p className="text-muted [overflow-wrap:anywhere]">{caminhos.get(f.listaId) ?? 'Lista indisponível'}</p>
                  <p className="text-xs text-faint [overflow-wrap:anywhere]">Responsável: {pessoas.get(f.responsavelId) ?? 'Pessoa indisponível'}{f.landing ? ` · Landing: /${f.landing}` : ''}</p>
                  <dl className="grid grid-cols-2 gap-1 border-y border-line py-2 text-center">{[['Campos', f.campos.length], ['Respostas', f.totalRespostas]].map(([k, v]) => <div key={k}><dt className="text-xs text-faint">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>
                  <div className="flex items-center gap-1">
                    <fieldset disabled={pendente || !f.publicadoEm} className="min-w-0 disabled:opacity-55"><Switch label={f.ativo ? 'Ativo' : 'Inativo'} checked={f.ativo} onChange={(ativo) => iniciar(async () => void avisar(await alternarFormularioAcao(f.id, ativo), true))} /></fieldset>
                    {f.ativo && <a className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-link hover:underline" href={f.urlPublica ?? `/f/${f.token}`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${f.nome}`}><ExternalLink size={13} aria-hidden />Abrir</a>}
                  </div>
                  <div className="mt-auto flex items-center gap-1">
                    <Button size="sm" variant="primary" disabled={pendente} onClick={() => setEditando({ form: f })}>Editar</Button>
                    <Button size="sm" icon={BarChart3} disabled={pendente} onClick={() => setEditando({ form: f, aba: 'respostas' })}>Respostas</Button>
                    <IconButton icon={Copy} label={`Copiar link de ${f.nome}`} className="ml-auto" onClick={() => copiar(f)} />
                    <IconButton icon={CopyPlus} label={`Duplicar ${f.nome}`} disabled={pendente} onClick={() => iniciar(async () => void avisar(await duplicarFormularioAcao(f.id), true))} />
                    <IconButton icon={Archive} label={`Arquivar ${f.nome}`} disabled={pendente} onClick={() => arquivar(f)} />
                  </div>
                </div>
              </article>
            )
          })}
        </Grid>
      )}
    </div>
  )
}
