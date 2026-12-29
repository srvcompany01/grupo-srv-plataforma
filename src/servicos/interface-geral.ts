import { lerCores, type Cores } from '@/dominio/cores'
import { dataLocal, horaLocal, instante, ocorrencias, somarDias, type CamposCompromisso, type Ocorrencia } from '@/dominio/agenda'
import { mencoesParaEdicao } from '@/dominio/mencoes'
import { ROTULO_STATUS_TIME, minutosDesde, situacao, type StatusTime } from '@/dominio/time'
import type { Perfil } from '@/infra/supabase/sessao'
import type { Supabase } from '@/infra/supabase/servidor'
import { atualizarCompromisso, buscarCompromisso, criarCompromisso, criarEtiqueta, listarCompromissos, listarEtiquetas } from './agenda'
import { listarAvisos } from './avisos'
import { listarLancamentos } from './financeiro'
import { statusGoogle } from './google-agenda'
import { dados } from './resultado'
import { atividadeDesde, quadroDoTime } from './time'
import { listarUsuarios } from './usuarios'

/** As outras áreas da interface. Cada uma é isolada: a que falhar vem nula e as outras continuam. */
export type Avisos = { id: string; destino: string; titulo: string; texto: string; quem: string; em: string; lido: boolean }[]
export type EventoCarga = { id: string; dia: string; hora: string; titulo: string; categoriaId: string | null; tag: string; clienteId: string; repete: boolean }
export type Agenda = { eventos: EventoCarga[]; categorias: { id: string; nome: string; cor: string }[]; tags: { id: string; nome: string }[]; google: string | null }
export type MensagemCarga = { id: string; autor: string; texto: string; em: string; respostas: { id: string; autor: string; texto: string }[] }
export type Chat = { canais: { id: string; nome: string; comId: string | null; mensagens: MensagemCarga[] }[] }
export type Time = { pessoas: { id: string; status: StatusTime; rotulo: string; fora: boolean; minutosHoje: number; saiuHaMin: number | null }[]; atividade: { usuarioId: string; dia: string; minutos: number }[] }
export type Lancamentos = { id: string; tipo: 'entrada' | 'saida'; categoria: string; descricao: string; centavos: number; data: string; pago: boolean; clienteId: string | null }[]
export type Usuarios = { id: string; nome: string; email: string; papel: string; clienteId: string | null; ativo: boolean }[]
export type Vivo = { avisos: Avisos | null; chat: Chat | null; time: Time | null }
export type Geral = Vivo & { agenda: Agenda | null; financeiro: Lancamentos | null; usuarios: Usuarios | null; cores: Cores | null }

export async function secao<T>(nome: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn()
  } catch (e) {
    console.error(`Interface: falha ao ler ${nome}.`, e)
    return null
  }
}

async function lerAvisos(sb: Supabase): Promise<Avisos> {
  return (await listarAvisos(sb, 60)).map((a) => ({
    id: a.id, destino: a.href, quem: a.atorNome, em: a.criadoEm, lido: a.lido,
    titulo: a.mensagem ? 'Aviso da plataforma' : `${a.atorNome || 'Alguém'} mencionou você`,
    texto: a.mensagem ?? `Em “${a.onde}”`,
  }))
}

export const diaEHora = (o: Ocorrencia) => ({ dia: dataLocal(o.inicio), hora: o.diaInteiro ? '00:00' : horaLocal(o.inicio) })

/** Só o que a pessoa mudou na tela; o resto do compromisso (duração, visibilidade, pessoas) fica como está. */
export type MudancaEvento = { dia?: string; hora?: string; titulo?: string; categoriaId?: string | null; tag?: string; clienteId?: string | null }

export const recusa = (message: string) => Object.assign(new Error(message), { code: 'P0001' })

export async function salvarEvento(sb: Supabase, id: string | null, e: MudancaEvento): Promise<string> {
  const atual = id ? await buscarCompromisso(sb, id) : null
  if (id && !atual) throw recusa('Compromisso não encontrado ou sem permissão.')
  const titulo = (e.titulo ?? atual?.titulo ?? '').trim()
  if (!titulo || titulo.length > 120) throw recusa('Dê um título de até 120 caracteres.')
  const dia = e.dia ?? (atual ? dataLocal(atual.inicio) : ''), hora = e.hora ?? (atual ? horaLocal(atual.inicio) : '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora) || Number.isNaN(instante(dia, hora).getTime())) throw recusa('Informe a data e o horário.')
  // Dia inteiro continua dia inteiro até a pessoa escolher um horário.
  const diaInteiro = !!atual?.diaInteiro && (e.hora === undefined || e.hora === '00:00')
  const duracao = !atual || (atual.diaInteiro && !diaInteiro) ? 3_600_000 : Date.parse(atual.fim) - Date.parse(atual.inicio)
  const inicio = instante(dia, hora)
  let tags = atual?.tags ?? []
  if (e.tag !== undefined) {
    const nome = e.tag.trim().slice(0, 40), todas = await listarEtiquetas(sb, 'tag')
    const tem = todas.find((t) => t.nome.toLowerCase() === nome.toLowerCase())
    // "equipe" é o texto que a tela põe quando a tag fica em branco.
    const tag = tem ?? (!nome || nome === 'equipe' ? null : await criarEtiqueta(sb, 'tag', nome, '#64748b'))
    tags = [...new Set([...(tag ? [tag.id] : []), ...tags.slice(1)])]
  }
  const campos: CamposCompromisso = {
    titulo, descricao: atual?.descricao ?? '', inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + duracao).toISOString(), diaInteiro, tags,
    visibilidade: atual?.visibilidade ?? 'privado', repetir: atual?.repetir ?? 'nunca', repetirAte: atual?.repetirAte ?? null, pessoas: atual?.pessoas ?? [], puladas: atual?.puladas ?? [],
    clienteId: e.clienteId === undefined ? (atual?.clienteId ?? null) : e.clienteId, categoriaId: e.categoriaId === undefined ? (atual?.categoriaId ?? null) : e.categoriaId,
  }
  if (!atual) return criarCompromisso(sb, campos)
  await atualizarCompromisso(sb, atual.id, campos)
  return atual.id
}

async function lerAgenda(sb: Supabase, eu: Perfil, hoje: string): Promise<Agenda> {
  const de = somarDias(hoje, -365), ate = somarDias(hoje, 365)
  const [compromissos, categorias, tags, google] = await Promise.all([
    listarCompromissos(sb, de, ate), listarEtiquetas(sb, 'categoria'), listarEtiquetas(sb, 'tag'), secao('conta do Google', () => statusGoogle(eu.id)),
  ])
  const nomeTag = new Map(tags.map((t) => [t.id, t.nome]))
  return {
    eventos: ocorrencias(compromissos, de, ate).map((o) => ({
      id: o.compromisso!.id, ...diaEHora(o), titulo: o.titulo, categoriaId: o.compromisso!.categoriaId,
      tag: nomeTag.get(o.compromisso!.tags[0]) ?? '', clienteId: o.compromisso!.clienteId ?? '', repete: o.compromisso!.repetir !== 'nunca',
    })),
    categorias: categorias.map((c) => ({ id: c.id, nome: c.nome, cor: c.cor })),
    tags: tags.map((t) => ({ id: t.id, nome: t.nome })),
    google: google?.email ?? null,
  }
}

const LIMITE_CHAT = 1000

async function lerChat(sb: Supabase, eu: Perfil): Promise<Chat> {
  const [canais, linhas] = await Promise.all([
    sb.from('chat_channels').select('id, name, is_private').is('archived_at', null).order('name').then(dados),
    sb.from('chat_messages').select('id, channel_id, parent_id, body, created_at, profiles!chat_messages_author_id_fkey(full_name), chat_attachments(file_name)').order('created_at', { ascending: false }).limit(LIMITE_CHAT).then(dados),
  ])
  linhas.reverse()
  const outro = new Map<string, string>()
  if (canais.some((c) => c.name.startsWith('dm-'))) {
    const membros = dados(await sb.from('chat_members').select('channel_id, user_id').in('channel_id', canais.filter((c) => c.name.startsWith('dm-')).map((c) => c.id)))
    for (const m of membros) if (m.user_id !== eu.id) outro.set(m.channel_id, m.user_id)
  }
  const texto = (l: (typeof linhas)[number]) => [mencoesParaEdicao(l.body), ...l.chat_attachments.map((a) => `[arquivo] ${a.file_name}`)].filter(Boolean).join('\n')
  const respostas = new Map<string, MensagemCarga['respostas']>()
  for (const l of linhas) if (l.parent_id) respostas.set(l.parent_id, [...(respostas.get(l.parent_id) ?? []), { id: l.id, autor: l.profiles?.full_name ?? '', texto: texto(l) }])
  return {
    canais: canais.map((c) => ({
      id: c.id, nome: c.name, comId: c.name.startsWith('dm-') ? (outro.get(c.id) ?? '') : null,
      mensagens: linhas.filter((l) => l.channel_id === c.id && !l.parent_id).map((l) => ({ id: l.id, autor: l.profiles?.full_name ?? '', texto: texto(l), em: l.created_at, respostas: respostas.get(l.id) ?? [] })),
    })),
  }
}

async function lerTime(sb: Supabase, hoje: string): Promise<Time> {
  const [quadro, atividade] = await Promise.all([quadroDoTime(sb, hoje), atividadeDesde(sb, somarDias(hoje, -92))])
  if (!quadro) throw new Error('Presença da equipe indisponível.')
  const agora = new Date()
  return {
    pessoas: quadro.map((m) => ({
      id: m.id, status: m.status, rotulo: ROTULO_STATUS_TIME[m.status], fora: situacao(m, agora) === 'offline', minutosHoje: m.minutosHoje, saiuHaMin: minutosDesde(m.ativoEm ?? m.vistoEm, agora),
    })),
    atividade: atividade.map((a) => ({ usuarioId: a.usuarioId, dia: a.dia, minutos: a.minutos })),
  }
}

/** O que muda por conta de outras pessoas: a tela busca de novo de tempos em tempos. */
export async function carregarVivo(sb: Supabase, eu: Perfil, hoje: string): Promise<Vivo> {
  const [avisos, chat, time] = await Promise.all([secao('avisos', () => lerAvisos(sb)), secao('chat', () => lerChat(sb, eu)), secao('equipe', () => lerTime(sb, hoje))])
  return { avisos, chat, time }
}

export async function carregarGeral(sb: Supabase, eu: Perfil, hoje: string): Promise<Geral> {
  const admin = eu.papel === 'admin'
  const [vivo, agenda, financeiro, usuarios, cores] = await Promise.all([
    carregarVivo(sb, eu, hoje),
    secao('agenda', () => lerAgenda(sb, eu, hoje)),
    // Dinheiro e usuários só saem do servidor para o administrador (a RLS também recusa os demais).
    admin ? secao('financeiro', () => listarLancamentos(sb, somarDias(hoje, -400), somarDias(hoje, 400)).then((l) => l.map(({ id, tipo, categoria, descricao, centavos, data, pago, clienteId }) => ({ id, tipo, categoria, descricao, centavos, data, pago, clienteId })))) : null,
    admin ? secao('usuários', () => listarUsuarios(sb).then((l) => l.map((u) => ({ id: u.id, nome: u.nome, email: u.email, papel: u.papel, clienteId: u.cliente?.id ?? null, ativo: u.ativo })))) : null,
    secao('cores', async () => {
      const { data, error } = await sb.from('app_settings').select('value').eq('key', 'tema_novo').maybeSingle()
      if (error) throw error
      return lerCores(data?.value)
    }),
  ])
  return { ...vivo, agenda, financeiro, usuarios, cores }
}
