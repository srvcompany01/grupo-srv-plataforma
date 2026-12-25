'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition, type FormEvent } from 'react'
import { toast } from 'sonner'
import { criarTarefaRapida } from '@/app/(app)/acoes-casca'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/componentes/ui/dialog'
import type { Navegacao } from '@/dominio/arvore-espacos'
import { itensDaNavegacao } from '@/dominio/paleta'
import { PRIORIDADES, ROTULO_PRIORIDADE } from '@/dominio/tarefas'
import type { ClienteTopo } from './SeletorClienteTopo'

const ROTULO = 'mb-1 block text-xs font-medium text-muted'

/** Tarefa nova de qualquer tela (botão Criar ou tecla C). Você fica como responsável; o resto se ajusta dentro dela. */
export function CriarTarefaDialog({ aberto, aoMudar, navegacao, clientes, clienteAtual }: { aberto: boolean; aoMudar: (v: boolean) => void; navegacao: Navegacao; clientes: ClienteTopo[]; clienteAtual: string | null }) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Nova tarefa</DialogTitle></DialogHeader>
        <Formulario navegacao={navegacao} clientes={clientes} clienteAtual={clienteAtual} fechar={() => aoMudar(false)} />
      </DialogContent>
    </Dialog>
  )
}

function Formulario({ navegacao, clientes, clienteAtual, fechar }: { navegacao: Navegacao; clientes: ClienteTopo[]; clienteAtual: string | null; fechar: () => void }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<{ campo: 'titulo' | 'lista' | 'geral'; texto: string } | null>(null)
  const listas = useMemo(() => itensDaNavegacao(navegacao).filter((i) => i.tipo === 'lista'), [navegacao])

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const valor = (nome: string) => String(dados.get(nome) ?? '')
    if (!valor('titulo').trim()) return setErro({ campo: 'titulo', texto: 'Dê um título à tarefa.' })
    if (!valor('lista')) return setErro({ campo: 'lista', texto: 'Escolha a lista da tarefa.' })
    setErro(null)
    iniciar(async () => {
      const r = await criarTarefaRapida({ titulo: valor('titulo'), listaId: valor('lista'), clienteId: valor('cliente'), prioridade: valor('prioridade'), prazo: valor('prazo') }).catch(() => ({ erro: 'Sem conexão. Tente de novo.' }) as { erro: string; ok?: string; id?: string })
      if (r.erro) return setErro({ campo: 'geral', texto: r.erro })
      fechar()
      toast.success(r.ok, r.id ? { action: { label: 'Abrir', onClick: () => router.push(`/tarefas/${r.id}`) } } : undefined)
    })
  }
  const aviso = (campo: 'titulo' | 'lista') => erro?.campo === campo && <p id={`erro-${campo}`} className="mt-1 text-xs text-bad">{erro.texto}</p>

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      <div>
        <label htmlFor="nt-titulo" className={ROTULO}>Título</label>
        <input id="nt-titulo" name="titulo" autoFocus maxLength={300} aria-invalid={erro?.campo === 'titulo'} aria-describedby={erro?.campo === 'titulo' ? 'erro-titulo' : undefined} className="campo" />
        {aviso('titulo')}
      </div>
      <div>
        <label htmlFor="nt-lista" className={ROTULO}>Lista</label>
        <select id="nt-lista" name="lista" defaultValue="" aria-invalid={erro?.campo === 'lista'} aria-describedby={erro?.campo === 'lista' ? 'erro-lista' : undefined} className="campo">
          <option value="">{listas.length ? 'Escolha a lista' : 'Nenhuma lista disponível'}</option>
          {listas.map((l) => <option key={l.id} value={l.id}>{l.contexto ? `${l.contexto} / ${l.rotulo}` : l.rotulo}</option>)}
        </select>
        {aviso('lista')}
      </div>
      <div>
        <label htmlFor="nt-cliente" className={ROTULO}>Cliente</label>
        <select id="nt-cliente" name="cliente" defaultValue={clientes.some((c) => c.id === clienteAtual) ? (clienteAtual ?? '') : ''} className="campo">
          <option value="">Sem cliente</option>
          {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="nt-prioridade" className={ROTULO}>Prioridade</label>
          <select id="nt-prioridade" name="prioridade" defaultValue="normal" className="campo">{PRIORIDADES.map((p) => <option key={p} value={p}>{ROTULO_PRIORIDADE[p]}</option>)}</select>
        </div>
        <div>
          <label htmlFor="nt-prazo" className={ROTULO}>Vencimento</label>
          <input id="nt-prazo" name="prazo" type="date" className="campo" />
        </div>
      </div>
      {erro?.campo === 'geral' && <p role="alert" className="text-xs text-bad">{erro.texto}</p>}
      <div className="janela-rodape">
        {listas.length === 0 && <Link href="/inicio" onClick={fechar} className="mr-auto text-xs text-link hover:underline">Ver minhas tarefas</Link>}
        <button type="button" onClick={fechar} className="botao">Cancelar</button>
        <button type="submit" disabled={pendente} className="botao botao-primario">{pendente ? 'Criando…' : 'Criar tarefa'}</button>
      </div>
    </form>
  )
}
