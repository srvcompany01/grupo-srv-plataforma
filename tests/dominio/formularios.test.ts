import { describe, expect, it } from 'vitest'
import { camposOferecidos, ConfigFormularioSchema, configuracaoFormulario, destinoFinalFormulario, interpolarTexto, leadQualificado, regraDestinoFormulario, respostasDoForm, telefoneComMascara, validarResposta, type CampoFormulario } from '@/dominio/formularios'
import type { DefinicaoCampo } from '@/dominio/personalizacao'

const def = (id: string, tipo: DefinicaoCampo['tipo']): DefinicaoCampo => ({ id, espacoId: null, nome: id, tipo, configuracao: {}, cor: '#000000', icone: 'type' })

it('oferece título, descrição e só os tipos preenchíveis', () => {
  const chaves = camposOferecidos([def('a', 'text'), def('b', 'formula'), def('c', 'files')]).map((c) => c.key)
  expect(chaves).toEqual(['title', 'description', 'a'])
})

it('converte números, caixas e omite vazios', () => {
  const campos = ['title', 'n', 'ok', 'vazio'].map((key) => ({ key, label: key, required: false }))
  const form: Record<string, string> = { title: ' Oi ', n: '1,5', vazio: '  ' }
  const r = respostasDoForm(campos, { n: 'number', ok: 'checkbox' }, (k) => form[k] ?? null)
  expect(r).toEqual({ title: 'Oi', n: 1.5, ok: false })
})

it('valida perguntas, preserva a ordem e força o título obrigatório', async () => {
  const { EntradaFormularioSchema } = await import('@/dominio/formularios')
  const entrada = { listaId: '11111111-1111-4111-8111-111111111111', responsavelId: '22222222-2222-4222-8222-222222222222', clienteId: null, nome: ' Briefing ', descricao: ' Apoio ', landing: null,
    campos: [{ key: 'description', label: ' Detalhes ', required: false }, { key: 'title', label: ' Seu pedido ', required: false }] }
  const r = EntradaFormularioSchema.parse(entrada)
  expect(r.nome).toBe('Briefing')
  expect(r.campos).toEqual([{ key: 'description', label: 'Detalhes', required: false }, { key: 'title', label: 'Seu pedido', required: true }])
  expect(EntradaFormularioSchema.safeParse({ ...entrada, campos: [{ key: 'description', label: 'D', required: false }] }).success).toBe(false)
  expect(EntradaFormularioSchema.safeParse({ ...entrada, campos: [entrada.campos[1], entrada.campos[1]] }).success).toBe(false)
  expect(EntradaFormularioSchema.safeParse({ ...entrada, campos: [{ key: 'title', label: ' ', required: true }] }).success).toBe(false)
  expect(EntradaFormularioSchema.safeParse({ ...entrada, campos: Array.from({ length: 41 }, () => entrada.campos[1]) }).success).toBe(false)
  expect(EntradaFormularioSchema.safeParse({ ...entrada, landing: 'pagina-inexistente' }).success).toBe(false)
})

describe('mídias da pergunta', () => {
  it('só embute YouTube, Vimeo e arquivos HTTPS', async () => {
    const { videoEmbutido } = await import('@/dominio/formularios')
    expect(videoEmbutido('https://www.youtube.com/watch?v=dQw4w9WgXcQ')?.src).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0')
    expect(videoEmbutido('https://youtu.be/dQw4w9WgXcQ')?.tipo).toBe('iframe')
    expect(videoEmbutido('https://vimeo.com/123456789')?.src).toBe('https://player.vimeo.com/video/123456789')
    expect(videoEmbutido('https://site.com/a/video.mp4')?.tipo).toBe('arquivo')
    expect(videoEmbutido('http://youtu.be/dQw4w9WgXcQ')).toBeNull()
    expect(videoEmbutido('https://evil.com/?v=dQw4w9WgXcQ')).toBeNull()
  })
  it('valida depoimento, carrossel e vídeo no campo', async () => {
    const { PerguntaSchema } = await import('@/dominio/formularios')
    const base = { key: 'q_12345678', label: 'Nome', required: false }
    const ok = PerguntaSchema.parse({ ...base, midias: [{ tipo: 'depoimento', texto: 'Ótimo', autor: 'Ana' }, { tipo: 'carrossel', urls: ['https://a.com/1.png', '', 'https://a.com/2.png'] }] })
    expect(ok.midias?.[0].posicao).toBe('abaixo')
    expect(ok.midias?.[1]).toMatchObject({ urls: ['https://a.com/1.png', 'https://a.com/2.png'] })
    expect(PerguntaSchema.safeParse({ ...base, midias: [{ tipo: 'video', url: 'https://x.com/pagina' }] }).success).toBe(false)
    expect(PerguntaSchema.safeParse({ ...base, midias: [{ tipo: 'carrossel', urls: ['https://a.com/1.png'] }] }).success).toBe(false)
  })
})

describe('recursos opcionais do construtor', () => {
  const campos: CampoFormulario[] = [
    { key: 'title', label: 'Como podemos ajudar?', required: true, tipo: 'text' },
    { key: 'q_nome1234', label: 'Qual seu nome?', required: true, tipo: 'name' },
    { key: 'q_fatura12', label: 'Faturamento', required: true, tipo: 'multiple_choice', opcoes: ['Baixo', 'Alto'], pontos: { Baixo: 1, Alto: 5 } },
  ]
  const resp = { title: 'x', q_nome1234: 'Maria Souza', q_fatura12: 'Alto' }

  it('um formulário simples não ativa nenhum recurso', () => {
    const c = configuracaoFormulario({})
    expect(c).toMatchObject({ layout: 'simples', depoimentos: [], regrasDestino: [], salvarPorEtapa: false, eventosFunil: false, pontosQualificado: null })
    expect(regraDestinoFormulario(c, campos, resp)).toBeNull()
    expect(leadQualificado(c, campos, resp)).toBe(false)
  })
  it('repete o nome e outras respostas no texto, e limpa a vírgula quando não há resposta', () => {
    expect(interpolarTexto('Prazer, {nome}!', campos, resp)).toBe('Prazer, Maria!')
    expect(interpolarTexto('Você tem {faturamento}', campos, resp)).toBe('Você tem Alto')
    expect(interpolarTexto('Prazer, {nome}!', campos, {})).toBe('Prazer!')
    expect(interpolarTexto('Sem {chave}', campos, resp)).toBe('Sem {chave}')
  })
  it('a primeira regra que bate define o destino, por pontos ou por resposta', () => {
    const c = configuracaoFormulario({ pontosQualificado: 5, regrasDestino: [
      { campo: 'q_fatura12', operador: 'igual', valor: 'Alto|Médio', destino: 'link', link: 'https://exemplo.com/alto' },
      { campo: 'pontos', operador: 'maiorIgual', valor: '1', destino: 'link', link: 'https://exemplo.com/geral' },
    ] })
    expect(regraDestinoFormulario(c, campos, resp)?.link).toBe('https://exemplo.com/alto')
    expect(regraDestinoFormulario(c, campos, { ...resp, q_fatura12: 'Baixo' })?.link).toBe('https://exemplo.com/geral')
    expect(leadQualificado(c, campos, resp)).toBe(true)
    expect(leadQualificado(c, campos, { ...resp, q_fatura12: 'Baixo' })).toBe(false)
  })
  it('regra pelo WhatsApp monta a mensagem e exige número válido', () => {
    const c = configuracaoFormulario({ regrasDestino: [{ campo: 'pontos', operador: 'maiorIgual', valor: '5', destino: 'whatsapp', whatsapp: '+55 (91) 99999-9999' }] })
    expect(destinoFinalFormulario('Contato', campos, resp, c).whatsapp?.numero).toBe('5591999999999')
    expect(ConfigFormularioSchema.safeParse({ regrasDestino: [{ campo: 'pontos', operador: 'igual', valor: '1', destino: 'whatsapp', whatsapp: '123' }] }).success).toBe(false)
  })
  it('telefone avançado aplica máscara e valida o número', () => {
    expect(telefoneComMascara('55', '91999998888')).toBe('+55 (91) 99999-8888')
    expect(telefoneComMascara('351', '912345678')).toBe('+351 912345678')
    const tel: CampoFormulario = { key: 'q_tel12345', label: 'Telefone', required: true, tipo: 'phone', telefoneAvancado: true }
    expect(validarResposta(tel, '+55 (91) 99999-8888')).toBeNull()
    expect(validarResposta(tel, '+55 (91) 9')).toMatch(/inválido/)
    expect(validarResposta({ ...tel, telefoneAvancado: undefined }, '12')).toBeNull()
  })
})
