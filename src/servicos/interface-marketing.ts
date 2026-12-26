import 'server-only'
import { lerLinkBio, MAXIMO_LINKS_BIO, slugValido, urlDaBio, type ResumoBio } from '@/dominio/bio'
import { QUIZ_PADRAO, TEXTO_PADRAO_BOTAO, type Pergunta } from '@/dominio/bio-quiz'
import type { CampoFormulario, ConfigFormulario, RespostasFormulario } from '@/dominio/formularios'
import { analisarSaude } from '@/dominio/gmn'
import type { Supabase } from '@/infra/supabase/servidor'
import { aparenciaDoCliente, resumoDaBioDeVarios, salvarAparencia, salvarPerguntasBio } from './bio'
import { inscritos } from './blog'
import { listarCaixa } from './caixa-de-entrada'
import { atualizarCadastro } from './clientes-plataforma'
import { listarComentarios } from './comentarios-redes'
import { dadosFormularios, respostasFormulario, respostasParciais } from './formularios'
import { recusa, secao } from './interface-geral'
import { detalhesDoLugar, evolucaoDoPerfil, varreduras } from './places'
import { dados } from './resultado'

/** Biolytics, formulários, comentários, hashtags, newsletter, Google Meu Negócio e caixa de vídeos para a interface. */
export type LinkCarga = { id: string; titulo: string; url: string }
export type PaginaBio = { botao: string; links: LinkCarga[]; perguntas: Pergunta[]; final: string; telefone: string }
export type LeadBio = { id: string; dia: string; origem: string; respostas: { p: string; o: string }[] }
export type BioCarga = PaginaBio & { clienteId: string; url: string | null; numeros: ResumoBio; leads: LeadBio[] }
export type RespostaCarga = { id: string; em: string; respostas: RespostasFormulario; perguntas: CampoFormulario[] | null; pontos: number; origem: Record<string, string>; completa: boolean; etapa: number }
export type FormularioCarga = {
  id: string; nome: string; descricao: string; clienteId: string | null; ativo: boolean; token: string; url: string | null; mudou: string | null
  campos: CampoFormulario[]; config: ConfigFormulario; lista: string; responsavel: string; respostas: RespostaCarga[]
}
export type ComentarioCarga = { id: string; plataforma: 'instagram' | 'facebook'; clienteId: string; tipo: 'organico' | 'anuncio'; autor: string; texto: string; onde: string; em: string; resposta: string }
export type PerfilGoogle = {
  clienteId: string; nome: string; categoria: string; endereco: string; horario: string; descricao: string; nota: number | null; avaliacoes: number
  saude: { titulo: string; bom: boolean }[]; notaSaude: number; recentes: { autor: string; nota: number | null; texto: string }[]
}
export type VarreduraCarga = { palavra: string; grade: number; pontos: (number | null)[]; media: number; em: string }
export type GoogleCarga = { perfis: PerfilGoogle[]; varreduras: Record<string, VarreduraCarga[]> }
export type VideoCarga = { id: string; nome: string; clienteId: string; origem: string; tamanho: number; status: string; transcricao: string }
export type Marketing = {
  bio: BioCarga[] | null
  formularios: FormularioCarga[] | null
  comentarios: ComentarioCarga[] | null
  hashtags: Record<string, string> | null
  assinantes: { email: string; nome: string; origem: string; em: string }[] | null
  google: GoogleCarga | null
  videos: VideoCarga[] | null
}

const DE_SEMPRE = '2020-01-01'

async function lerBio(sb: Supabase, hoje: string): Promise<BioCarga[]> {
  const cs = dados(await sb.from('clients').select('id, whatsapp, whatsapp_atendimento, bio_slug, bio_mensagem, bio_botao_texto'))
  if (!cs.length) return []
  const ids = cs.map((c) => c.id)
  const [links, perguntas, leads, resumos] = await Promise.all([
    sb.from('bio_links').select('id, client_id, rotulo, url').in('client_id', ids).order('position').order('created_at'),
    sb.from('bio_perguntas').select('client_id, pergunta, opcoes').in('client_id', ids).order('position').order('created_at'),
    sb.from('bio_leads').select('client_id, day, origem, respostas').in('client_id', ids).order('day', { ascending: false }).limit(1000),
    resumoDaBioDeVarios(sb, cs.map((c) => ({ id: c.id, temWhatsapp: !!(c.whatsapp_atendimento || c.whatsapp) })), DE_SEMPRE, hoje),
  ])
  return cs.map((c) => {
    const proprias = dados(perguntas).filter((p) => p.client_id === c.id).map((p) => ({ pergunta: p.pergunta, opcoes: p.opcoes }))
    return {
      clienteId: c.id, botao: c.bio_botao_texto || TEXTO_PADRAO_BOTAO, final: c.bio_mensagem ?? '', telefone: c.whatsapp_atendimento ?? c.whatsapp ?? '',
      links: dados(links).filter((l) => l.client_id === c.id).map((l) => ({ id: l.id, titulo: l.rotulo, url: l.url })),
      perguntas: proprias.length ? proprias : QUIZ_PADRAO,
      url: c.bio_slug && slugValido(c.bio_slug) ? urlDaBio(c.bio_slug) : null,
      numeros: resumos.get(c.id)!,
      leads: dados(leads).filter((l) => l.client_id === c.id).map((l, i) => ({ id: `lead-${i}`, dia: l.day, origem: l.origem, respostas: Array.isArray(l.respostas) ? (l.respostas as { p: string; o: string }[]) : [] })),
    }
  })
}

async function lerFormularios(sb: Supabase): Promise<FormularioCarga[]> {
  const d = await dadosFormularios(sb)
  const lista = new Map(d.listas.map((l) => [l.id, l.caminho.split(/\s*[/›>]\s*/).pop() ?? l.caminho]))
  const pessoa = new Map(d.equipe.map((p) => [p.id, p.nome]))
  return Promise.all(d.formularios.map(async (f) => {
    const [primeira, parciais] = await Promise.all([respostasFormulario(sb, f.id), respostasParciais(sb, f.id)])
    const paginas = Math.min(10, Math.ceil(primeira.total / 50))
    const resto = await Promise.all(Array.from({ length: Math.max(0, paginas - 1) }, (_, i) => respostasFormulario(sb, f.id, i + 1)))
    return {
      id: f.id, nome: f.nome, descricao: f.descricao ?? '', clienteId: f.clienteId, ativo: f.ativo, token: f.token, url: f.urlPublica ?? null, mudou: f.publicadoEm,
      // A senha da API da Meta nunca sai do servidor.
      campos: f.campos, config: { ...f.configuracao, metaApiToken: '' },
      lista: lista.get(f.listaId) ?? '', responsavel: (f.responsavelId && pessoa.get(f.responsavelId)) || '',
      respostas: [
        ...[primeira, ...resto].flatMap((p) => p.itens).map((r) => ({ id: r.id, em: r.criadaEm, respostas: r.respostas, perguntas: r.perguntas, pontos: r.pontuacao ?? 0, origem: r.origem ?? {}, completa: true, etapa: 0 })),
        ...parciais.map((r) => ({ id: r.id, em: r.atualizadaEm, respostas: r.respostas, perguntas: null, pontos: r.pontuacao ?? 0, origem: r.origem ?? {}, completa: false, etapa: r.etapa })),
      ],
    }
  }))
}

async function lerComentarios(sb: Supabase): Promise<ComentarioCarga[]> {
  const [a, b] = await Promise.all([listarComentarios(sb, { origem: 'organico', filtro: 'todos' }), listarComentarios(sb, { origem: 'anuncio', filtro: 'todos' })])
  if (!a || !b) throw new Error('comentários indisponíveis')
  return [...a, ...b].filter((c) => !c.oculto).sort((x, y) => y.criadoEm.localeCompare(x.criadoEm)).map((c) => ({
    id: c.id, plataforma: c.plataforma, clienteId: c.clienteId, tipo: c.origem, autor: c.autor, texto: c.texto, onde: c.anuncioNome || c.postTexto.replace(/\s+/g, ' ').trim().slice(0, 60), em: c.criadoEm,
    resposta: c.respostas.filter((r) => r.daMarca).pop()?.texto ?? (c.respondidoEm ? '(respondido na rede)' : ''),
  }))
}

/** Só o que já está guardado no banco: abrir a plataforma não gera consulta paga no Google. */
async function lerGoogle(sb: Supabase, hoje: string): Promise<GoogleCarga> {
  const cs = dados(await sb.from('clients').select('id, google_place_id').not('google_place_id', 'is', null))
  const guardados = cs.length ? dados(await sb.from('google_places').select('id').in('id', cs.map((c) => c.google_place_id!))).map((g) => g.id) : []
  const perfis: PerfilGoogle[] = []
  const mapa: Record<string, VarreduraCarga[]> = {}
  await Promise.all(cs.map(async (c) => {
    const [d, ev, vs] = await Promise.all([
      guardados.includes(c.google_place_id!) ? detalhesDoLugar(sb, c.google_place_id!, Number.MAX_SAFE_INTEGER / 3_600_000) : null, evolucaoDoPerfil(sb, c.id), varreduras(sb, c.id),
    ])
    mapa[c.id] = vs.map((v) => ({ palavra: v.palavra, grade: v.grade, pontos: v.pontos.map((p) => p.posicao), media: v.metricas.posicaoMediaTotal, em: v.em }))
    if (!d) return
    const s = analisarSaude(d.perfil, hoje, null, ev)
    perfis.push({
      clienteId: c.id, nome: d.nome, categoria: d.categoria ?? '', endereco: d.endereco, horario: d.horario.join('; '), descricao: d.perfil.resumo ?? '', nota: d.nota, avaliacoes: d.avaliacoes,
      saude: s.itens.map((i) => ({ titulo: i.titulo, bom: i.tom === 'bom' })), notaSaude: s.nota, recentes: d.avaliacoesRecentes.map((r) => ({ autor: r.autor, nota: r.nota, texto: r.texto })),
    })
  }))
  return { perfis, varreduras: mapa }
}

export async function carregarMarketing(sb: Supabase, hoje: string): Promise<Marketing> {
  const [bio, formularios, comentarios, hashtags, assinantes, google, videos] = await Promise.all([
    secao('Biolytics', () => lerBio(sb, hoje)),
    secao('formulários', () => lerFormularios(sb)),
    secao('comentários', () => lerComentarios(sb)),
    secao('hashtags', async () => Object.fromEntries(dados(await sb.from('client_platform_hashtags').select('client_id, hashtags').eq('platform', 'instagram')).map((h) => [h.client_id, h.hashtags]))),
    secao('assinantes', () => inscritos(sb)),
    secao('Google Meu Negócio', () => lerGoogle(sb, hoje)),
    secao('caixa de vídeos', async () => (await listarCaixa(sb)).map((v) => ({ id: v.id, nome: v.nome, clienteId: v.clienteId, origem: v.origem, tamanho: v.tamanho, status: v.status, transcricao: v.transcricao }))),
  ])
  return { bio, formularios, comentarios, hashtags, assinantes, google, videos }
}

export type MudancaBio = Partial<Omit<PaginaBio, 'links'>> & { links?: { id?: string; titulo: string; url: string }[] }

/** Guarda só o que mudou na página da bio. Devolve os códigos dos botões, na ordem da tela. */
export async function salvarBio(sb: Supabase, clienteId: string, m: MudancaBio): Promise<string[]> {
  const ids: string[] = []
  if (m.links) {
    if (m.links.length > MAXIMO_LINKS_BIO) throw recusa(`no máximo ${MAXIMO_LINKS_BIO} botões além do WhatsApp.`)
    // Confere tudo antes de gravar: um botão com erro não deixa a lista pela metade.
    const novos = m.links.map((l) => {
      const lido = lerLinkBio(l.titulo, l.url)
      if ('erro' in lido) throw recusa(`botão "${l.titulo}": ${lido.erro}`)
      return { rotulo: lido.rotulo, url: lido.url, id: l.id }
    })
    const atuais = dados(await sb.from('bio_links').select('id').eq('client_id', clienteId)).map((l) => l.id)
    const ficam = new Set(novos.map((l) => l.id).filter(Boolean))
    const saem = atuais.filter((i) => !ficam.has(i))
    if (saem.length) dados(await sb.from('bio_links').delete().eq('client_id', clienteId).in('id', saem).select('id'))
    for (const [position, l] of novos.entries()) {
      const linha = { rotulo: l.rotulo, url: l.url, position }
      if (l.id && atuais.includes(l.id)) { dados(await sb.from('bio_links').update(linha).eq('id', l.id).eq('client_id', clienteId).select('id')); ids.push(l.id) }
      else {
        const { data, error } = await sb.from('bio_links').insert({ ...linha, client_id: clienteId }).select('id').single()
        if (error) throw error
        ids.push(data.id)
      }
    }
  }
  if (m.botao !== undefined) await salvarAparencia(sb, clienteId, { ...(await aparenciaDoCliente(sb, clienteId)), botaoTexto: m.botao === TEXTO_PADRAO_BOTAO ? '' : m.botao })
  if (m.perguntas) await salvarPerguntasBio(sb, clienteId, m.perguntas.map((p) => ({ pergunta: p.pergunta, opcoes: p.opcoes.join('\n') })))
  if (m.telefone !== undefined) await atualizarCadastro(sb, clienteId, { whatsappAtendimento: m.telefone })
  if (m.final !== undefined) dados(await sb.from('clients').update({ bio_mensagem: m.final.trim().slice(0, 300) || 'Olá! Vim pelo Instagram 😊' }).eq('id', clienteId).select('id'))
  return ids
}
