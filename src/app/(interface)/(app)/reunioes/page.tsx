import { FileText } from 'lucide-react'
import Link from 'next/link'
import { Card } from '@/components/ui/states'
import { Gravador } from '@/componentes/reunioes/Gravador'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { listarDocumentos } from '@/servicos/documentos'
import { notetakerConfigurado } from '@/servicos/notetaker'
import { dados } from '@/servicos/resultado'

// A ata de uma reunião longa pode levar alguns minutos para a IA gerar.
export const maxDuration = 300

const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })

/** Notetaker: grava (ou recebe) a reunião e a IA escreve a ata como documento. */
export default async function Reunioes({ searchParams }: { searchParams: Promise<{ ata?: string }> }) {
  const { ata: escolhida } = await searchParams
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const [clientes, listas, docs] = await Promise.all([
    listarClientes(sb),
    sb.from('lists').select('id, name').is('archived_at', null).order('name').then(dados),
    listarDocumentos(sb).catch(() => []),
  ])
  const atas = docs.filter((d) => d.titulo.startsWith('Ata — ') && !d.arquivadoEm).slice(0, 12)
  const ata = atas.find((d) => d.id === escolhida) ?? atas[0]

  return (
    <div className="page-shell">
      <div className="grid items-start gap-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <Card title="Gravar reunião">
          <p className="mb-3 text-xs text-muted">Grave a reunião (presencial ou online) ou envie a gravação; a IA escreve a ata com resumo, decisões e próximos passos</p>
          {notetakerConfigurado() ? (
            <Gravador clientes={clientes.filter((c) => !c.interno && c.status !== 'encerrado').map((c) => ({ id: c.id, nome: c.nome }))} listas={listas.map((l) => ({ id: l.id, nome: l.name }))} />
          ) : (
            <p className="rounded-lg bg-warn-bg px-3 py-2 text-warn">O notetaker precisa de uma chave do Gemini: configure GEMINI_API_KEY na Vercel (ou use o Gemini como IA da plataforma).</p>
          )}
          </Card>
          <Card title="Reuniões">
            {atas.length === 0 ? (
              <p className="py-4 text-center text-muted">Nenhuma ata ainda.</p>
            ) : (
              <ul className="-m-1 flex flex-col gap-1">
                {atas.map((d) => (
                  <li key={d.id}>
                    <Link href={`/reunioes?ata=${d.id}`} aria-current={d.id === ata?.id ? 'true' : undefined} className={`block rounded-lg px-2 py-1.5 ${d.id === ata?.id ? 'bg-tint' : 'hover:bg-hover'}`}>
                      <span className="block truncate font-semibold">{d.titulo.replace(/^Ata — /, '')}</span>
                      <span className="block truncate text-xs text-muted">{dia.format(new Date(d.atualizadoEm))}{d.clienteNome ? `, ${d.clienteNome}` : ''}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card title={ata ? `Ata: ${ata.titulo.replace(/^Ata — /, '')}` : 'Ata'}>
          {ata ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted">Resumo, decisões, próximos passos e transcrição ficam no documento da ata.</p>
              <Link href={`/documentos/${ata.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 font-medium hover:bg-hover"><FileText className="size-4" aria-hidden="true" />Abrir ata em Documentos</Link>
            </div>
          ) : (
            <p className="py-8 text-center text-muted">Grave a primeira reunião para gerar a ata.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
