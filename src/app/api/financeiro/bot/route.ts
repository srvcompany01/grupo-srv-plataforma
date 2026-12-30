import { createHash, timingSafeEqual } from 'node:crypto'
import { EnvioDoBotSchema } from '@/dominio/financeiro-bot'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import { gravarEnvioDoBot } from '@/servicos/financeiro-banco'

export const maxDuration = 60

const resumo = (t: string) => createHash('sha256').update(t).digest()
const responder = (status: number, corpo: object) => Response.json(corpo, { status })

/**
 * Recebe os dados do bot do Mercado Pago (VPS). A plataforma só recebe e mostra: não há nenhuma chamada ao banco.
 * Protegido por FINANCEIRO_BOT_CHAVE (Vercel e VPS). Sem a variável, ou com chave curta, a entrada fica desligada.
 */
export async function POST(req: Request) {
  const chave = process.env.FINANCEIRO_BOT_CHAVE ?? ''
  if (chave.length < 32) return responder(503, { erro: 'Entrada do bot desligada: falta a variável FINANCEIRO_BOT_CHAVE (32 caracteres ou mais).' })
  const enviada = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!timingSafeEqual(resumo(enviada), resumo(chave))) return responder(401, { erro: 'Chave inválida.' })
  const bruto = await req.text()
  if (bruto.length > 2_000_000) return responder(413, { erro: 'Envio grande demais. Divida em partes de até 1.000 movimentos.' })
  let json: unknown
  try { json = JSON.parse(bruto) } catch { return responder(400, { erro: 'O corpo precisa ser JSON.' }) }
  const lido = EnvioDoBotSchema.safeParse(json)
  if (!lido.success) return responder(422, { erro: 'Formato inválido.', campos: lido.error.issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`) })
  try {
    return responder(200, { ok: true, ...(await gravarEnvioDoBot(criarClienteAdmin(), lido.data)) })
  } catch (e) {
    console.error('financeiro/bot', (e as Error).message)
    return responder(500, { erro: 'Não foi possível gravar. Confira se o SQL do financeiro já foi rodado.' })
  }
}
