import { ArrowRight, CircleAlert, FileText, FolderKanban, PartyPopper, Send, Users, Video, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { PontoCliente } from '@/componentes/app/pecas'
import { TituloTela } from '@/componentes/app/TituloTela'
import { Cartao, Etiqueta, Progresso, Vazio, type Tom } from '@/componentes/ui/blocos'
import { dataLocal, gradeDoMes, horaLocal, somarDias, type Ocorrencia } from '@/dominio/agenda'
import { feriadosDoAno, feriadosEntre } from '@/dominio/feriados'
import type { resumirAgendaHome, resumirHome } from '@/dominio/home'
import { Prioridades, RecarregarHome } from './Prioridades'
import { saudacao } from './saudacao'

export type ClienteHome = { id: string; nome: string; cor: string; responsavel: string; abertas: number; atrasadas: number; aprovacao: number; ajustes: number; falhas: number; proxima: string | null; concluidas: number; total: number; pausado: boolean }
export type PropsPainelHome = {
  nome: string; agora: string; hoje: string
  resumo: ReturnType<typeof resumirHome>
  agenda: ReturnType<typeof resumirAgendaHome>
  categorias: Record<string, string>; nomesClientes: Record<string, string>
  eventos: Ocorrencia[]; clientes: ClienteHome[]; ativos: number
  atrasadasOperacao: number; semResponsavel: number; erros: string[]
  children?: ReactNode
}
const formatar = (dia: string, opcoes: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { ...opcoes, timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`)).replace('.', '')
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase())
const diaCurto = (dia: string, hoje: string) => dia === hoje ? 'Hoje' : dia === somarDias(hoje, 1) ? 'Amanhã' : formatar(dia, { day: '2-digit', month: '2-digit' })
const plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`
const ATALHOS: { nome: string; texto: string; href: string; icone: LucideIcon }[] = [
  { nome: 'Clientes', texto: 'Relacionamento e entregas', href: '/clientes', icone: Users },
  { nome: 'Agendamentos', texto: 'Fila de publicações', href: '/agendamentos', icone: Send },
  { nome: 'Painel de Gestão', texto: 'A operação em detalhes', href: '/painel-de-gestao', icone: FolderKanban },
  { nome: 'Documentos', texto: 'Briefings e referências', href: '/documentos', icone: FileText },
]

export function PainelHome({ nome, agora, hoje, resumo: r, agenda, eventos, categorias, nomesClientes, clientes, ativos, atrasadasOperacao, semResponsavel, erros, children }: PropsPainelHome) {
  const minhasOk = !erros.includes('tarefas') && !erros.includes('status')
  const clientesOk = !erros.includes('clientes') && !erros.includes('operacao') && !erros.includes('status')
  const conteudoOk = !erros.includes('conteudo') && !erros.includes('operacao')
  const agendaOk = !erros.includes('agenda') && !erros.includes('google')
  const mes = hoje.slice(0, 7)
  const amanha = somarDias(hoje, 1)
  const feriados = feriadosDoAno(Number(hoje.slice(0, 4)))
  const feriado = feriadosEntre(hoje, somarDias(hoje, 120))[0]
  const diasAte = feriado ? Math.round((Date.parse(feriado.data) - Date.parse(hoje)) / 86_400_000) : 0
  const depois = agenda.proximos.filter((e) => dataLocal(e.inicio) > hoje).slice(0, 4)
  const urgentes = r.pessoais.filter((t) => t.prazo && t.prazo <= amanha).length

  const alertas: { texto: string; href: string; tom: Tom }[] = [
    ...(minhasOk && r.atrasadas ? [{ texto: plural(r.atrasadas, 'tarefa em atraso', 'tarefas em atraso'), href: '/inicio', tom: 'erro' as const }] : []),
    ...(conteudoOk && r.falhas.length ? [{ texto: plural(r.falhas.length, 'publicação com falha', 'publicações com falha'), href: `/tarefas/${r.falhas[0].tarefaId}`, tom: 'erro' as const }] : []),
    ...(conteudoOk && r.ajustes.length ? [{ texto: plural(r.ajustes.length, 'post com ajuste pedido', 'posts com ajuste pedido'), href: `/tarefas/${r.ajustes[0].tarefaId}`, tom: 'aviso' as const }] : []),
    ...(clientesOk && semResponsavel ? [{ texto: plural(semResponsavel, 'entrega sem responsável', 'entregas sem responsável'), href: '/painel-de-gestao', tom: 'aviso' as const }] : []),
  ]
  const atencao = clientes
    .map((c) => ({
      c, peso: (c.atrasadas + c.falhas) * 3 + c.ajustes * 2 + c.aprovacao,
      motivos: [c.atrasadas && `${c.atrasadas} em atraso`, c.falhas && plural(c.falhas, 'publicação com falha', 'publicações com falha'), c.ajustes && `${c.ajustes} com ajuste pedido`, c.aprovacao && `${c.aprovacao} aguardando aprovação`].filter(Boolean).join(', '),
    }))
    .filter((x) => x.peso > 0).sort((a, b) => b.peso - a.peso).slice(0, 5)
  const numeros = [
    { titulo: 'Minhas tarefas', numero: minhasOk ? r.pessoais.length : null, nota: minhasOk ? `${r.hoje} para hoje, ${r.semana} em 7 dias` : 'Dados indisponíveis', href: '/inicio' },
    { titulo: 'Em atraso', numero: minhasOk ? r.atrasadas : null, nota: clientesOk ? `${atrasadasOperacao} nas entregas dos clientes` : 'Minhas tarefas vencidas', href: '/inicio' },
    { titulo: 'Aprovações pendentes', numero: conteudoOk ? r.aguardando.length : null, nota: 'Posts aguardando o cliente', href: '/agendamentos' },
    { titulo: 'Posts agendados', numero: conteudoOk ? r.agendados.length : null, nota: 'Prontos para publicar', href: '/agendamentos' },
  ]

  const compromisso = (e: Ocorrencia, comDia: boolean) => {
    const dia = dataLocal(e.inicio)
    const categoria = e.compromisso?.categoriaId ? categorias[e.compromisso.categoriaId] : undefined
    const cliente = e.compromisso?.clienteId ? nomesClientes[e.compromisso.clienteId] : undefined
    const encerrado = !e.diaInteiro && Date.parse(e.fim) <= Date.parse(agora)
    const agoraMesmo = !e.diaInteiro && !encerrado && Date.parse(e.inicio) <= Date.parse(agora)
    const detalhe = [comDia && diaCurto(dia, hoje), agoraMesmo && `Em andamento até ${horaLocal(e.fim)}`, encerrado && 'Encerrado', categoria, cliente, e.google && 'Google Agenda', !agoraMesmo && !encerrado && !e.diaInteiro && `até ${horaLocal(e.fim)}`].filter(Boolean).join(', ')
    return (
      <li key={`${e.id}-${e.inicio}`} className="flex items-center gap-3">
        <span className={`w-11 shrink-0 font-semibold tabular-nums ${encerrado ? 'text-faint' : ''}`}>{e.diaInteiro ? 'Dia todo' : horaLocal(e.inicio)}</span>
        <Link href={`/agenda?data=${dia}&visao=dia`} className="min-w-0 flex-1 border-l-2 border-action pl-2 hover:bg-hover"><span className="block">{e.titulo}</span><span className="text-xs text-faint">{maiuscula(detalhe)}</span></Link>
        {categoria && /reuni/i.test(categoria) && <Link href="/reunioes" className="botao botao-mini"><Video aria-hidden="true" />Abrir</Link>}
      </li>
    )
  }

  return (
    <div className="page-shell">
      <div className="flex flex-col gap-3">
        <TituloTela titulo="Home" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-base text-muted">{saudacao(nome, agora)}. {maiuscula(formatar(hoje, { weekday: 'long', day: 'numeric', month: 'long' }))}.{minhasOk && ` ${urgentes ? plural(urgentes, 'prioridade até amanhã.', 'prioridades até amanhã.') : 'Nada urgente por agora.'}`}</p>
          {alertas.length > 0 && <ul aria-label="Precisa de atenção" className="flex flex-wrap gap-1.5">{alertas.map((a) => <li key={a.texto}><Link href={a.href} className="block rounded-md hover:underline"><Etiqueta tom={a.tom} icone={CircleAlert}>{a.texto}</Etiqueta></Link></li>)}</ul>}
        </div>

        {erros.length > 0 && <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-warn-bg px-3 py-2 text-warn"><CircleAlert size={16} aria-hidden="true" /><span className="min-w-0 flex-1">Alguns dados não carregaram. Os demais continuam disponíveis.</span><RecarregarHome /></div>}

        <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Prioridades hoje={hoje} indisponivel={!minhasOk} tarefas={r.prioridades.map(({ id, titulo, prazo, horario, prioridade, clienteNome, clienteCor, listaNome, responsaveis }) => ({ id, titulo, prazo, horario, prioridade, clienteNome, clienteCor, listaNome, responsavel: responsaveis[0]?.nome ?? null }))} />

          <Cartao titulo="Agenda de hoje" acao={<Link href="/agenda" className="botao botao-fantasma botao-mini">Ver agenda</Link>}>
            {agenda.doDia.length > 0
              ? <ul className="flex flex-col gap-2">{agenda.doDia.map((e) => compromisso(e, false))}</ul>
              : <Vazio titulo={agendaOk ? 'Dia livre' : 'Agenda parcialmente indisponível'} texto={agendaOk ? 'Nenhum compromisso para hoje.' : 'Abra a agenda para conferir seus compromissos.'} />}
            {depois.length > 0 && <><h3 className="mb-2 mt-3 border-t border-line pt-3 text-xs font-medium text-muted">Próximos 14 dias</h3><ul className="flex flex-col gap-2">{depois.map((e) => compromisso(e, true))}</ul></>}
            <p className="mt-3 flex items-center gap-2 border-t border-line pt-2 text-xs text-faint"><span className="flex-1">Horários de Belém</span><Link href="/reunioes" className="text-link hover:underline">Reuniões</Link></p>
          </Cartao>

          {children}

          <Cartao titulo="Clientes que precisam de atenção">
            {!clientesOk ? <Vazio titulo="Clientes indisponíveis no momento" texto="Os dados podem ser consultados na área de clientes." /> : atencao.length === 0 ? <Vazio titulo="Nenhum alerta" texto="Sem atrasos nem aprovações pendentes." /> : (
              <ul className="-my-1 divide-y divide-line">
                {atencao.map(({ c, motivos }) => (
                  <li key={c.id}>
                    <Link href={`/clientes/${c.id}`} className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left hover:bg-hover">
                      <PontoCliente cor={c.cor} />
                      <span className="min-w-0 flex-1"><span className="block font-medium">{c.nome}</span><span className="text-xs text-muted">{motivos}</span></span>
                      <ArrowRight size={14} aria-hidden="true" className="text-faint" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Meus números">
          {numeros.map((n) => (
            <Link key={n.titulo} href={n.href} className="min-w-0 rounded-xl border border-line bg-surface p-3 hover:bg-hover">
              <span className="block text-xs text-muted">{n.titulo}</span>
              <span className="block text-2xl font-semibold tabular-nums">{n.numero ?? '—'}</span>
              <span className="block text-xs text-muted">{n.nota}</span>
            </Link>
          ))}
        </div>

        <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Cartao semRecuo titulo={`Como estão os clientes${clientesOk ? ` (${plural(ativos, 'ativo', 'ativos')})` : ''}`} acao={<Link href="/clientes" className="botao botao-fantasma botao-mini">Ver clientes</Link>}>
            {!clientesOk ? <Vazio titulo="Panorama indisponível no momento" texto="Os dados podem ser consultados na área de clientes." />
              : clientes.length === 0 ? <Vazio icone={Users} titulo="Seus clientes vão aparecer aqui" texto="Acompanhe as entregas assim que os primeiros clientes forem cadastrados." />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[34rem] tabular-nums">
                    <thead><tr className="border-b border-line text-left text-xs text-muted">{['Cliente', 'Abertas', 'Em atraso', 'Aprovação', 'Próx. prazo', 'Concluídas'].map((t) => <th key={t} className="px-3 py-2 font-medium">{t}</th>)}</tr></thead>
                    <tbody>{clientes.slice(0, 6).map((c) => {
                      const feito = c.total ? Math.round((c.concluidas / c.total) * 100) : 0
                      return (
                        <tr key={c.id} className="border-b border-line last:border-0 hover:bg-hover">
                          <td className="px-3 py-2"><Link href={`/clientes/${c.id}`} className="flex min-w-0 items-center gap-2 hover:underline"><PontoCliente cor={c.cor} /><span className="min-w-0"><span className="block font-medium">{c.nome}</span><span className="block text-xs text-faint">{c.pausado ? 'Pausado, ' : ''}{c.responsavel}</span></span></Link></td>
                          <td className="px-3 py-2">{c.abertas || '—'}</td>
                          <td className="px-3 py-2">{c.atrasadas ? <Etiqueta tom="erro">{c.atrasadas}</Etiqueta> : '—'}</td>
                          <td className="px-3 py-2">{conteudoOk ? c.aprovacao || '—' : '—'}</td>
                          <td className="px-3 py-2">{c.proxima ? diaCurto(c.proxima, hoje) : '—'}</td>
                          <td className="px-3 py-2"><span className="flex items-center gap-2"><span className="w-16"><Progresso valor={feito} rotulo={`${c.concluidas} de ${c.total} tarefas concluídas`} /></span><span className="text-xs text-muted">{c.total ? `${feito}%` : '—'}</span></span></td>
                        </tr>
                      )
                    })}</tbody>
                  </table>
                </div>
              )}
            <p className="border-t border-line px-3 py-2 text-xs text-faint">Tarefas e subtarefas dos clientes visíveis para você.</p>
          </Cartao>

          <Cartao titulo={maiuscula(formatar(`${mes}-01`, { month: 'long', year: 'numeric' }))}>
            <div className="grid grid-cols-7 gap-1 text-center tabular-nums">
              {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <span key={i} aria-hidden="true" className="py-1 text-xs text-faint">{d}</span>)}
              {gradeDoMes(mes).map((dia) => {
                const temEvento = eventos.some((e) => dataLocal(e.inicio) <= dia && Date.parse(e.fim) > Date.parse(`${dia}T00:00:00-03:00`))
                const cor = dia === hoje ? 'bg-action font-semibold text-white hover:bg-action-hover' : `hover:bg-hover ${!dia.startsWith(mes) ? 'text-faint' : feriados.has(dia) ? 'font-semibold text-bad' : ''}`
                return <Link key={dia} href={`/agenda?data=${dia}&visao=dia`} aria-current={dia === hoje ? 'date' : undefined} title={feriados.get(dia)} aria-label={`${formatar(dia, { day: 'numeric', month: 'long' })}${feriados.get(dia) ? `, ${feriados.get(dia)}` : ''}${temEvento ? ', com compromisso' : ''}`} className={`relative flex h-8 items-center justify-center rounded-lg ${cor}`}>{Number(dia.slice(8))}{temEvento && <span className={`absolute bottom-1 size-1 rounded-full ${dia === hoje ? 'bg-[#fff]' : 'bg-action'}`} />}</Link>
              })}
            </div>
            {feriado && <p className="mt-3 flex items-center gap-2 border-t border-line pt-3"><PartyPopper size={16} aria-hidden="true" className="text-muted" /><span className="min-w-0 flex-1"><span className="block font-medium">{feriado.nome}</span><span className="text-xs text-muted">{diasAte === 0 ? 'Feriado de hoje' : `Próximo feriado, ${diasAte === 1 ? 'amanhã' : `em ${diasAte} dias`}`}</span></span><span className="text-muted">{formatar(feriado.data, { day: '2-digit', month: '2-digit' })}</span></p>}
          </Cartao>
        </div>

        <nav aria-label="Acesso rápido" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {ATALHOS.map((a) => <Link key={a.href} href={a.href} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl border border-line bg-surface p-3 hover:bg-hover"><a.icone size={17} aria-hidden="true" className="shrink-0 text-muted" /><span className="min-w-0"><span className="block font-medium">{a.nome}</span><span className="block text-xs text-muted">{a.texto}</span></span></Link>)}
        </nav>
      </div>
    </div>
  )
}
