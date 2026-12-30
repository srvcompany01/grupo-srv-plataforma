'use client'

import { Button, IconButton } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/field'
import { ajuda, Bloco, Chave, Rotulo } from './pecas'
import { Plus, Trash2 } from 'lucide-react'
import type { CampoFormulario, ConfigFormulario, RegraDestino } from '@/dominio/formularios'

type Configurar = (v: Partial<ConfigFormulario>) => void

/** Perguntas de exemplo: fáceis primeiro, qualificadoras no meio, enriquecimento no fim e opcional. Só entram quando a pessoa clica. */
export function modeloQualificacao(): CampoFormulario[] {
  const id = () => `q_${crypto.randomUUID()}`
  const faturamento = id()
  const faixas = ['Até R$ 50 mil por mês', 'De R$ 50 mil a R$ 200 mil por mês', 'De R$ 200 mil a R$ 1 milhão por mês', 'Acima de R$ 1 milhão por mês']
  return [
    { key: id(), label: 'Qual é o seu e-mail?', required: true, tipo: 'email' },
    { key: id(), label: 'Qual é o seu WhatsApp?', required: true, tipo: 'phone', telefoneAvancado: true },
    { key: id(), label: 'Prazer, {nome}! Qual é o nome da sua empresa?', required: true, tipo: 'text' },
    { key: faturamento, label: 'Quanto a empresa fatura por mês?', required: true, tipo: 'multiple_choice', opcoes: faixas, pontos: Object.fromEntries(faixas.map((f, i) => [f, i])) },
    { key: id(), label: 'Qual é o seu cargo?', required: false, tipo: 'dropdown', opcoes: ['Sócio ou fundador', 'Diretor', 'Gerente', 'Analista', 'Outro'] },
    { key: id(), label: 'Qual é o CNPJ da empresa?', required: false, tipo: 'cnpj', condicao: { campo: faturamento, operador: 'diferente', valor: faixas[3] } },
    { key: id(), label: 'Conte um pouco do que você precisa', required: false, tipo: 'long_text' },
  ]
}

/** Guardar respostas parciais de quem não terminou. */
export function BlocoIncompletos({ config, configurar }: { config: ConfigFormulario; configurar: Configurar }) {
  return (
    <Bloco titulo="Leads incompletos (opcional)">
      <Chave nome="Guardar respostas parciais a cada etapa" valor={config.salvarPorEtapa} mudar={(v) => configurar({ salvarPorEtapa: v })} />
      <p className={ajuda}>Quem preencher parte e sair fica na aba Respostas, em “Incompletos”, com atalhos para chamar no WhatsApp ou por e-mail. Os dados são guardados antes do envio: avise no rodapé da página (consentimento e LGPD).</p>
      {config.salvarPorEtapa && <Rotulo nome="Mensagem de recuperação (aceita {nome})"><Textarea rows={3} maxLength={600} placeholder="Olá {nome}! Vimos que você começou a preencher e não terminou. Posso te ajudar?" value={config.mensagemRecuperacao} onChange={(e) => configurar({ mensagemRecuperacao: e.target.value })} /></Rotulo>}
    </Bloco>
  )
}

/** Painel lateral e depoimentos em rodízio. Tudo desligado por padrão. */
export function BlocosRecursos({ config, configurar }: { config: ConfigFormulario; configurar: Configurar }) {
  const trocar = (i: number, v: Partial<ConfigFormulario['depoimentos'][number]>) => configurar({ depoimentos: config.depoimentos.map((d, j) => j === i ? { ...d, ...v } : d) })
  return <>
    <Bloco titulo="Layout com painel lateral (opcional)">
      <Rotulo nome="Layout"><Select value={config.layout} onChange={(e) => configurar({ layout: e.target.value as ConfigFormulario['layout'] })}><option value="simples">Simples (só o formulário)</option><option value="dividido">Dividido: painel ao lado do formulário</option></Select></Rotulo>
      {config.layout === 'dividido' ? <>
        <Rotulo nome="Posição do painel"><Select value={config.painelPosicao} onChange={(e) => configurar({ painelPosicao: e.target.value as ConfigFormulario['painelPosicao'] })}><option value="esquerda">Esquerda</option><option value="direita">Direita</option></Select></Rotulo>
        <Rotulo nome="Imagem do painel (URL HTTPS)"><Input type="url" value={config.painelImagem} onChange={(e) => configurar({ painelImagem: e.target.value })} /></Rotulo>
        <Rotulo nome="Título do painel"><Input maxLength={200} value={config.painelTitulo} onChange={(e) => configurar({ painelTitulo: e.target.value })} /></Rotulo>
        <Rotulo nome="Texto do painel"><Textarea rows={3} maxLength={600} value={config.painelTexto} onChange={(e) => configurar({ painelTexto: e.target.value })} /></Rotulo>
        <Rotulo nome="Logos de clientes (URL HTTPS, uma por linha, até 8)"><Textarea rows={4} value={config.painelLogos.join('\n')} onChange={(e) => configurar({ painelLogos: e.target.value.split('\n') })} /></Rotulo>
        <p className={ajuda}>No celular o painel aparece abaixo do formulário. Os depoimentos cadastrados abaixo aparecem aqui.</p>
      </> : <p className={ajuda}>Ative o layout dividido para mostrar imagem, logos de clientes e depoimentos ao lado do formulário.</p>}
    </Bloco>
    <Bloco titulo="Depoimentos em rodízio (opcional)">
      <p className={ajuda}>Cadastre vários e um aparece por etapa, trocando sozinho. Fica no painel lateral ou abaixo do formulário. Sem depoimentos, nada aparece.</p>
      {config.depoimentos.map((d, i) => <div key={i} className="flex flex-col gap-3 rounded-lg border border-line p-2">
        <div className="flex items-center justify-between gap-2"><strong>Depoimento {i + 1}</strong><IconButton icon={Trash2} size={14} label={`Retirar depoimento ${i + 1}`} onClick={() => configurar({ depoimentos: config.depoimentos.filter((_, j) => j !== i) })} /></div>
        <Rotulo nome="Texto"><Textarea rows={3} maxLength={600} value={d.texto} onChange={(e) => trocar(i, { texto: e.target.value })} /></Rotulo>
        <Rotulo nome="Autor (nome, empresa)"><Input maxLength={120} value={d.autor} onChange={(e) => trocar(i, { autor: e.target.value })} /></Rotulo>
        <Rotulo nome="Foto (URL HTTPS, opcional)"><Input type="url" value={d.foto} onChange={(e) => trocar(i, { foto: e.target.value })} /></Rotulo>
      </div>)}
      <Button size="sm" icon={Plus} disabled={config.depoimentos.length >= 10} onClick={() => configurar({ depoimentos: [...config.depoimentos, { texto: '', autor: '', foto: '' }] })}>Adicionar depoimento</Button>
    </Bloco>
  </>
}

const OPERADORES: Record<RegraDestino['operador'], string> = { igual: 'For igual a', diferente: 'For diferente de', contem: 'Contiver', maiorIgual: 'For maior ou igual a', menorIgual: 'For menor ou igual a' }
/** Qualificação por pontos, destino condicional e eventos de funil. Sem nada preenchido, o formulário se comporta como antes. */
export function BlocoQualificacao({ config, configurar, campos, inserirModelo }: { config: ConfigFormulario; configurar: Configurar; campos: CampoFormulario[]; inserirModelo: () => void }) {
  const trocar = (i: number, v: Partial<RegraDestino>) => configurar({ regrasDestino: config.regrasDestino.map((r, j) => j === i ? { ...r, ...v } : r) })
  const perguntas = campos.filter((c) => c.tipo !== 'statement')
  return <Bloco titulo="Qualificação e destino condicional (opcional)">
    <p className={ajuda}>Nada aqui é obrigatório. Sem regras, o formulário usa o encerramento acima. Ordem sugerida: perguntas fáceis primeiro (nome, e-mail, telefone), depois as que qualificam (faturamento, cargo) e por último as de enriquecimento, opcionais. Dê pontos às opções em cada pergunta (“Pontuação por resposta”).</p>
    <Button size="sm" icon={Plus} disabled={campos.length + 7 > 40} onClick={inserirModelo}>Adicionar perguntas de exemplo</Button>
    <Rotulo nome="Pontuação mínima para contar como lead qualificado"><Input type="number" placeholder="Em branco = sem qualificação" value={config.pontosQualificado ?? ''} onChange={(e) => configurar({ pontosQualificado: e.target.value === '' ? null : Math.trunc(Number(e.target.value)) })} /></Rotulo>
    <Chave nome="Disparar eventos de funil (primeiro campo e lead qualificado)" valor={config.eventosFunil} mudar={(v) => configurar({ eventosFunil: v })} />
    <p className={ajuda}>Com o Pixel ou a tag do Google configurados em Rastreamento: envia FormStart ao responder o primeiro campo e QualifiedLead quando a pontuação mínima é atingida (também pela API de Conversões da Meta). O dataLayer também recebe os eventos.</p>
    <strong>Regras de encerramento</strong>
    {config.regrasDestino.map((r, i) => <div key={i} className="flex flex-col gap-3 rounded-lg border border-line p-2">
      <div className="flex items-center justify-between gap-2"><strong>Regra {i + 1}</strong><IconButton icon={Trash2} size={14} label={`Retirar regra ${i + 1}`} onClick={() => configurar({ regrasDestino: config.regrasDestino.filter((_, j) => j !== i) })} /></div>
      <Rotulo nome="Quando"><Select value={r.campo} onChange={(e) => trocar(i, { campo: e.target.value })}><option value="pontos">A pontuação total</option>{perguntas.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</Select></Rotulo>
      <Rotulo nome="Condição"><Select value={r.operador} onChange={(e) => trocar(i, { operador: e.target.value as RegraDestino['operador'] })}>{Object.entries(OPERADORES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Select></Rotulo>
      <Rotulo nome="Valor (separe alternativas com |)"><Input maxLength={200} value={r.valor} onChange={(e) => trocar(i, { valor: e.target.value })} /></Rotulo>
      <Rotulo nome="Então"><Select value={r.destino} onChange={(e) => trocar(i, { destino: e.target.value as RegraDestino['destino'] })}><option value="link">Abrir um link</option><option value="whatsapp">Enviar respostas pelo WhatsApp</option></Select></Rotulo>
      {r.destino === 'whatsapp' ? <Rotulo nome="WhatsApp de destino"><Input type="tel" maxLength={40} placeholder="+55 (91) 99999-9999" value={r.whatsapp} onChange={(e) => trocar(i, { whatsapp: e.target.value })} /></Rotulo> : <Rotulo nome="Link (HTTPS)"><Input type="url" value={r.link} onChange={(e) => trocar(i, { link: e.target.value })} /></Rotulo>}
      <Rotulo nome="Título de agradecimento (opcional)"><Input maxLength={200} value={r.titulo} onChange={(e) => trocar(i, { titulo: e.target.value })} /></Rotulo>
      <Rotulo nome="Texto de agradecimento (opcional)"><Textarea rows={2} maxLength={2000} value={r.texto} onChange={(e) => trocar(i, { texto: e.target.value })} /></Rotulo>
    </div>)}
    <Button size="sm" icon={Plus} disabled={config.regrasDestino.length >= 10} onClick={() => configurar({ regrasDestino: [...config.regrasDestino, { campo: 'pontos', operador: 'maiorIgual', valor: '', destino: 'link', link: '', whatsapp: '', titulo: '', texto: '' }] })}>Adicionar regra</Button>
    {!!config.regrasDestino.length && <p className={ajuda}>A primeira regra que bater define o encerramento e o botão final (o texto do botão é o de “Encerramento”). Se nenhuma bater, vale o encerramento padrão.</p>}
  </Bloco>
}
