import { Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { Modulo } from '@/componentes/Modulo'
import { Numeros } from '@/componentes/insights/BlocoAnalise'
import { Tabela } from '@/componentes/ui/blocos'
import { rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { formatarContaGoogleAds, totaisCampanhas, type Campanha } from '@/dominio/google'
import { campanhasGoogle } from '@/servicos/google-agencia'

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`

/** Campanhas ativas do Google Ads do cliente com os números do período (pela MCC da agência). */
export async function GoogleAds({ contaId, periodo, seletor }: { contaId: string; periodo: PeriodoAnuncios; seletor: ReactNode }) {
  const r = await campanhasGoogle(contaId, periodo)
  return (
    <Modulo icone={Search} titulo="Google Ads" descricao={`Conta ${formatarContaGoogleAds(contaId)} · campanhas ativas, ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      {'erro' in r ? (
        <p className="rounded-lg border border-transparent bg-bad-bg px-3 py-2 text-bad">{r.erro}</p>
      ) : r.campanhas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line py-10 text-center text-faint">Nenhuma campanha ativa nesta conta agora.</p>
      ) : (
        <ResumoCampanhas r={r} hoje={periodo.atalho === 'hoje'} />
      )}
    </Modulo>
  )
}

function ResumoCampanhas({ r, hoje }: { r: { campanhas: Campanha[]; moeda: string }; hoje: boolean }) {
  const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: r.moeda })
  const t = totaisCampanhas(r.campanhas)
  return (
    <div className="flex flex-col gap-3">
      <Numeros
        itens={[
          { rotulo: 'Investido', valor: dinheiro.format(t.custo) },
          { rotulo: 'Impressões', valor: numero.format(t.impressoes) },
          { rotulo: 'Cliques', valor: numero.format(t.cliques) },
          { rotulo: 'CTR', valor: pct(t.ctr) },
          { rotulo: 'Conversões', valor: t.conversoes.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) },
          { rotulo: 'Custo/conversão', valor: t.conversoes ? dinheiro.format(t.custoPorConversao) : '—' },
        ]}
      />
      <Tabela
        rotulo="Campanhas do Google Ads"
        colunas={['Campanha', 'Tipo', ...['Investido', 'Cliques', 'CTR', 'CPC', 'Conversões'].map((nome) => ({ nome, direita: true as const }))]}
        linhas={r.campanhas.map((c) => ({
          id: c.id,
          celulas: [
            <span key="nome" className="block max-w-64 truncate font-medium" title={c.nome}>{c.nome}</span>,
            c.tipo, dinheiro.format(c.custo), numero.format(c.cliques), pct(c.ctr), c.cliques ? dinheiro.format(c.cpc) : '—', c.conversoes.toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
          ],
        }))}
      />
      <p className="text-xs text-faint">{hoje ? 'Dados consultados agora no Google Ads; o próprio Google pode levar alguns minutos para consolidar o dia.' : 'Dados do Google Ads, atualizados a cada 30 minutos.'}</p>
    </div>
  )
}
