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
export default async function Reunioes() {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const [clientes, listas, docs] = await Promise.all([
    listarClientes(sb),
    sb.from('lists').select('id, name').is('archived_at', null).order('name').then(dados),
    listarDocumentos(sb).catch(() => []),
  ])
  const atas = docs.filter((d) => d.titulo.startsWith('Ata — ') && !d.arquivadoEm).slice(0, 12)

  return (
    <div className="page-shell">
      <div className="grid items-start gap-3 lg:grid-cols-[24rem_minmax(0,1fr)]">
        <Card title="Nova reunião">
          <p className="mb-3 text-xs text-muted">Grave a reunião (presencial ou online) ou envie a gravação; a IA escreve a ata com resumo, decisões e próximos passos</p>
          {notetakerConfigurado() ? (
            <Gravador clientes={clientes.filter((c) => !c.interno && c.status !== 'encerrado').map((c) => ({ id: c.id, nome: c.nome }))} listas={listas.map((l) => ({ id: l.id, nome: l.name }))} />
          ) : (
            <p className="rounded-lg bg-warn-bg px-3 py-2 text-warn">O notetaker precisa de uma chave do Gemini: configure GEMINI_API_KEY na Vercel (ou use o Gemini como IA da plataforma).</p>
          )}
        </Card>
        <Card title="Últimas atas">
          <p className="text-xs text-muted">Ficam em Documentos, com a transcrição numa página separada</p>
          {atas.length === 0 ? (
            <p className="py-8 text-center text-muted">Nenhuma ata ainda.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {atas.map((d) => (
                <li key={d.id}>
                  <Link href={`/documentos/${d.id}`} className="flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-hover">
                    <FileText className="size-4 shrink-0 text-faint" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium">{d.titulo.replace(/^Ata — /, '')}</span>
                    <span className="shrink-0 text-xs text-faint">{dia.format(new Date(d.atualizadoEm))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
