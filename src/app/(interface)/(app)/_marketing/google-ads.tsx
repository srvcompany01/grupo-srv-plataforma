import type { ReactNode } from 'react'
import { formatarContaGoogleAds, totaisCampanhas, type Campanha } from '@/dominio/google'
import { rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { campanhasGoogle } from '@/servicos/google-agencia'
import { Alerta, Aviso, Numeros } from './blocos'
import { Tabela } from './interativos'
import { Secao } from './secao'

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`

/** Campanhas ativas do Google Ads do cliente com os números do período (pela MCC da agência). */
export async function GoogleAds({ contaId, periodo, seletor }: { contaId: string; periodo: PeriodoAnuncios; seletor: ReactNode }) {
  const r = await campanhasGoogle(contaId, periodo)
  return (
    <Secao titulo="Google Ads" descricao={`Conta ${formatarContaGoogleAds(contaId)} · campanhas ativas, ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      {'erro' in r ? <Alerta erro>{r.erro}</Alerta> : r.campanhas.length === 0 ? <Aviso>Nenhuma campanha ativa nesta conta agora.</Aviso> : <ResumoCampanhas r={r} hoje={periodo.atalho === 'hoje'} />}
    </Secao>
  )
}

function ResumoCampanhas({ r, hoje }: { r: { campanhas: Campanha[]; moeda: string }; hoje: boolean }) {
  const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: r.moeda })
  const decimal = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  const t = totaisCampanhas(r.campanhas)
  return (
    <>
      <Numeros itens={[
        { rotulo: 'Investido', valor: dinheiro.format(t.custo) },
        { rotulo: 'Impressões', valor: numero.format(t.impressoes) },
        { rotulo: 'Cliques', valor: numero.format(t.cliques) },
        { rotulo: 'CTR', valor: pct(t.ctr) },
        { rotulo: 'Conversões', valor: decimal(t.conversoes) },
        { rotulo: 'Custo/conversão', valor: t.conversoes ? dinheiro.format(t.custoPorConversao) : '—' },
      ]} />
      <Tabela rotulo="Campanhas do Google Ads" cabecalho={['Campanha', 'Investido', 'Cliques', 'CTR', 'CPC', 'Conversões']} linhas={r.campanhas.map((c) => ({
        id: String(c.id),
        ordem: [c.nome, c.custo, c.cliques, c.ctr, c.cliques ? c.cpc : 0, c.conversoes],
        celulas: [
          <span key="c" className="block max-w-64"><span className="block truncate font-medium text-ink" title={c.nome}>{c.nome}</span><span className="block text-xs text-faint">{c.tipo}</span></span>,
          dinheiro.format(c.custo), numero.format(c.cliques), pct(c.ctr), c.cliques ? dinheiro.format(c.cpc) : '—', decimal(c.conversoes),
        ],
      }))} />
      <p className="text-xs text-faint">{hoje ? 'Dados consultados agora no Google Ads; o próprio Google pode levar alguns minutos para consolidar o dia.' : 'Dados do Google Ads, atualizados a cada 30 minutos.'}</p>
    </>
  )
}
