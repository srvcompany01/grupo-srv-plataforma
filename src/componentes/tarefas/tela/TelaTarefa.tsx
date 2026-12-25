'use client'

import './tarefa.css'
import Link from 'next/link'
import { TituloTela } from '@/componentes/app/TituloTela'
import { Etiqueta, PilulaStatus } from '@/componentes/ui/blocos'
import type { DefinicaoCampo } from '@/dominio/personalizacao'
import type { Pessoa, StatusLista } from '@/dominio/tarefas'
import type { NomesAtividade } from '@/dominio/atividade'
import type { Comentario } from '@/servicos/comentarios'
import type { ItemAtividade, TarefaCompleta } from '@/servicos/tarefas'
import type { CronometroAtivo, RegistroTempo } from '@/servicos/tempo'
import { SecaoRecorrencia } from './SecaoRecorrencia'
import type { Recorrencia } from '@/dominio/recorrencia'
import { SecaoConteudo } from '@/componentes/conteudo/SecaoConteudo'
import type { ConteudoDaTarefa, PublicacaoDoPost } from '@/servicos/conteudo'
import type { ContaMeta } from '@/componentes/conteudo/BlocoPublicacao'
import { EditorDescricao } from '../EditorDescricao'
import { Campo } from './Campo'
import { CabecalhoTarefa } from './CabecalhoTarefa'
import { GradePropriedades } from './GradePropriedades'
import { CaixaComentario } from './CaixaComentario'
import { PainelAtividade } from './PainelAtividade'
import { RastrearTempo } from './RastrearTempo'
import { SecaoAnexos } from './SecaoAnexos'
import { SecaoCampos } from './SecaoCampos'
import { SecaoSubtarefas } from './SecaoSubtarefas'

export type Opcao = { id: string; nome: string; cor: string }
export type ListaOpcao = { id: string; nome: string; mes: string | null; clienteId: string; clienteNome: string; espacoNome: string }

export type PropsTela = {
  tarefa: TarefaCompleta
  status: StatusLista[]
  equipe: Pessoa[]
  tags: Opcao[]
  tagsCliente: Opcao[]
  listas: ListaOpcao[]
  comentarios: Comentario[]
  atividade: ItemAtividade[]
  camposPersonalizados: DefinicaoCampo[]
  euId: string
  podeGerir: boolean
  hoje: string
  tempo: RegistroTempo[]
  cronometro: CronometroAtivo | null
  pessoas: { id: string; nome: string; avatar: string | null }[]
  emJanela: boolean
  /** Dados do post quando a tarefa é um post de conteúdo. */
  conteudo: ConteudoDaTarefa | null
  publicacao?: PublicacaoDoPost | null
  contaMeta?: ContaMeta
  /** Hashtags fixas do cliente no Instagram (entram sozinhas na publicação). */
  hashtagsInstagram?: string[]
  recorrencia: Recorrencia | null
}

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Tela da tarefa: campos no alto, trabalho à esquerda, conversa à direita e o post embaixo. */
export function TelaTarefa(p: PropsTela) {
  const t = p.tarefa
  const nomes: NomesAtividade = {
    status: Object.fromEntries(p.status.map((s) => [s.id, s.nome])),
    usuarios: Object.fromEntries(p.equipe.map((u) => [u.id, u.nome])),
    tags: Object.fromEntries(p.tags.map((g) => [g.id, g.nome])),
    campos: Object.fromEntries(p.camposPersonalizados.map((c) => [c.id, { nome: c.nome, tipo: c.tipo, configuracao: c.configuracao }])),
  }
  const status = p.status.find((s) => s.id === t.statusId)
  const atrasada = !!t.prazo && !t.concluidaEm && t.prazo < p.hoje
  const detalhe = (
    <div className={`flex min-w-0 flex-col gap-3 ${p.emJanela ? '' : 'max-w-6xl'}`}>
      <CabecalhoTarefa tarefa={t} listas={p.listas} podeGerir={p.podeGerir} emJanela={p.emJanela} />
      <GradePropriedades
        tarefa={t} status={p.status} equipe={p.equipe} tags={p.tags} tagsCliente={p.tagsCliente} podeGerir={p.podeGerir}
        recorrencia={<SecaoRecorrencia key={`${t.id}-${p.recorrencia?.cada}-${p.recorrencia?.frequencia}-${p.recorrencia?.ativa}`} tarefaId={t.id} prazo={t.prazo} hoje={p.hoje} regra={p.recorrencia} />}
      />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <Campo rotulo="Descrição" solto><EditorDescricao key={t.id} tarefaId={t.id} inicial={t.descricao} /></Campo>
          <SecaoCampos tarefaId={t.id} campos={p.camposPersonalizados} equipe={p.equipe} />
          <RastrearTempo tarefaId={t.id} registros={p.tempo} cronometro={p.cronometro} euId={p.euId} podeGerir={p.podeGerir} />
          <SecaoSubtarefas tarefa={t} status={p.status} euId={p.euId} hoje={p.hoje} />
          <SecaoAnexos tarefaId={t.id} comentarios={p.comentarios} />
        </div>
        <PainelAtividade atividade={p.atividade} comentarios={p.comentarios} nomes={nomes} euId={p.euId} rodape={<CaixaComentario tarefaId={t.id} pessoas={p.pessoas} />} />
      </div>
      {p.conteudo && (
        <SecaoConteudo
          key={`${t.id}-${p.conteudo.versaoAtual}-${p.publicacao?.status}`} tarefaId={t.id} titulo={t.titulo} cliente={{ nome: t.lista.clienteNome, cor: t.lista.clienteCor }}
          conteudo={p.conteudo} podeEditar publicacao={p.publicacao} conta={p.contaMeta} hoje={p.hoje} hashtagsInstagram={p.hashtagsInstagram}
        />
      )}
    </div>
  )
  if (p.emJanela) return detalhe
  return (
    <div className="page-shell">
      <TituloTela titulo="Tarefa" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex min-w-0 items-center gap-2 text-muted">Lista<Link href={`/listas/${t.lista.id}`} className="botao min-w-0 max-w-72"><span className="truncate">{t.lista.nome}</span></Link></span>
        <span className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
          {t.lista.clienteNome && (
            <Link href={t.lista.clienteId ? `/clientes/${t.lista.clienteId}` : '#'} className="flex min-w-0 items-center gap-2 hover:underline">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: t.lista.clienteCor || 'var(--primary)' }} /><span className="truncate">{t.lista.clienteNome}</span>
            </Link>
          )}
          {status && <PilulaStatus nome={status.nome} cor={status.cor} categoria={status.categoria} />}
          {atrasada && <Etiqueta tom="erro">Atrasada desde {dm(t.prazo!)}</Etiqueta>}
        </span>
      </div>
      {detalhe}
    </div>
  )
}
