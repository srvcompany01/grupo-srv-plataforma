import '../_marketing/cores-plataforma.css'
import { Suspense } from 'react'
import Link from 'next/link'
import { Toolbar } from '@/components/blocks'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Card, EmptyState } from '@/components/ui/states'
import { GoogleNegocio } from '../_marketing/google-negocio'
import { AtualizarComentarios, ListaComentarios } from '@/componentes/insights/ComentariosRedes'
import { dataDeHoje } from '@/dominio/filtros'
import { engajamento, type ResumoInstagram } from '@/dominio/insights'
import { consultaPeriodo, lerPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes, type Cliente } from '@/servicos/clientes-plataforma'
import { listarComentarios, resumoComentarios, type FiltroComentarios } from '@/servicos/comentarios-redes'
import { instagramDoCliente } from '@/servicos/insights-instagram'
import { NomeCliente } from '@/componentes/NomeCliente'
import { Alerta, Aviso, Numeros } from '../_marketing/blocos'
import { DetalheInstagram } from '../_marketing/instagram'
import { Abas, Barras, Periodo, Segmentos, Tabela } from '../_marketing/interativos'
import { Logo, type Rede } from '../_marketing/pecas'

// O botão "Atualizar agora" dos comentários lê a Meta de todos os clientes.
export const maxDuration = 300

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

/** Insights orgânicos: panorama de todos os clientes ou, com ?cliente=, o detalhe de um (com recomendações). */
export default async function Insights({ searchParams }: PageProps<'/insights'>) {
  await exigirEquipe()
  const sp = await searchParams
  const hoje = dataDeHoje(new Date())
  const periodo = lerPeriodo(sp, hoje)
  const sb = await criarClienteServidor()
  const ativos = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  const clientes = ativos.filter((c) => c.metaPaginaId)
  const escolhido = ativos.find((c) => c.id === sp.cliente) ?? null
  const aba = sp.aba === 'organico' || sp.aba === 'anuncios' ? sp.aba : 'geral'
  const filtro: FiltroComentarios = ['sem_resposta', 'alerta', 'respondidos', 'ocultos'].includes(String(sp.filtro)) ? (sp.filtro as FiltroComentarios) : 'todos'
  const resumo = await resumoComentarios(sb, escolhido?.id ?? null).catch(() => null)
  const linkAba = (a: string, f?: string) => `/insights?${[a !== 'geral' ? `aba=${a}` : '', escolhido ? `cliente=${escolhido.id}` : '', f && f !== 'todos' ? `filtro=${f}` : ''].filter(Boolean).join('&')}`.replace(/\?$/, '')

  const conta = (n: { alertas: number; semResposta: number } | undefined) => (n ? n.alertas + n.semResposta : undefined)
  const carregando = <Card><p role="status" className="py-6 text-center text-muted">Carregando os insights…</p></Card>

  return (
    <div data-estilo="novo" data-plataforma="instagram" className="flex flex-col gap-3">
      <div data-barra><Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        {aba === 'geral' && <Periodo key={`${periodo.de}:${periodo.ate}`} base={escolhido ? `/insights?cliente=${escolhido.id}` : '/insights'} periodo={periodo} hoje={hoje} />}
        {aba === 'geral'
          ? <span className="text-xs text-faint">{periodo.atalho === 'hoje' ? 'dados de hoje, ao vivo' : 'atualiza a cada hora'}</span>
          : <span className="ml-auto"><AtualizarComentarios clienteId={escolhido?.id ?? null} /></span>}
      </Toolbar></div>
      <Redes google={escolhido ? !!escolhido.googlePerfil : null} />
      <Abas rotulo="Seções de insights" atual={aba} itens={[
        { id: 'geral', name: 'Panorama do Instagram', href: linkAba('geral') },
        { id: 'organico', name: 'Comentários orgânicos', count: conta(resumo?.organico), href: linkAba('organico') },
        { id: 'anuncios', name: 'Comentários de anúncios', count: conta(resumo?.anuncio), href: linkAba('anuncios') },
      ]} />

      {aba !== 'geral' ? (
        <>
          {resumo && <p className="text-xs text-muted">{resumo[aba === 'organico' ? 'organico' : 'anuncio'].alertas} negativos ou agressivos sem decisão · {resumo[aba === 'organico' ? 'organico' : 'anuncio'].semResposta} sem resposta</p>}
          <div><Segmentos rotulo="Filtrar comentários" atual={filtro} itens={([['todos', 'Todos'], ['sem_resposta', 'Sem resposta'], ['alerta', 'Negativos e agressivos'], ['respondidos', 'Respondidos'], ['ocultos', 'Ocultos']] as const).map(([id, name]) => ({ id, name, href: linkAba(aba, id) }))} /></div>
          <p className="text-xs text-faint">{escolhido ? <NomeCliente nome={escolhido.nome} /> : 'Todos os clientes'} · Instagram e Facebook · atualiza sozinho a cada 15 minutos</p>
          <Suspense key={`${aba}-${filtro}-${escolhido?.id}`} fallback={carregando}>
            <Comentarios origem={aba === 'organico' ? 'organico' : 'anuncio'} clienteId={escolhido?.id ?? null} filtro={filtro} />
          </Suspense>
        </>
      ) : escolhido ? (
        <>
          {escolhido.metaPaginaId ? (
            <Suspense key={`${escolhido.id}-${periodo.de}-${periodo.ate}`} fallback={carregando}><DetalheInstagram novo cliente={escolhido} periodo={periodo} /></Suspense>
          ) : <Card><EmptyState title="Sem Instagram ligado" text={`${escolhido.nome} não tem a Página do Facebook no cadastro.`} action={<Link className="text-link hover:underline" href={`/clientes/${escolhido.id}`}>Abrir o cliente</Link>} /></Card>}
          <div data-plataforma="gmn" className="flex flex-col gap-3">
            <Suspense fallback={carregando}>
              <GoogleNegocio clienteId={escolhido.id} perfil={escolhido.googlePerfil} perfilNome={escolhido.googlePerfilNome} periodo={periodo} seletor={null} podeGerir={false} />
            </Suspense>
          </div>
        </>
      ) : (
        <Suspense key={`${periodo.de}-${periodo.ate}`} fallback={carregando}><Panorama clientes={clientes} periodo={periodo} /></Suspense>
      )}
    </div>
  )
}

/** Redes em botões: o Instagram é a que tem métricas aqui; o Google aparece no fim da página de um cliente com perfil. */
function Redes({ google }: { google: boolean | null }) {
  const redes: [Rede, string, string][] = [
    ['instagram', 'Instagram', 'métricas abaixo'],
    ['gmn', 'Google Negócio', google === null ? 'escolha um cliente' : google ? 'no fim da página' : 'sem perfil ligado'],
    ['facebook', 'Facebook', 'em breve'], ['tiktok', 'TikTok', 'em breve'], ['youtube', 'YouTube', 'em breve'], ['linkedin', 'LinkedIn', 'em breve'],
  ]
  return (
    <ul aria-label="Redes" className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(10rem, 1fr))' }}>
      {redes.map(([slug, nome, sub]) => (
        <li key={slug} data-plataforma={slug} className={`flex items-center gap-2.5 rounded-full px-3 py-2 ${slug === 'instagram' ? 'painel-topo shadow-[0_8px_22px_rgb(20_20_35/0.1)] [&_.text-muted]:text-white/90' : 'bg-subtle'}`}>
          <span className={`flex rounded-full ${slug === 'instagram' ? 'bg-white p-0.5' : ''}`}><Logo rede={slug} tamanho={slug === 'instagram' ? 32 : 36} /></span>
          <span className="flex min-w-0 flex-col"><strong className="truncate text-xs">{nome}</strong><span className="truncate text-xs text-muted">{sub}</span></span>
        </li>
      ))}
    </ul>
  )
}

async function Comentarios({ origem, clienteId, filtro }: { origem: 'organico' | 'anuncio'; clienteId: string | null; filtro: FiltroComentarios }) {
  const lista = await listarComentarios(await criarClienteServidor(), { origem, clienteId, filtro })
  if (!lista) return <Alerta>Falta rodar a migração dos comentários (20261024000055_comentarios_redes.sql) no Supabase.</Alerta>
  return <ListaComentarios comentarios={lista} />
}

async function Panorama({ clientes, periodo }: { clientes: Cliente[]; periodo: PeriodoAnuncios }) {
  const linhas = await Promise.all(clientes.map(async (c) => ({ c, ig: await instagramDoCliente(c.metaPaginaId!, periodo, false) })))
  const ok = linhas.filter((l): l is { c: Cliente; ig: ResumoInstagram } => !('erro' in l.ig))
  const soma = (k: 'alcance' | 'interacoes' | 'seguidores' | 'visualizacoes' | 'novosSeguidores') => ok.reduce((s, l) => s + l.ig[k], 0)
  const posts = ok.reduce((s, l) => s + l.ig.posts.length, 0)
  const ordenadas = [...linhas].sort((a, b) => ('erro' in b.ig ? -1 : b.ig.alcance) - ('erro' in a.ig ? -1 : a.ig.alcance))
  const q = consultaPeriodo(periodo)
  const sinal = (n: number) => `${n > 0 ? '+' : ''}${numero.format(n)}`
  if (!linhas.length) return <Aviso>Nenhum cliente com a Página do Facebook no cadastro (é por ela que o Instagram profissional é encontrado).</Aviso>
  return (
    <>
      <Numeros itens={[
        { rotulo: 'Seguidores somados', valor: numero.format(soma('seguidores')), extra: soma('novosSeguidores') ? `${sinal(soma('novosSeguidores'))} no período` : undefined },
        { rotulo: 'Alcance', valor: numero.format(soma('alcance')), extra: 'inclui anúncios' },
        { rotulo: 'Visualizações', valor: numero.format(soma('visualizacoes')) },
        { rotulo: 'Interações', valor: numero.format(soma('interacoes')) },
        { rotulo: 'Posts', valor: String(posts) },
        { rotulo: 'Perfis', valor: `${ok.length} de ${linhas.length}`, extra: ok.length < linhas.length ? `${linhas.length - ok.length} com erro` : 'todos respondendo' },
      ]} />
      <Card title="Alcance por cliente">{ordenadas.some((l) => !('erro' in l.ig)) ? <Barras linhas={ordenadas.flatMap((l) => ('erro' in l.ig ? [] : [{ label: l.c.nome, value: l.ig.alcance }]))} /> : <p className="text-muted">Sem dados de alcance neste período.</p>}</Card>
      <Card title="Panorama do Instagram por cliente">
        <p className="mb-2 text-xs text-muted">{rotuloPeriodo(periodo)}. Toque no cliente para ver os posts, o melhor formato e as recomendações.</p>
        <Tabela rotulo="Instagram por cliente" cabecalho={['Cliente', 'Seguidores', 'Alcance', 'Interações', 'Interações ÷ alcance', 'Posts', 'Novos seguidores']} linhas={ordenadas.map(({ c, ig }) => {
          const nome = <span key="c"><NomeCliente nome={c.nome} href={`/insights?cliente=${c.id}${q ? `&${q}` : ''}`} />{!('erro' in ig) && <span className="block text-xs text-faint">@{ig.usuario}</span>}</span>
          if ('erro' in ig) return { id: c.id, ordem: [c.nome], celulas: [nome, <span key="e" className="text-bad">{ig.erro}</span>, '', '', '', '', ''] }
          return { id: c.id, ordem: [c.nome, ig.seguidores, ig.alcance, ig.interacoes, engajamento(ig.interacoes, ig.alcance) ?? 0, ig.posts.length, ig.novosSeguidores], celulas: [nome, numero.format(ig.seguidores), numero.format(ig.alcance), numero.format(ig.interacoes), pct(engajamento(ig.interacoes, ig.alcance)), ig.posts.length, <span key="n" className={ig.novosSeguidores > 0 ? 'font-semibold text-ok' : ig.novosSeguidores < 0 ? 'font-semibold text-bad' : 'text-faint'}>{sinal(ig.novosSeguidores)}</span>] }
        })} />
      </Card>
    </>
  )
}
