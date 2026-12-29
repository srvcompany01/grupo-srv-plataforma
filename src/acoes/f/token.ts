'use server'

import { configuracaoFormulario, destinoFinalFormulario, leadQualificado, perguntasVisiveis, pontuacaoFormulario, validarResposta, type MensagemWhatsappFormulario, type RegraDestino, type RespostasFormulario, type ValorResposta } from '@/dominio/formularios'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import type { Json } from '@/infra/supabase/tipos'
import { after } from 'next/server'
import { headers } from 'next/headers'
import { buscarFormularioPublico, concluirRespostaParcial, enviarFormulario, salvarRespostaParcial } from '@/servicos/formularios'
import { enviarLeadMeta } from '@/servicos/meta-conversoes'

const SESSAO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export type RespostaPublica = { ok: true; whatsapp?: MensagemWhatsappFormulario | null; regra?: Pick<RegraDestino, 'titulo' | 'texto' | 'link' | 'destino'> | null } | { erro: string }
export async function enviarFormularioAcao(token: string, form: FormData): Promise<RespostaPublica> {
  if (String(form.get('website') ?? '').trim()) return { ok: true }
  const sb = criarClienteAdmin()
  const formulario = await buscarFormularioPublico(sb, token)
  if (!formulario) return { erro: 'Este formulário não está mais disponível.' }
  const brutas: RespostasFormulario = {}
  for (const c of formulario.campos) {
    const valores = form.getAll(c.key).filter((v): v is string => typeof v === 'string').map((v) => v.trim())
    if (!valores.length) continue
    const valor = valores[0]
    brutas[c.key] = c.tipo === 'checkbox' || c.tipo === 'terms' ? valor === 'on' : c.multipla ? valores.filter(Boolean) : ['number', 'money', 'rating'].includes(c.tipo) && valor !== '' ? Number(valor.replace(',', '.')) : valor
  }
  const respostas: Record<string, Json> = {}
  for (const c of perguntasVisiveis(formulario.campos, brutas)) {
    const erro = validarResposta(c, brutas[c.key])
    if (erro) return { erro }
    if (c.tipo !== 'statement' && brutas[c.key] !== undefined && brutas[c.key] !== '') respostas[c.key] = brutas[c.key]
  }
  const utm: Record<string, string> = {}
  if (formulario.configuracao?.capturarUtm) {
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid']) {
      const v = form.get(`__${k}`); if (typeof v === 'string' && v.trim()) utm[k] = v.slice(0, 500)
    }
    respostas.__utm = utm
  }
  const { regra, whatsapp } = destinoFinalFormulario(formulario.nome, formulario.campos, respostas as RespostasFormulario, configuracaoFormulario(formulario.configuracao), utm)
  try {
    await enviarFormulario(sb, token, respostas)
    const config = configuracaoFormulario(formulario.configuracao)
    if (config.metaPixelId && config.metaApiToken) {
      const h = await headers(), texto = (k: string) => { const v = form.get(k); return typeof v === 'string' && v.trim() ? v.slice(0, 500) : null }
      const ctx = { eventId: texto('__event_id') ?? crypto.randomUUID(), url: texto('__url') ?? '', ip: h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip'), userAgent: h.get('user-agent'), fbp: texto('__fbp'), fbc: texto('__fbc') }
      after(() => enviarLeadMeta(config, formulario.nome, formulario.campos, respostas as RespostasFormulario, ctx))
      if (config.eventosFunil && leadQualificado(config, formulario.campos, respostas as RespostasFormulario)) after(() => enviarLeadMeta(config, formulario.nome, formulario.campos, respostas as RespostasFormulario, { ...ctx, eventId: `${ctx.eventId}-qualificado`, evento: 'QualifiedLead' }))
    }
    const sessao = form.get('__sessao')
    if (config.salvarPorEtapa && typeof sessao === 'string' && SESSAO.test(sessao)) after(() => concluirRespostaParcial(sb, token, sessao).catch(() => undefined))
    return { ok: true, whatsapp, regra: regra ? { titulo: regra.titulo, texto: regra.texto, link: regra.link, destino: regra.destino } : null }
  }
  catch (e) {
    const erro = e as { code?: string; message?: string }
    if (erro.code === 'P0001' && erro.message) return { erro: erro.message }
    console.error(e); return { erro: 'Não foi possível enviar agora. Tente de novo.' }
  }
}

/** Guarda o que já foi respondido (só nos formulários que ligaram "salvar por etapa"). Falha em silêncio: nunca atrapalha quem preenche. */
export async function salvarEtapaFormularioAcao(token: string, sessao: string, brutas: Record<string, ValorResposta>, etapa: number, origem: Record<string, string>): Promise<void> {
  try {
    if (!SESSAO.test(sessao) || !brutas || typeof brutas !== 'object') return
    const sb = criarClienteAdmin()
    const formulario = await buscarFormularioPublico(sb, token)
    if (!formulario?.configuracao?.salvarPorEtapa) return
    const respostas: Record<string, Json> = {}
    for (const c of perguntasVisiveis(formulario.campos, brutas)) {
      const v = brutas[c.key]
      if (c.tipo === 'statement' || v === undefined || v === '') continue
      if (typeof v === 'string' && v.length <= 2000) respostas[c.key] = v.trim()
      else if (typeof v === 'number' && Number.isFinite(v)) respostas[c.key] = v
      else if (typeof v === 'boolean') respostas[c.key] = v
      else if (Array.isArray(v) && v.length <= 50 && v.every((x) => typeof x === 'string' && x.length <= 200)) respostas[c.key] = v
    }
    if (!Object.keys(respostas).length) return
    const utm: Record<string, string> = {}
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid']) if (typeof origem?.[k] === 'string' && origem[k].trim()) utm[k] = origem[k].slice(0, 500)
    await salvarRespostaParcial(sb, token, sessao, respostas, Math.max(0, Math.min(40, Math.trunc(Number(etapa)) || 0)), pontuacaoFormulario(formulario.campos, respostas as RespostasFormulario), utm)
  } catch (e) { console.error('Falha ao guardar resposta parcial', e) }
}
