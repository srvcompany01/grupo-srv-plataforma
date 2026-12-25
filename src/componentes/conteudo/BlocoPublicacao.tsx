'use client'

import { CalendarClock, ExternalLink, Send, TriangleAlert, Zap } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { agendarPostAcao, cancelarAgendamentoAcao, publicarAgoraAcao } from '@/app/(app)/conteudo/acoes'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Campo } from '@/componentes/tarefas/tela/Campo'
import { Etiqueta } from '@/componentes/ui/blocos'
import { dataLocal, horaLocal } from '@/dominio/agenda'
import type { Aprovacao, Formato } from '@/dominio/conteudo'
import { ALVOS, MAX_COLLABS, ROTULO_ALVO, ROTULO_ESTRATEGIA_TESTE, situacaoPublicacao, type Alvo, type EstrategiaTeste } from '@/dominio/publicacao'
import type { PublicacaoDoPost } from '@/servicos/conteudo'
import { NomeCliente } from '@/componentes/NomeCliente'

export type ContaMeta = { pagina: string; instagram: { id: string; usuario: string } | null } | { erro: string } | null

const quando = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })

/** Agendar / publicar o post no Instagram e no Facebook, com ou sem a aprovação do cliente no portal. */
export function BlocoPublicacao({ tarefaId, p, conta, formato, aprovacao, hoje }: { tarefaId: string; p: PublicacaoDoPost; conta: ContaMeta; formato: Formato; aprovacao: Aprovacao; hoje: string }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [pendente, iniciar] = useTransition()
  const temIg = !!conta && !('erro' in conta) && !!conta.instagram
  const temFb = !!conta && !('erro' in conta)
  const [data, setData] = useState(p.em ? dataLocal(p.em) : p.dataPrevista ?? hoje)
  const [hora, setHora] = useState(p.em ? horaLocal(p.em) : '18:00')
  const [alvos, setAlvos] = useState<Alvo[]>(p.alvos.length ? p.alvos : [...(temIg ? ['instagram' as const] : []), ...(temFb && formato !== 'stories' ? ['facebook' as const] : [])])
  const [collabs, setCollabs] = useState(p.collabs.map((c) => `@${c}`).join(' '))
  // Reels de teste: só Reels, só Instagram e sem collab. Marcado, a collab some; sem a marca, a estratégia é esquecida.
  const [teste, setTeste] = useState<EstrategiaTeste | null>(p.teste)
  const podeTeste = formato === 'reels' && alvos.length === 1 && alvos[0] === 'instagram'
  const testeAtivo = podeTeste ? teste : null
  const aceitaCollab = alvos.includes('instagram') && formato !== 'stories' && !testeAtivo
  const situacao = situacaoPublicacao({ status: p.status, em: p.em, modo: p.modo, aprovacao }, new Date())
  const agendado = p.status === 'agendado' || p.status === 'publicando'
  const alternar = (a: Alvo) => setAlvos((v) => (v.includes(a) ? v.filter((x) => x !== a) : [...v, a]))

  const rodar = (fn: () => Promise<{ ok?: string; erro?: string } | null>) => iniciar(async () => { if (avisar(await fn(), true)) router.refresh() })
  const agendar = (modo: 'aprovacao' | 'direto') => rodar(() => agendarPostAcao(tarefaId, { data, hora, alvos, modo, collabs: aceitaCollab ? collabs : '', teste: testeAtivo }))
  const agora = async () => {
    if (!(await confirmar({ titulo: 'Publicar agora?', descricao: `O post sai já em ${alvos.map((a) => ROTULO_ALVO[a]).join(' e ')}, sem esperar a aprovação do cliente.`, confirmar: 'Publicar agora' }))) return
    rodar(() => publicarAgoraAcao(tarefaId, alvos, aceitaCollab ? collabs : '', testeAtivo))
  }

  const tom = p.status === 'publicado' ? 'ok' : p.status === 'falhou' ? 'erro' : agendado ? 'aviso' : 'neutro'

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-semibold">Publicação no Instagram e Facebook</h4>
        <Etiqueta tom={tom}>{situacao}</Etiqueta>
        {p.teste && <span title={ROTULO_ESTRATEGIA_TESTE[p.teste]}><Etiqueta>Reels de teste {p.teste === 'MANUAL' ? 'manual' : 'automático'}</Etiqueta></span>}
      </div>

      {p.cliente?.googlePerfil && <p className="text-xs text-muted">Google Meu Negócio: <strong>perfil ligado</strong> (vai o texto e a primeira foto)</p>}
      {!p.cliente?.paginaId ? (
        <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-warn">
          <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{p.cliente ? <>O cliente <NomeCliente nome={p.cliente.nome} href={`/clientes/${p.cliente.id}`} /> ainda não tem a Página do Facebook no cadastro (campo &quot;Biblioteca de anúncios do Meta&quot;).</> : 'Este post não tem cliente.'}</span>
        </p>
      ) : conta && 'erro' in conta ? (
        <p className="rounded-lg bg-bad-bg px-3 py-2 text-bad">Não consegui ler a Página do cliente na Meta: {conta.erro}</p>
      ) : conta ? (
        <p className="text-xs text-muted">Facebook: <strong>{conta.pagina}</strong>, Instagram: {conta.instagram ? <strong>@{conta.instagram.usuario}</strong> : <span className="text-bad">não ligado à Página</span>}</p>
      ) : null}

      {p.status === 'publicado' ? (
        <div className="flex flex-col gap-1">
          {p.publicadoEm && <p className="text-muted">Publicado {quando.format(new Date(p.publicadoEm))}.</p>}
          <div className="flex flex-wrap gap-3">
            {p.igLink && <a href={p.igLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline font-medium text-link">Ver no Instagram <ExternalLink size={12} aria-hidden="true" /></a>}
            {p.collabs.length > 0 && <span className="text-muted">Collab com {p.collabs.map((c) => `@${c}`).join(', ')}</span>}
            {p.googleLink && <a href={p.googleLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline font-medium text-link">Ver no Google <ExternalLink size={12} aria-hidden="true" /></a>}
            {p.fbLink && <a href={p.fbLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline font-medium text-link">Ver no Facebook <ExternalLink size={12} aria-hidden="true" /></a>}
          </div>
        </div>
      ) : (
        <>
          {p.status === 'falhou' && p.erro && <p className="rounded-lg bg-bad-bg px-3 py-2 text-bad">{p.erro}</p>}
          {agendado && p.em && <p className="text-muted">Marcado para <strong>{quando.format(new Date(p.em))}</strong> em {p.alvos.map((a) => ROTULO_ALVO[a]).join(' e ')}{p.collabs.length ? ` (collab com ${p.collabs.map((c) => `@${c}`).join(', ')})` : ''}{p.modo === 'aprovacao' ? ', depois da aprovação do cliente' : ', sem aprovação'}.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Data"><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
            <Campo rotulo="Hora"><input type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></Campo>
            <Campo solto rotulo="Onde publicar" className="sm:col-span-2">
              <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
                {ALVOS.filter((a) => a !== 'google' || p.cliente?.googlePerfil || alvos.includes('google')).map((a) => (
                  <label key={a} className="flex items-center gap-1.5"><input type="checkbox" checked={alvos.includes(a)} onChange={() => alternar(a)} disabled={a !== 'instagram' && formato === 'stories'} /> {ROTULO_ALVO[a]}</label>
                ))}
              </div>
            </Campo>
          </div>
          {formato === 'reels' && (
            <div className="flex flex-col gap-1 rounded-lg bg-subtle p-2.5">
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={!!testeAtivo} disabled={!podeTeste} onChange={(e) => setTeste(e.target.checked ? (teste ?? 'MANUAL') : null)} />
                Publicar como Reels de teste
              </label>
              <p className="text-xs text-faint">{podeTeste ? 'O Reels aparece primeiro só para quem não te segue, para você ver como se sai antes de mostrar aos seguidores.' : 'Disponível só com o Instagram marcado e nenhuma outra rede.'}</p>
              {testeAtivo && (
                <div className="flex flex-col gap-1 pl-6">
                  {(['MANUAL', 'SS_PERFORMANCE'] as const).map((e) => (
                    <label key={e} className="flex items-start gap-2"><input type="radio" name={`teste-${tarefaId}`} checked={teste === e} onChange={() => setTeste(e)} className="mt-1" />{e === 'MANUAL' ? 'Manual' : 'Automática'}: {ROTULO_ESTRATEGIA_TESTE[e].replace(/^liberação (manual|automática) /, '')}</label>
                  ))}
                  <p className="text-xs text-faint">Na liberação manual, quem libera é você, pelo aplicativo do Instagram (a Meta não deixa liberar pela plataforma).</p>
                </div>
              )}
            </div>
          )}
          {aceitaCollab && (
            <Campo rotulo={`Collab no Instagram (opcional, até ${MAX_COLLABS} perfis)`} dica="O post sai como coautoria: cada perfil recebe o convite no Instagram e, quando aceita, o post aparece nos dois perfis. O perfil convidado precisa ser público.">
              <input value={collabs} onChange={(e) => setCollabs(e.target.value)} placeholder="@perfil1 @perfil2" />
            </Campo>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="botao botao-primario" disabled={pendente} onClick={() => agendar('aprovacao')}>
              <Send size={15} aria-hidden="true" /> {aprovacao === 'aprovado' ? 'Agendar (já aprovado)' : aprovacao === 'aguardando' ? 'Salvar horário (aguardando o cliente)' : 'Enviar para aprovação e agendar'}
            </button>
            <button type="button" className="botao" disabled={pendente} onClick={() => agendar('direto')}><CalendarClock size={15} aria-hidden="true" /> Agendar sem aprovação</button>
            <button type="button" className="botao" disabled={pendente} onClick={agora}><Zap size={15} aria-hidden="true" /> Publicar agora</button>
            {(agendado || p.status === 'falhou') && <button type="button" className="botao botao-fantasma" disabled={pendente} onClick={() => rodar(() => cancelarAgendamentoAcao(tarefaId))}>Cancelar agendamento</button>}
          </div>
          <p className="text-xs text-faint">Com aprovação, o post aparece no portal do cliente com o dia e a hora; quando ele aprovar, sai no horário (ou na hora, se o horário já passou).</p>
        </>
      )}
    </div>
  )
}
