import Link from 'next/link'
import { estiloPreenchido, type Aparencia } from '@/dominio/aparencia'
import { iniciais } from '@/dominio/clientes-galeria'
import { ROTULO_STATUS_CLIENTE, type Cliente } from '@/servicos/clientes-plataforma'
import type { Capa } from '@/servicos/clientes-galeria'
import { BotaoTrabalhado } from './BotaoTrabalhado'

export type InfoCartao = { id: string; nome: string; texto: string; cor?: string; aparencia?: Aparencia }

export function CartaoCliente({ cliente: c, capa, info, trabalhadoHoje = false, aparencia }: { aparencia?: Aparencia; cliente: Pick<Cliente, 'id' | 'nome' | 'cor' | 'status' | 'interno'>; capa?: Capa; info: InfoCartao[]; trabalhadoHoje?: boolean }) {
  return (
    // O botão fica ao lado do link (não dentro dele), no pé do cartão.
    <div className="cl-cartao">
      <Link href={`/clientes/${c.id}`}>
        <div className="cl-capa" style={{ background: estiloPreenchido(c.cor, aparencia, false).background }}>
          {capa?.url && (
            // eslint-disable-next-line @next/next/no-img-element -- origem externa (Unsplash) ou URL assinada do R2
            <img src={capa.url} alt="" width={640} height={360} loading="lazy" className="cl-foto" />
          )}
          {capa?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
            <img src={capa.logo} alt={`Logo de ${c.nome}`} width={36} height={36} loading="lazy" className="cl-logo" />
          ) : (
            <span aria-hidden="true" className="cl-iniciais">{iniciais(c.nome)}</span>
          )}
          {capa?.credito && <span className="cl-credito">{capa.credito}</span>}
        </div>
        <div className="cl-info">
          <div>
            <h2>{c.nome}</h2>
            {c.interno && <span>Interno</span>}
          </div>
          {c.status === 'ativo' ? (
            <span className="cl-status" data-ativo>Ativo</span>
          ) : (
            <span className="cl-status" title={ROTULO_STATUS_CLIENTE[c.status]}>Inativo</span>
          )}
          {info.length > 0 && (
            <dl>
              {info.map((i) => (
                <div key={i.id}>
                  <dt>{i.nome}</dt>
                  <dd title={i.texto}>
                    {i.cor ? <span style={i.aparencia ? estiloPreenchido(i.cor, i.aparencia) : { background: `${i.cor}26`, color: i.cor }}>{i.texto}</span> : i.texto}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Link>
      <BotaoTrabalhado clienteId={c.id} nome={c.nome} marcado={trabalhadoHoje} />
    </div>
  )
}
