import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXEMPLO_DE_ENVIO } from '@/dominio/financeiro-bot'

const gravar = vi.fn(async () => ({ movimentos: 2, insights: 1, retrato: true }))
vi.mock('@/infra/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
vi.mock('@/servicos/financeiro-banco', () => ({ gravarEnvioDoBot: gravar }))

const chave = 'chave-de-teste-com-mais-de-32-caracteres'
const enviar = async (corpo: unknown, autorizacao?: string) => {
  const { POST } = await import('@/app/api/financeiro/bot/route')
  return POST(new Request('http://localhost/api/financeiro/bot', {
    method: 'POST',
    headers: autorizacao ? { authorization: autorizacao } : {},
    body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  }))
}

describe('entrada do bot do financeiro', () => {
  beforeEach(() => { process.env.FINANCEIRO_BOT_CHAVE = chave; gravar.mockClear() })
  afterEach(() => { delete process.env.FINANCEIRO_BOT_CHAVE })

  it('fica desligada sem chave ou com chave curta', async () => {
    delete process.env.FINANCEIRO_BOT_CHAVE
    expect((await enviar(EXEMPLO_DE_ENVIO, `Bearer ${chave}`)).status).toBe(503)
    process.env.FINANCEIRO_BOT_CHAVE = 'curta'
    expect((await enviar(EXEMPLO_DE_ENVIO, 'Bearer curta')).status).toBe(503)
    expect(gravar).not.toHaveBeenCalled()
  })

  it('recusa quem não manda a chave certa', async () => {
    expect((await enviar(EXEMPLO_DE_ENVIO)).status).toBe(401)
    expect((await enviar(EXEMPLO_DE_ENVIO, 'Bearer outra')).status).toBe(401)
    expect(gravar).not.toHaveBeenCalled()
  })

  it('grava o exemplo mostrado na tela de Integrações', async () => {
    const r = await enviar(EXEMPLO_DE_ENVIO, `Bearer ${chave}`)
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ ok: true, movimentos: 2 })
    expect(gravar).toHaveBeenCalledOnce()
  })

  it('não grava corpo inválido', async () => {
    expect((await enviar('isto não é json', `Bearer ${chave}`)).status).toBe(400)
    expect((await enviar({ movimentos: [{ id: 'x' }] }, `Bearer ${chave}`)).status).toBe(422)
    expect(gravar).not.toHaveBeenCalled()
  })
})
