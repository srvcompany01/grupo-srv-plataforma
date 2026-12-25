import { CabecalhoPagina } from '@/componentes/CabecalhoPagina'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PainelDoEscopo } from '@/componentes/projetos/PainelDoEscopo'
import { AlternadorVisao } from '@/componentes/tarefas/AlternadorVisao'
import { BarraFiltros } from '@/componentes/tarefas/BarraFiltros'
import { CATEGORIAS } from '@/componentes/tarefas/categorias'
import { VisaoKanban } from '@/componentes/tarefas/VisaoKanban'
import { VisaoLista } from '@/componentes/tarefas/VisaoLista'
import { dataDeHoje, lerFiltros } from '@/dominio/filtros'
import { montarArvore, type Categoria } from '@/dominio/tarefas'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { listarEspacosComMembros } from '@/servicos/espacos'
import { buscarEstrutura } from '@/servicos/estrutura'
import { listarTags, statusDasListas } from '@/servicos/listas'
import { listarTarefas } from '@/servicos/tarefas'
import { listarEquipe } from '@/servicos/usuarios'
import { MembrosEspaco } from '../../config/espacos/Espacos'
import { Estrutura } from './Estrutura'
import { IconeVisual } from '@/componentes/IconeVisual'

type Aba = 'tarefas' | 'estrutura' | 'membros'

export default async function PaginaEspaco({ params, searchParams }: PageProps<'/espacos/[espaco]'>) {
  const { espaco: id } = await params
  const sp = await searchParams
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const [{ data: espaco }, { data: podeGerir }, { count: filhos }] = await Promise.all([
    sb.from('spaces').select('id, name, description, color, icon, emoji').eq('id', id).is('archived_at', null).maybeSingle(),
    sb.rpc('is_space_manager', { space: id }),
    sb.from('spaces').select('id', { count: 'exact', head: true }).eq('parent_id', id),
  ])
  if (!espaco) notFound()
  const folha = !filhos
  const aba: Aba = podeGerir && (sp.aba === 'estrutura' || sp.aba === 'membros') ? sp.aba : 'tarefas'
  const abas: [Aba, string][] = [['tarefas', 'Tarefas'], ...(podeGerir ? ([...(folha ? [['estrutura', 'Pastas e listas']] : []), ['membros', 'Membros']] as [Aba, string][]) : [])]

  return (
    <div className="page-shell">
      <CabecalhoPagina
        titulo={espaco.name}
        descricao={espaco.description}
        antes={<span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: espaco.color }}><IconeVisual icone={espaco.icon} emoji={espaco.emoji} className="size-4" /></span>}
      />
      {abas.length > 1 && (
        <nav className="abas">
          {abas.map(([a, rotulo]) => (
            <Link
              key={a}
              href={a === 'tarefas' ? `/espacos/${id}` : `/espacos/${id}?aba=${a}`}
              className="aba" data-ativo={(aba === a) || undefined}
            >
              {rotulo}
            </Link>
          ))}
        </nav>
      )}
      {aba === 'tarefas' && <Tarefas espacoId={id} sp={sp} euId={eu.id} />}
      {aba === 'estrutura' && <AbaEstrutura espacoId={id} />}
      {aba === 'membros' && <AbaMembros espacoId={id} podePromover={eu.papel === 'admin'} />}
    </div>
  )
}

async function Tarefas({ espacoId, sp, euId }: { espacoId: string; sp: Record<string, string | string[] | undefined>; euId: string }) {
  const filtros = lerFiltros(sp)
  if (filtros.visao === 'painel') {
    return (
      <div className="flex flex-col gap-3">
        <AlternadorVisao caminho={`/espacos/${espacoId}`} filtros={filtros} visoes={['lista', 'kanban', 'painel']} />
        <PainelDoEscopo escopo={{ espacoId }} caminho={`/espacos/${espacoId}`} sp={sp} euId={euId} />
      </div>
    )
  }
  const sb = await criarClienteServidor()
  const hoje = dataDeHoje(new Date())
  const [tarefas, equipe, clientes, tags] = await Promise.all([
    listarTarefas(sb, { espacoId }, filtros, hoje),
    listarEquipe(sb),
    listarClientes(sb),
    listarTags(sb, espacoId),
  ])
  const statusPorLista = await statusDasListas(sb, [...new Set(tarefas.map((t) => t.listaId))])
  const categoria = (t: { listaId: string; statusId: string }): Categoria =>
    statusPorLista[t.listaId]?.find((s) => s.id === t.statusId)?.categoria ?? 'todo'
  const arvore = montarArvore(tarefas)
  const ctx = { equipe, hoje, statusPorLista, mostrarLista: true }

  return (
    <div className="flex flex-col gap-3">
      <AlternadorVisao caminho={`/espacos/${espacoId}`} filtros={filtros} visoes={['lista', 'kanban', 'painel']} />
      <div className="flex flex-wrap items-center gap-2"><BarraFiltros filtros={filtros} equipe={equipe} status={[]} tags={tags} clientes={clientes} comMes /></div>
      {tarefas.length === 0 && <p className="text-corpo text-texto-3">Nenhuma tarefa encontrada.</p>}
      {filtros.visao === 'lista' ? (
        <VisaoLista grupos={CATEGORIAS.map((c) => ({ ...c, tarefas: arvore.filter((t) => categoria(t) === c.id) }))} ctx={ctx} euId={euId} />
      ) : (
        <VisaoKanban
          modo="categoria"
          colunas={CATEGORIAS}
          tarefas={Object.fromEntries(CATEGORIAS.map((c) => [c.id, arvore.filter((t) => categoria(t) === c.id)]))}
          subtarefas={Object.fromEntries(arvore.map((t) => [t.id, t.filhos.length]))}
          ctx={ctx}
        />
      )}
    </div>
  )
}

async function AbaEstrutura({ espacoId }: { espacoId: string }) {
  const sb = await criarClienteServidor()
  const [dados, clientes] = await Promise.all([buscarEstrutura(sb, espacoId), listarClientes(sb)])
  return <Estrutura espacoId={espacoId} dados={dados} clientes={clientes.filter((c) => c.status !== 'encerrado').map((c) => ({ id: c.id, nome: c.nome }))} />
}

async function AbaMembros({ espacoId, podePromover }: { espacoId: string; podePromover: boolean }) {
  const sb = await criarClienteServidor()
  const [espacos, equipe] = await Promise.all([listarEspacosComMembros(sb), listarEquipe(sb)])
  const espaco = espacos.find((e) => e.id === espacoId)
  if (!espaco) notFound()
  return (
    <div className="surface-card p-5">
      <MembrosEspaco espaco={espaco} equipe={equipe} podePromover={podePromover} />
    </div>
  )
}
