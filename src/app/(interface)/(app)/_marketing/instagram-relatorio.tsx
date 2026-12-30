// Relatório do Instagram (Insights), no mesmo desenho do relatório de anúncios: funil, números comparados, gráficos e pizzas.
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/states'
import { NomeCliente } from '@/componentes/NomeCliente'
import { analisarOrganico, porFormato, tomEngajamento, type metricasOrganicas, type ResumoInstagram, type SeguidoresSeparados } from '@/dominio/insights'
import type { Publico } from '@/dominio/publico'
import { diasDoPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { cn } from '@/lib/cn'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { BlocoAnalise } from './blocos'
import { Grafico, Tabela } from './interativos'
import { Logo } from './pecas'
import { CAIXA, FunilDeEtapas, Grade, inteiro, pct, Pizza, QuadrosDeNumero, vezes, type Etapa, type Quadro } from './relatorio-pecas'

type Dados = {
  cliente: Cliente; periodo: PeriodoAnuncios; ig: ResumoInstagram; ant: ResumoInstagram | undefined
  org: ReturnType<typeof metricasOrganicas>; seg: SeguidoresSeparados | null; formatos: ReturnType<typeof porFormato>
  graficos: { titulo: string; tipo: 'line' | 'bar'; valores: number[] }[]; rotulos: string[]
  cliques: number | null; cliquesAntes: number | null; saude: number | null
  publico: Publico | null; seguidoresAntes: number | null
  /** As publicações com mais alcance. */ children?: ReactNode
}

const parte = (de: number, para: number) => (de > 0 ? pct((para / de) * 100) : '—')

function etapasDoFunil({ ig, ant, cliques, cliquesAntes }: Dados): Etapa[] {
  return [
    { nome: 'Visualizações', valor: ig.visualizacoes, antes: ant?.visualizacoes ?? null },
    { nome: 'Alcance', valor: ig.alcance, antes: ant?.alcance ?? null, passagem: ig.alcance > 0 ? `${vezes(ig.visualizacoes / ig.alcance)} visualizações por conta` : undefined },
    { nome: 'Contas engajadas', valor: ig.contasEngajadas, antes: ant?.contasEngajadas ?? null, passagem: `${parte(ig.alcance, ig.contasEngajadas)} do alcance engajou` },
    { nome: 'Toques no link do perfil', valor: ig.cliquesPerfil, antes: ant?.cliquesPerfil ?? null, passagem: `${parte(ig.contasEngajadas, ig.cliquesPerfil)} das engajadas tocaram` },
    // O clique na bio é medido pela plataforma, à parte do Instagram: se passar dos toques, não vira porcentagem.
    ...(cliques !== null ? [{ nome: 'Cliques no link da bio', valor: cliques, antes: cliquesAntes, passagem: ig.cliquesPerfil > 0 && cliques <= ig.cliquesPerfil ? `${parte(ig.cliquesPerfil, cliques)} dos toques` : undefined }] : []),
  ]
}

function quadros({ ig, ant, cliques, cliquesAntes, saude, periodo, seguidoresAntes }: Dados): Quadro[] {
  const q = (rotulo: string, agora: number | null, antes: number | null | undefined, nota?: string): Quadro => ({ rotulo, agora, antes: antes ?? null, formato: inteiro, sentido: 'maior', nota })
  const base = ig.seguidores - ig.novosSeguidores
  return [
    { ...q('Alcance', ig.alcance, ant?.alcance, 'inclui anúncios'), destaque: true },
    { ...q('Seguidores', ig.seguidores, seguidoresAntes, 'total de hoje'), rotuloAntes: 'no começo do período' },
    q('Visualizações', ig.visualizacoes, ant?.visualizacoes),
    q('Interações', ig.interacoes, ant?.interacoes),
    q('Contas engajadas', ig.contasEngajadas, ant?.contasEngajadas),
    q('Novos seguidores', ig.novosSeguidores, ant?.novosSeguidores, base > 0 && ig.novosSeguidores ? `saldo · ${pct((ig.novosSeguidores / base) * 100)} no período` : 'saldo no período'),
    q('Toques no perfil', ig.cliquesPerfil, ant?.cliquesPerfil, 'ligar, rota e e-mail'),
    q('Posts publicados', ig.posts.length, ant?.posts.length),
    q('Cliques no link', cliques, cliquesAntes, cliques === null ? 'sem link rastreado na bio' : 'pelo link da plataforma'),
    q('Saúde da conta', saude, null, `de 0 a 100 · ${diasDoPeriodo(periodo).length} dias`),
  ]
}

export function RelatorioInstagram(d: Dados) {
  const { cliente, periodo, ig, org, seg, formatos, graficos, rotulos } = d
  const dias = rotulos.length
  const conversao = d.cliques !== null ? { nome: 'clique no link da bio', valor: d.cliques } : { nome: 'toque no link do perfil', valor: ig.cliquesPerfil }
  return (
    <section data-plataforma="instagram" aria-label="Relatório do Instagram" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-3 rounded-3xl painel-topo px-5 py-4">
        <span className="flex rounded-full bg-white p-1"><Logo rede="facebook" tamanho={36} /><span className="-ml-3"><Logo rede="instagram" tamanho={36} /></span></span>
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold">Instagram</h2>
          <span className="text-xs"><NomeCliente nome={cliente.nome} href={`/clientes/${cliente.id}`} /> · @{ig.usuario} · {rotuloPeriodo(periodo)}, comparado com os {dias} dias anteriores</span>
          <span className="text-xs opacity-80">O Facebook ainda não envia dados orgânicos para a plataforma.</span>
        </span>
        <span className="ml-auto flex flex-col items-end"><strong className="text-3xl font-bold tabular-nums tracking-tight">{inteiro(ig.seguidores)}</strong><span className="text-xs">seguidores</span></span>
      </header>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(20rem,2fr)_3fr]">
        <FunilDeEtapas titulo="Funil Instagram" etapas={etapasDoFunil(d)} rodape={`Conversão principal: ${parte(ig.visualizacoes, conversao.valor)} de visualizações até ${conversao.nome}. Alcance e visualizações incluem anúncios.`} />
        <QuadrosDeNumero itens={quadros(d)} />
      </div>

      <div className={cn('p-5', CAIXA)}>
        <h3 className="text-base font-semibold">Seguidores por idade e gênero</h3>
        {d.publico ? <>
          <p className="mb-2 text-xs text-muted">Retrato atual dos seguidores; não muda com o período.</p>
          <Grafico titulo="Seguidores por idade e gênero" tipo="bar" todos rotulos={d.publico.idades} series={d.publico.series} />
        </> : <p className="py-6 text-center text-muted">A Meta não entregou a idade e o gênero desta conta. Ela só informa a partir de 100 seguidores e com a permissão de insights liberada.</p>}
      </div>

      <Grade>
        {graficos.map((g) => <div key={g.titulo} className={cn('p-5', CAIXA)}><h3 className="mb-2 text-base font-semibold">{g.titulo}</h3><Grafico titulo={g.titulo} tipo={g.tipo} rotulos={rotulos} series={[{ name: g.titulo.replace(' por dia', ''), values: g.valores }]} /></div>)}
        <Pizza titulo="Como as pessoas interagem" fatias={[{ nome: 'Curtidas', valor: org.curtidas }, { nome: 'Comentários', valor: org.comentarios }, { nome: 'Compartilhamentos', valor: org.compartilhamentos }, { nome: 'Salvamentos', valor: org.salvamentos }]} rodape={`${inteiro(org.interacoes)} interações nos posts do período`} />
        <Pizza titulo="Posts por formato" fatias={formatos.map((f) => ({ nome: f.formato, valor: f.posts }))} />
        {seg && <Pizza titulo="Seguidores ganhos: anúncios e orgânico" fatias={seg.pagos === null || seg.organicos === null ? [] : [{ nome: 'Pelos anúncios', valor: seg.pagos }, { nome: 'Orgânicos', valor: seg.organicos }]} rodape={`${inteiro(seg.ganhos)} ganhos · ${inteiro(seg.perdidos)} deixaram de seguir · saldo ${seg.saldo >= 0 ? '+' : ''}${inteiro(seg.saldo)}`} />}
      </Grade>

      {d.children}

      {formatos.length > 0 && <Card title="Por formato">
        <Tabela rotulo="Desempenho por formato (média por post)" cabecalho={['Formato', 'Posts', 'Alcance médio', 'Interações médias', 'Engajamento']} linhas={formatos.map((f) => ({ id: f.formato, ordem: [f.formato, f.posts, f.alcance, f.interacoes, f.engajamento], celulas: [f.formato, f.posts, inteiro(f.alcance), inteiro(f.interacoes), <span key="e" className={{ bom: 'text-ok', atencao: 'text-warn', ruim: 'text-bad', neutro: '' }[tomEngajamento(f.engajamento)]}>{pct(f.engajamento)}</span>] }))} />
      </Card>}
      <Card title="Insights e recomendações do orgânico"><BlocoAnalise analise={analisarOrganico(ig, dias)} /></Card>
      {periodo.atalho === 'hoje' && <p className="text-xs text-faint">Dados consultados agora no Instagram; a própria Meta pode levar alguns minutos para consolidar o dia.</p>}
    </section>
  )
}
