'use client'

import { ArrowDown, ArrowLeft, ArrowUp, Copy, CopyPlus, Download, ExternalLink, Monitor, Play, Plus, Smartphone, Trash2 } from 'lucide-react'
import { useEffect, useId, useState, useTransition, type CSSProperties } from 'react'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Badge } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input, Select, Textarea } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import { Segmented, Tabs } from '@/components/ui/tabs'
import { BotaoCor } from '@/components/ui/seletor-cor'
import { cn } from '@/lib/cn'
import { CATALOGO_PERGUNTAS, ConfigFormularioSchema, EntradaFormularioSchema, configuracaoFormulario, urlFormularioBiolytics, type CampoFormulario, type ConfigFormulario, type EntradaFormulario, type RespostasFormulario, type TipoPergunta } from '@/dominio/formularios'
import { LANDINGS_COM_FORMULARIO } from '@/dominio/landings'
import type { DadosFormularios, Formulario, RespostaFormulario } from '@/servicos/formularios'
import { CampoPergunta, FormularioPublico, Midias } from '@/app/(publico)/f/[token]/FormularioPublico'
import { EditorMidias } from './EditorMidias'
import { BlocoIncompletos, BlocoQualificacao, BlocosRecursos, modeloQualificacao } from './EditorRecursos'
import { Incompletos } from './Incompletos'
import { ajuda, Bloco, Chave, linkBotao, Recolhivel, Rotulo } from './pecas'
import { respostasFormularioAcao, salvarFormularioAcao } from '@/acoes/config/formularios'

export type Aba = 'construir' | 'logica' | 'regras' | 'design' | 'compartilhar' | 'rastreamento' | 'respostas' | 'incompletos'
const ABAS: { id: Aba; name: string }[] = [{ id: 'construir', name: 'Construir' }, { id: 'logica', name: 'Lógica e pontos' }, { id: 'regras', name: 'Recebimento e regras' }, { id: 'design', name: 'Design' }, { id: 'compartilhar', name: 'Compartilhar' }, { id: 'rastreamento', name: 'Rastreamento' }, { id: 'respostas', name: 'Respostas' }, { id: 'incompletos', name: 'Incompletos' }]
const nomeTipo = (c: CampoFormulario) => CATALOGO_PERGUNTAS.find((t) => t.tipo === (c.tipo ?? (c.key === 'description' ? 'long_text' : 'text')))?.nome ?? 'Resposta curta'
export function EstudioFormulario({ formulario, abaInicial = 'construir', dados, aoFechar }: { abaInicial?: Aba; formulario: Formulario | null; dados: Pick<DadosFormularios, 'listas' | 'clientes' | 'equipe'>; aoFechar: () => void }) {
  const [id, setId] = useState(formulario?.id ?? null)
  const [token, setToken] = useState(formulario?.token ?? '')
  const [urlPublicada, setUrlPublicada] = useState(formulario?.urlPublica ?? null)
  const [entrada, setEntrada] = useState<EntradaFormulario>(() => ({ nome: formulario?.nome ?? 'Novo formulário', descricao: formulario?.descricao ?? '', listaId: formulario?.listaId ?? '', clienteId: formulario?.clienteId ?? null, responsavelId: formulario?.responsavelId ?? '', landing: formulario?.landing ?? null, campos: formulario?.campos ?? [{ key: 'title', label: 'Como podemos ajudar?', required: true, tipo: 'text' }], configuracao: configuracaoFormulario(formulario?.configuracao ?? { modo: 'conversa' }) }))
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [selecionada, setSelecionada] = useState(entrada.campos[0].key)
  const [alterado, setAlterado] = useState(false)
  const [rascunho, setRascunho] = useState(formulario?.temRascunho ?? true)
  const [previa, setPrevia] = useState(false)
  const [celular, setCelular] = useState(false)
  const [amostra, setAmostra] = useState<RespostasFormulario>({})
  const [erro, setErro] = useState<string | null>(null)
  const [campoInvalido, setCampoInvalido] = useState<'listaId' | 'responsavelId' | 'clienteId' | 'whatsappFinal' | null>(null)
  const [pendente, iniciar] = useTransition()
  const confirmar = useConfirmar()
  const prefixo = useId()
  useEffect(() => {
    if (!campoInvalido) return
    const controle = document.getElementById(`${prefixo}-${campoInvalido}`)
    controle?.focus({ preventScroll: true })
    controle?.scrollIntoView({ block: 'center' })
  }, [aba, campoInvalido, prefixo])
  useEffect(() => {
    if (!alterado) return
    const sair = (e: BeforeUnloadEvent) => e.preventDefault()
    // A barra lateral, o topo e a busca trocam de tela sem recarregar a página: o beforeunload não vê.
    const pode = () => window.confirm('Sair sem salvar? As alterações que ainda não foram salvas serão descartadas.')
    const barrar = (e: Event) => { e.preventDefault(); e.stopPropagation() }
    const clique = (e: MouseEvent) => {
      const alvo = (e.target as Element).closest('a[href]:not([target="_blank"]), button, [role="option"], [role="menuitem"]')
      // O editor e as janelas dele ficam livres.
      if (!alvo || alvo.closest('#conteudo, [role="dialog"]:not(dialog), [role="alertdialog"], [role="status"]')) return
      if (!pode()) barrar(e)
    }
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as Element
      if (e.key === 'Enter' && alvo.matches('dialog input[role="combobox"]')) { if (!pode()) barrar(e) }
      // Desliga o atalho "g + letra" (ir para outra tela) enquanto houver alteração.
      else if (e.key.toLowerCase() === 'g' && !alvo.closest('input, textarea, select, [contenteditable]')) e.preventDefault()
    }
    window.addEventListener('beforeunload', sair)
    window.addEventListener('click', clique, true)
    window.addEventListener('keydown', tecla, true)
    return () => {
      window.removeEventListener('beforeunload', sair)
      window.removeEventListener('click', clique, true)
      window.removeEventListener('keydown', tecla, true)
    }
  }, [alterado])
  const config = { ...configuracaoFormulario(), ...entrada.configuracao } as ConfigFormulario
  const campo = entrada.campos.find((c) => c.key === selecionada) ?? entrada.campos[0]
  const indice = entrada.campos.indexOf(campo)
  const vinculado = /^[0-9a-f-]{36}$/i.test(campo.key)
  const oferecidos = dados.listas.find((l) => l.id === entrada.listaId)?.oferecidos ?? []
  const extras = oferecidos.filter((c) => !entrada.campos.some((e) => e.key === c.key))
  const clienteBiolytics = dados.clientes.find((c) => c.id === entrada.clienteId)
  const urlBiolytics = urlFormularioBiolytics(token, clienteBiolytics?.urlBiolytics)
  const url = urlPublicada ?? (token && typeof window !== 'undefined' ? `${window.location.origin}/f/${token}` : '')
  const mudar = (valores: Partial<EntradaFormulario>) => { setEntrada((a) => ({ ...a, ...valores })); setAlterado(true); setErro(null); setCampoInvalido(null) }
  const configurar = (valores: Partial<ConfigFormulario>) => mudar({ configuracao: { ...config, ...valores } })
  const editar = (valores: Partial<CampoFormulario>) => mudar({ campos: entrada.campos.map((c) => c.key === campo.key ? { ...c, ...valores } : c) })
  const adicionar = (novo: CampoFormulario) => { if (entrada.campos.length >= 40) return; mudar({ campos: [...entrada.campos, novo] }); setSelecionada(novo.key) }
  const adicionarTipo = (tipo: TipoPergunta) => adicionar({ key: `q_${crypto.randomUUID()}`, label: tipo === 'statement' ? 'Uma mensagem para você' : 'Nova pergunta', required: false, tipo, ...(['multiple_choice', 'dropdown'].includes(tipo) ? { opcoes: ['Opção 1', 'Opção 2'] } : {}) })
  const mover = (delta: number) => {
    const proximo = [...entrada.campos], alvo = indice + delta
    if (alvo < 0 || alvo >= proximo.length) return
    ;[proximo[indice], proximo[alvo]] = [proximo[alvo], proximo[indice]]
    mudar({ campos: proximo })
  }
  const retirar = () => {
    if (campo.key === 'title') return
    if (entrada.campos.some((c) => c.condicao?.campo === campo.key)) { setErro('Retire primeiro as condições que dependem desta pergunta.'); return }
    mudar({ campos: entrada.campos.filter((c) => c.key !== campo.key) }); setSelecionada(entrada.campos[0].key)
  }
  const fechar = async () => {
    if (pendente) return
    if (alterado && !(await confirmar({ titulo: 'Sair sem salvar?', descricao: 'As alterações que ainda não foram salvas serão descartadas.', confirmar: 'Sair sem salvar' }))) return
    aoFechar()
  }
  const salvar = (publicar: boolean) => {
    if (config.usarDominioBiolytics && !clienteBiolytics?.urlBiolytics) {
      setPrevia(false); setAba('compartilhar'); setCampoInvalido('clienteId')
      setErro(entrada.clienteId ? 'Crie primeiro a página deste cliente na área Biolytics.' : 'Selecione um cliente para usar o domínio Biolytics.')
      return
    }
    const validacao = EntradaFormularioSchema.safeParse(entrada)
    if (!validacao.success) {
      const falha = validacao.error.issues[0]
      setPrevia(false)
      setErro(falha.message)
      if (falha.path[0] === 'campos') {
        setAba('construir')
        const indice = falha.path[1]
        if (typeof indice === 'number' && entrada.campos[indice]) setSelecionada(entrada.campos[indice].key)
      } else {
        const chave = falha.path[0] === 'configuracao' ? falha.path[1] : falha.path[0]
        setAba(abaDe(String(chave)))
        setCampoInvalido(chave === 'whatsappFinal' || chave === 'listaId' || chave === 'responsavelId' || chave === 'clienteId' ? chave : null)
      }
      return
    }
    iniciar(async () => {
    setErro(null)
    setCampoInvalido(null)
    try {
      const r = await salvarFormularioAcao(id, entrada, publicar)
      if (r.erro) { setErro(r.erro); return }
      if (r.id) setId(r.id)
      if (r.token) setToken(r.token)
      if (r.urlPublica !== undefined) setUrlPublicada(r.urlPublica)
      setAlterado(false); setRascunho(!publicar); avisar(r, true)
    } catch { setErro('Não foi possível salvar agora. Suas alterações continuam no editor.') }
    })
  }
  const alternarPrevia = () => {
    if (previa) { setPrevia(false); return }
    const validacao = ConfigFormularioSchema.safeParse(config)
    if (!validacao.success) {
      setAba(abaDe(String(validacao.error.issues[0].path[0]))); setErro(validacao.error.issues[0].message)
      setCampoInvalido(validacao.error.issues[0].path[0] === 'whatsappFinal' ? 'whatsappFinal' : null)
      return
    }
    setErro(null); setPrevia(true)
  }
  const copiar = async (texto: string) => {
    try { await navigator.clipboard.writeText(texto); avisar({ ok: 'Copiado.' }, true) }
    catch { avisar({ erro: 'Não foi possível copiar. Selecione o texto e copie manualmente.' }) }
  }
  const perguntasPublicas = entrada.campos.map((c) => {
    const original = oferecidos.find((o) => o.key === c.key)
    return { ...c, tipo: c.tipo ?? original?.tipo ?? (c.key === 'description' ? 'long_text' : 'text') as TipoPergunta, opcoes: c.opcoes ?? original?.opcoes ?? [] }
  })
  const previaCompleta = <FormularioPublico key={JSON.stringify(entrada)} token="previa" previa formulario={{ nome: entrada.nome, descricao: entrada.descricao, campos: perguntasPublicas, configuracao: config }} />
  const dispositivos = <Segmented label="Tamanho da prévia" value={celular ? 'celular' : 'computador'} onChange={(v) => setCelular(v === 'celular')} items={[{ id: 'celular', name: 'Celular', icon: Smartphone }, { id: 'computador', name: 'Computador', icon: Monitor }]} />
  const publicado = !rascunho && !alterado

  return <div className="flex min-w-0 flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" icon={ArrowLeft} onClick={fechar}>Todos os formulários</Button>
      <Input aria-label="Nome do formulário" maxLength={120} value={entrada.nome} onChange={(e) => mudar({ nome: e.target.value })} className="!w-72 font-semibold max-sm:!w-full" />
      <span className="w-52"><Select id={`${prefixo}-clienteId`} aria-label="Cliente do formulário" aria-invalid={campoInvalido === 'clienteId'} value={entrada.clienteId ?? ''} onChange={(e) => mudar({ clienteId: e.target.value || null })}><option value="">Usar o cliente da lista</option>{dados.clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select></span>
      <Badge tone={publicado ? 'ok' : 'neutral'}>{!entrada.listaId || !entrada.responsavelId ? 'Defina lista e responsável em Recebimento e regras' : alterado ? 'Alterações não salvas' : rascunho ? 'Rascunho' : 'Publicado'}</Badge>
      <span className="ml-auto flex flex-wrap gap-2">
        <Button icon={Play} onClick={alternarPrevia}>Testar</Button>
        {url && <a className={linkBotao} href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden />Ver formulário</a>}
        <Button disabled={pendente} onClick={() => salvar(false)}>Salvar rascunho</Button>
        <Button variant="primary" loading={pendente} onClick={() => salvar(true)}>Publicar</Button>
      </span>
    </div>
    <Tabs label="Seções do formulário" value={aba} onChange={(v) => setAba(v as Aba)} items={ABAS} />
    {erro && <p id={`${prefixo}-erro`} className="rounded-lg bg-bad-bg px-3 py-2 text-bad" role="alert">{erro}</p>}
    <div className="min-w-0" inert={pendente}>
      {aba === 'construir' ? <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[14rem_minmax(0,1fr)_20rem]">
        <section aria-label="Perguntas do formulário" className="rounded-xl border border-line bg-surface p-2">
          <h2 className="flex justify-between px-1 pb-1 font-semibold">Perguntas<span className="text-xs font-normal text-faint">{entrada.campos.length}/40</span></h2>
          <ol className="flex flex-col gap-1">{entrada.campos.map((c, i) => <li key={c.key} className={cn('rounded-lg border', c.key === campo.key ? 'border-action bg-tint' : 'border-line')}>
            <button type="button" aria-pressed={c.key === campo.key} onClick={() => setSelecionada(c.key)} className="flex min-h-10 w-full items-center gap-1.5 px-2 py-1 text-left"><span className="text-xs text-faint">{i + 1}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.label}</span><span className="block text-xs text-faint">{nomeTipo(c)}{c.required ? ' · Obrigatória' : ''}</span></span></button>
            {c.key === campo.key && <div className="flex justify-end gap-0.5 px-1 pb-1">
              <IconButton icon={ArrowUp} size={14} label="Mover pergunta para cima" disabled={indice === 0} onClick={() => mover(-1)} />
              <IconButton icon={ArrowDown} size={14} label="Mover pergunta para baixo" disabled={indice === entrada.campos.length - 1} onClick={() => mover(1)} />
              <IconButton icon={CopyPlus} size={14} label="Duplicar pergunta" disabled={entrada.campos.length >= 40} onClick={() => adicionar({ ...campo, key: `q_${crypto.randomUUID()}`, label: `${campo.label.slice(0, 110)} (cópia)`, tipo: campo.tipo ?? 'text', required: false, condicao: undefined })} />
              <IconButton icon={Trash2} size={14} label="Retirar pergunta" disabled={campo.key === 'title'} onClick={retirar} />
            </div>}
          </li>)}</ol>
          <div className="mt-2 flex flex-col gap-2">
            <Select aria-label="Adicionar pergunta" value="" disabled={entrada.campos.length >= 40} onChange={(e) => adicionarTipo(e.target.value as TipoPergunta)}><option value="" disabled>+ Adicionar pergunta</option>{CATALOGO_PERGUNTAS.map((t) => <option key={t.tipo} value={t.tipo}>{t.nome}</option>)}</Select>
            {!!extras.length && <Select aria-label="Adicionar campo da lista" value="" disabled={entrada.campos.length >= 40} onChange={(e) => { const c = extras.find((o) => o.key === e.target.value); if (c) adicionar(c) }}><option value="" disabled>+ Usar campo da lista</option>{extras.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</Select>}
          </div>
        </section>
        <section aria-label="Prévia da pergunta" className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">{dispositivos}<span className="ml-auto text-xs text-faint">Pergunta {indice + 1} de {entrada.campos.length}</span></div>
          <div className="rounded-xl border border-line bg-subtle p-3">
            <div className={cn('mx-auto border border-line-strong px-5 py-10 shadow-pop [&_label]:text-lg', celular ? 'max-w-[23rem] rounded-[28px]' : 'max-w-xl rounded-xl')} style={{ color: config.corTexto, backgroundColor: config.corFundo, '--form-texto': config.corTexto, '--form-resposta': config.corResposta, '--form-fundo': config.corFundo, '--form-raio': `${config.bordas}px` } as CSSProperties}><CampoPergunta campo={perguntasPublicas[indice]} valor={amostra[campo.key]} aoMudar={(v) => setAmostra((a) => ({ ...a, [campo.key]: v }))} numero={indice + 1} /><Midias midias={campo.midias} posicao="abaixo" /></div>
          </div>
          <p className="mt-1 text-xs text-faint">A prévia é interativa. Use “Testar” para o formulário inteiro, sem gerar tarefas.</p>
        </section>
        <section aria-label="Configurar pergunta" className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-3 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <h2 className="font-semibold">Ajustes da pergunta</h2>
            <Rotulo nome="Tipo de pergunta"><Select value={campo.tipo ?? 'text'} disabled={vinculado || campo.key === 'title'} onChange={(e) => editar({ tipo: e.target.value as TipoPergunta, opcoes: ['multiple_choice','dropdown'].includes(e.target.value) ? campo.opcoes?.length ? campo.opcoes : ['Opção 1', 'Opção 2'] : undefined })}>{CATALOGO_PERGUNTAS.map((t) => <option key={t.tipo} value={t.tipo}>{t.nome}</option>)}</Select></Rotulo>
            {vinculado && <p className={ajuda}>Vinculada ao campo “{oferecidos.find((o) => o.key === campo.key)?.label ?? campo.label}” da lista. O tipo e as opções vêm desse campo.</p>}
            <Rotulo nome="Pergunta"><Input value={campo.label} maxLength={120} onChange={(e) => editar({ label: e.target.value })} /></Rotulo>
            <p className={ajuda}>Dica: escreva {'{nome}'} para repetir o nome já respondido, como em “Prazer, {'{nome}'}!”. Também funciona com {'{Rótulo de outra pergunta}'}.</p>
            {campo.tipo === 'phone' && <Chave nome="Seletor de país, máscara e validação do número" valor={campo.telefoneAvancado ?? false} mudar={(v) => editar({ telefoneAvancado: v || undefined })} />}
            <Rotulo nome="Descrição da pergunta"><Textarea rows={3} value={campo.descricao ?? ''} onChange={(e) => editar({ descricao: e.target.value })} /></Rotulo>
            <Chave nome="Obrigatória" valor={campo.key === 'title' || campo.required} desabilitado={campo.key === 'title' || campo.tipo === 'statement'} mudar={(v) => editar({ required: v })} />
            <EditorMidias midias={campo.midias} mudar={(midias) => editar({ midias: midias.length ? midias : undefined })} />
            <Rotulo nome="Texto de exemplo"><Input value={campo.placeholder ?? ''} onChange={(e) => editar({ placeholder: e.target.value })} /></Rotulo>
            <Rotulo nome="Imagem da pergunta (URL HTTPS)"><Input type="url" value={campo.imagem ?? ''} onChange={(e) => editar({ imagem: e.target.value })} /></Rotulo>
            {['multiple_choice','dropdown'].includes(campo.tipo ?? '') && <><Rotulo nome="Opções (uma por linha)"><Textarea rows={5} disabled={vinculado} value={(campo.opcoes ?? []).join('\n')} onChange={(e) => editar({ opcoes: e.target.value.split('\n') })} /></Rotulo>{campo.tipo === 'multiple_choice' && <Chave nome="Permitir múltiplas escolhas" valor={campo.multipla ?? false} mudar={(v) => editar({ multipla: v })} />}
              <Recolhivel titulo="Pontuação por resposta">{(campo.opcoes ?? []).map((o) => <label key={o} className="flex items-center justify-between gap-2"><span>{o}</span><Input className="!w-24" aria-label={`Pontos de ${o}`} type="number" value={campo.pontos?.[o] ?? 0} min={-10000} max={10000} onChange={(e) => editar({ pontos: { ...campo.pontos, [o]: Number(e.target.value) } })} /></label>)}</Recolhivel></>}
            {['number','money','rating'].includes(campo.tipo ?? '') ? <div className="grid gap-3 sm:grid-cols-2"><Rotulo nome="Mínimo"><Input type="number" value={campo.minimo ?? ''} onChange={(e) => editar({ minimo: e.target.value === '' ? undefined : Number(e.target.value) })} /></Rotulo><Rotulo nome="Máximo"><Input type="number" value={campo.maximo ?? (campo.tipo === 'rating' ? 5 : '')} onChange={(e) => editar({ maximo: e.target.value === '' ? undefined : Number(e.target.value) })} /></Rotulo></div> : <Rotulo nome="Limite de caracteres"><Input type="number" min={1} max={campo.key === 'title' ? 200 : 20000} value={campo.limite ?? ''} onChange={(e) => editar({ limite: e.target.value ? Number(e.target.value) : undefined })} /></Rotulo>}
            {campo.key !== 'title' && <Recolhivel titulo="Lógica condicional" aberto={!!campo.condicao}><Rotulo nome="Mostrar esta pergunta quando"><Select value={campo.condicao?.campo ?? ''} onChange={(e) => editar({ condicao: e.target.value ? { campo: e.target.value, operador: 'igual', valor: '' } : undefined })}><option value="">Sempre mostrar</option>{entrada.campos.slice(0, indice).filter((c) => c.tipo !== 'statement').map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</Select></Rotulo>{campo.condicao && <><Rotulo nome="Condição"><Select value={campo.condicao.operador} onChange={(e) => editar({ condicao: { ...campo.condicao!, operador: e.target.value as NonNullable<CampoFormulario['condicao']>['operador'] } })}><option value="igual">For igual a</option><option value="diferente">For diferente de</option><option value="contem">Contiver</option><option value="preenchido">Estiver preenchida</option></Select></Rotulo>{campo.condicao.operador !== 'preenchido' && <Rotulo nome="Resposta esperada"><Input value={campo.condicao.valor} onChange={(e) => editar({ condicao: { ...campo.condicao!, valor: e.target.value } })} /></Rotulo>}</>}</Recolhivel>}
        </section>
      </div> : aba === 'logica' ? <div className="max-w-4xl"><BlocoQualificacao config={config} configurar={configurar} campos={entrada.campos} inserirModelo={() => mudar({ campos: [...entrada.campos, ...modeloQualificacao()] })} /></div>
      : aba === 'regras' ? <div className="grid items-start gap-3 lg:grid-cols-2">
          <Bloco titulo="Informações e destino"><Rotulo nome="Nome do formulário"><Input maxLength={120} value={entrada.nome} onChange={(e) => mudar({ nome: e.target.value })} /></Rotulo><Rotulo nome="Descrição do formulário"><Textarea rows={3} value={entrada.descricao} onChange={(e) => mudar({ descricao: e.target.value })} /></Rotulo><div className="grid gap-3 sm:grid-cols-2"><Rotulo nome="Lista de destino"><Select id={`${prefixo}-listaId`} aria-invalid={campoInvalido === 'listaId'} aria-describedby={campoInvalido === 'listaId' && erro ? `${prefixo}-erro` : undefined} value={entrada.listaId} onChange={(e) => { const lista = dados.listas.find((l) => l.id === e.target.value); mudar({ listaId: e.target.value, campos: entrada.campos.filter((c) => c.key.startsWith('q_') || c.key === 'title' || c.key === 'description' || lista?.oferecidos.some((o) => o.key === c.key)) }) }}><option value="">Selecione uma lista</option>{dados.listas.map((l) => <option key={l.id} value={l.id}>{l.caminho}</option>)}</Select></Rotulo><Rotulo nome="Responsável"><Select id={`${prefixo}-responsavelId`} aria-invalid={campoInvalido === 'responsavelId'} aria-describedby={campoInvalido === 'responsavelId' && erro ? `${prefixo}-erro` : undefined} value={entrada.responsavelId} onChange={(e) => mudar({ responsavelId: e.target.value })}><option value="">Selecione uma pessoa</option>{dados.equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Select></Rotulo></div><Rotulo nome="Landing page ligada"><Select value={entrada.landing ?? ''} onChange={(e) => mudar({ landing: e.target.value || null })}><option value="">Nenhuma</option>{LANDINGS_COM_FORMULARIO.map((l) => <option key={l.slug} value={l.slug}>{l.nome}</option>)}</Select></Rotulo><p className={ajuda}>Cada resposta publicada gera uma tarefa. Perguntas independentes são guardadas na resposta e na descrição da tarefa.</p></Bloco>
          <Bloco titulo="Encerramento">
            <Rotulo nome="Mensagem de agradecimento"><Input value={config.tituloFinal} onChange={(e) => configurar({ tituloFinal: e.target.value })} /></Rotulo>
            <Rotulo nome="Texto de agradecimento"><Textarea rows={3} value={config.textoFinal} onChange={(e) => configurar({ textoFinal: e.target.value })} /></Rotulo>
            <Rotulo nome="Ação do botão final"><Select value={config.destinoFinal} onChange={(e) => configurar({ destinoFinal: e.target.value as ConfigFormulario['destinoFinal'] })}><option value="link">Abrir um link</option><option value="whatsapp">Enviar respostas pelo WhatsApp</option></Select></Rotulo>
            <Rotulo nome="Texto do botão final"><Input maxLength={50} placeholder={config.destinoFinal === 'whatsapp' ? 'Enviar pelo WhatsApp' : 'Ex.: Continuar'} value={config.botaoFinal} onChange={(e) => configurar({ botaoFinal: e.target.value })} /></Rotulo>
            {config.destinoFinal === 'whatsapp' ? <>
              <Rotulo nome="WhatsApp de destino"><Input id={`${prefixo}-whatsappFinal`} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="+55 (91) 99999-9999" aria-invalid={campoInvalido === 'whatsappFinal'} aria-describedby={campoInvalido === 'whatsappFinal' && erro ? `${prefixo}-erro` : undefined} value={config.whatsappFinal} onChange={(e) => configurar({ whatsappFinal: e.target.value })} /></Rotulo>
              <p className={ajuda}>Cadastre o número que receberá os contatos. Números brasileiros podem usar apenas DDD e telefone; para outros países, informe +DDI.</p>
              <Rotulo nome="Protocolo no rodapé da mensagem (opcional)"><Input maxLength={120} placeholder="Ex.: Meta Ads" value={config.protocoloFinal} onChange={(e) => configurar({ protocoloFinal: e.target.value })} /></Rotulo>
              <p className={ajuda}>Depois de registrar as respostas, o botão abre o WhatsApp com o nome do formulário, perguntas e respostas organizadas, dados de origem disponíveis e o protocolo no rodapé. A pessoa confere a mensagem e confirma o envio no WhatsApp.</p>
            </> : <Rotulo nome="Link do botão final (HTTPS)"><Input type="url" value={config.linkFinal} onChange={(e) => configurar({ linkFinal: e.target.value })} /></Rotulo>}
            <Chave nome="Exibir pontuação ao final" valor={config.mostrarPontuacao} mudar={(v) => configurar({ mostrarPontuacao: v })} />
            <Rotulo nome="Texto do botão de envio"><Input value={config.textoEnvio} onChange={(e) => configurar({ textoEnvio: e.target.value })} /></Rotulo>
          </Bloco>
          <Bloco titulo="Regras de recebimento"><Chave nome="Capturar UTMs, GCLID e FBCLID" valor={config.capturarUtm} mudar={(v) => configurar({ capturarUtm: v })} /><Rotulo nome="Impedir repetição pela resposta de"><Select value={config.duplicadoPor} onChange={(e) => configurar({ duplicadoPor: e.target.value })}><option value="">Não limitar envios duplicados</option>{entrada.campos.filter((c) => c.tipo !== 'statement').map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</Select></Rotulo><p className={ajuda}>O mesmo valor não poderá gerar uma nova tarefa. Para fechar o link, desative o formulário na listagem.</p></Bloco>
          <BlocoIncompletos config={config} configurar={configurar} />
      </div> : aba === 'design' ? <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <Bloco titulo="Aparência"><Rotulo nome="Modo de preenchimento"><Select value={config.modo} onChange={(e) => configurar({ modo: e.target.value as ConfigFormulario['modo'] })}><option value="conversa">Uma pergunta por vez</option><option value="pagina">Todos os campos na página</option></Select></Rotulo><div className="flex flex-wrap gap-3">{(['corBotao','corTexto','corResposta','corFundo'] as const).map((k, i) => <label key={k} className="flex items-center gap-2 text-xs font-medium text-muted">{['Botão','Pergunta','Resposta','Fundo'][i]}<BotaoCor semEfeito rotulo={`Cor: ${['Botão','Pergunta','Resposta','Fundo'][i]}`} cor={config[k]} aoMudar={(cor) => configurar({ [k]: cor })} /></label>)}</div><Rotulo nome="Logotipo (URL HTTPS)"><Input type="url" value={config.logo} onChange={(e) => configurar({ logo: e.target.value })} /></Rotulo><Rotulo nome="Posição do logotipo"><Select value={config.logoPosicao} onChange={(e) => configurar({ logoPosicao: e.target.value as ConfigFormulario['logoPosicao'] })}><option value="esquerda">Esquerda</option><option value="centro">Centralizado</option></Select></Rotulo><Chave nome="Barra de progresso no topo" valor={config.barraProgresso} mudar={(v) => configurar({ barraProgresso: v })} /><Rotulo nome="Rodapé da página (consentimento, direitos)"><Textarea rows={3} maxLength={600} value={config.rodape} onChange={(e) => configurar({ rodape: e.target.value })} /></Rotulo><Rotulo nome="Imagem de fundo (URL HTTPS)"><Input type="url" value={config.imagemFundo} onChange={(e) => configurar({ imagemFundo: e.target.value })} /></Rotulo><div className="grid gap-3 sm:grid-cols-2"><Rotulo nome="Fonte"><Select value={config.fonte} onChange={(e) => configurar({ fonte: e.target.value as ConfigFormulario['fonte'] })}><option value="sistema">Sistema</option><option value="serif">Serifada</option><option value="mono">Monoespaçada</option></Select></Rotulo><Rotulo nome={`Bordas: ${config.bordas}px`}><input type="range" className="accent-[var(--action)]" min={0} max={28} value={config.bordas} onChange={(e) => configurar({ bordas: Number(e.target.value) })} /></Rotulo></div></Bloco>
          <Bloco titulo="Boas-vindas"><Chave nome="Exibir tela de boas-vindas" valor={config.boasVindas} mudar={(v) => configurar({ boasVindas: v })} /><Rotulo nome="Título de boas-vindas"><Input value={config.tituloBoasVindas} onChange={(e) => configurar({ tituloBoasVindas: e.target.value })} /></Rotulo><Rotulo nome="Texto de boas-vindas"><Textarea rows={3} value={config.textoBoasVindas} onChange={(e) => configurar({ textoBoasVindas: e.target.value })} /></Rotulo><Rotulo nome="Texto do botão inicial"><Input value={config.botaoInicio} onChange={(e) => configurar({ botaoInicio: e.target.value })} /></Rotulo></Bloco>
          <BlocosRecursos config={config} configurar={configurar} />
        </div>
        <div className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-0"><p className="text-xs text-faint">Prévia</p><div className="max-h-[70dvh] overflow-auto rounded-[28px] border border-line-strong">{previaCompleta}</div></div>
      </div> : aba === 'compartilhar' ? <div className="grid items-start gap-3 lg:grid-cols-2">
        {rascunho && <p role="note" className="col-span-full rounded-lg bg-warn-bg px-3 py-2 text-warn">Há um rascunho. O link exibe a última versão publicada.</p>}
        <Bloco titulo="Link público">{url ? <><p className={ajuda}>Compartilhe este endereço para receber respostas sem exigir login.</p><Input aria-label="Link público" readOnly value={url} /><div className="flex flex-wrap gap-2"><Button icon={Copy} onClick={() => copiar(url)}>Copiar link</Button><a className={linkBotao} href={url} target="_blank" rel="noopener noreferrer">Abrir formulário</a></div></> : <p className={ajuda}>Salve o formulário e reabra-o na listagem para copiar o link. Publique para liberar os envios.</p>}</Bloco>
          <Bloco titulo="Endereço do formulário"><Chave nome="Usar domínio Biolytics do cliente" valor={config.usarDominioBiolytics} mudar={(v) => configurar({ usarDominioBiolytics: v })} />{config.usarDominioBiolytics ? <><p className={ajuda}>{clienteBiolytics?.urlBiolytics ? `O formulário usará o endereço Biolytics de ${clienteBiolytics.nome}. Publique para aplicar a alteração.` : 'Selecione um cliente acima e crie a página dele em Biolytics para usar este endereço.'}</p>{clienteBiolytics?.urlBiolytics && <Input aria-label="Endereço Biolytics do formulário" readOnly value={urlBiolytics ?? `${clienteBiolytics.urlBiolytics}/f/…`} />}</> : <p className={ajuda}>O formulário usa o domínio da plataforma. Ative para usar o endereço Biolytics do cliente selecionado.</p>}</Bloco>
        {url && <Bloco titulo="Colocar dentro de um site"><p className={ajuda}>Cole este código no bloco HTML do seu site.</p><Textarea aria-label="Código de incorporação" readOnly rows={4} value={`<iframe src="${url}" width="100%" height="700" title="Formulário" style="border:0"></iframe>`} /><Button size="sm" icon={Copy} className="self-start" onClick={() => copiar(`<iframe src="${url}" width="100%" height="700" title="Formulário" style="border:0"></iframe>`)}>Copiar código</Button></Bloco>}
      </div> : aba === 'rastreamento' ? <div className="flex max-w-2xl flex-col gap-3">
          <Bloco titulo="Meta (Facebook e Instagram)"><Rotulo nome="ID do Pixel da Meta"><Input inputMode="numeric" maxLength={20} placeholder="Ex.: 123456789012345" value={config.metaPixelId} onChange={(e) => configurar({ metaPixelId: e.target.value.replace(/\D/g, '') })} /></Rotulo><Rotulo nome="Token da API de Conversões (opcional)"><Input type="password" autoComplete="off" maxLength={600} placeholder="Cole o token gerado no Gerenciador de Eventos" value={config.metaApiToken} onChange={(e) => configurar({ metaApiToken: e.target.value.trim() })} /></Rotulo><Rotulo nome="Código de teste (opcional)"><Input maxLength={40} placeholder="Ex.: TEST12345" value={config.metaCodigoTeste} onChange={(e) => configurar({ metaCodigoTeste: e.target.value.trim() })} /></Rotulo><p className={ajuda}>O Pixel registra PageView ao abrir o formulário e Lead a cada envio. Com o token, o mesmo Lead também vai pelo servidor (API de Conversões), com e-mail, telefone e nome criptografados, e a Meta descarta a duplicata. O token fica só no servidor. Use o código de teste para conferir em Gerenciador de Eventos → Testar eventos e apague depois.</p></Bloco>
          <Bloco titulo="Google (Google Ads e Analytics)"><Rotulo nome="ID da tag do Google"><Input maxLength={30} placeholder="Ex.: AW-123456789 ou G-XXXXXXX" value={config.googleTagId} onChange={(e) => configurar({ googleTagId: e.target.value.trim().toUpperCase() })} /></Rotulo><Rotulo nome="Rótulo da conversão do Google Ads (opcional)"><Input maxLength={80} placeholder="Ex.: AbC-D_efG-h12_34" value={config.googleRotuloConversao} onChange={(e) => configurar({ googleRotuloConversao: e.target.value.trim() })} /></Rotulo><p className={ajuda}>A tag carrega ao abrir o formulário e registra generate_lead a cada envio. Com o rótulo, cada envio conta como conversão no Google Ads. O rótulo fica no snippet da conversão, depois da barra em send_to.</p></Bloco>
        <p className={ajuda}>Nada é disparado na prévia. Publique para valer no link.</p>
      </div> : !id ? <Card><EmptyState title="Nenhuma resposta ainda" text="Publique seu formulário e compartilhe o link para começar a receber respostas." /></Card>
      : aba === 'respostas' ? <Respostas id={id} campos={entrada.campos} /> : <Incompletos id={id} campos={entrada.campos} config={config} />}
    </div>
    <Dialog open={previa} onClose={() => setPrevia(false)} title="Testar formulário (não gera tarefas)" variant="wide">
      <div className="flex flex-col items-center gap-3">{dispositivos}<div className={cn('w-full overflow-hidden border border-line', celular ? 'max-w-[23rem] rounded-[28px]' : 'rounded-xl')}>{previaCompleta}</div></div>
    </Dialog>
  </div>
}
const RASTREIO = new Set(['metaPixelId', 'metaApiToken', 'metaCodigoTeste', 'googleTagId', 'googleRotuloConversao'])
const REGRAS = new Set(['nome', 'descricao', 'listaId', 'responsavelId', 'landing', 'whatsappFinal', 'linkFinal', 'protocoloFinal', 'tituloFinal', 'textoFinal', 'botaoFinal', 'textoEnvio', 'duplicadoPor', 'mensagemRecuperacao'])
function abaDe(chave: string): Aba { return RASTREIO.has(chave) ? 'rastreamento' : REGRAS.has(chave) ? 'regras' : chave === 'regrasDestino' || chave === 'pontosQualificado' ? 'logica' : chave === 'clienteId' ? 'compartilhar' : 'design' }
function Respostas({ id, campos }: { id: string; campos: CampoFormulario[] }) {
  const [pagina, setPagina] = useState(0), [itens, setItens] = useState<RespostaFormulario[]>([]), [total, setTotal] = useState(0), [carregando, setCarregando] = useState(true), [erro, setErro] = useState<string | null>(null), [atualizacao, setAtualizacao] = useState(0)
  useEffect(() => { let ativo = true; respostasFormularioAcao(id, pagina).then((r) => { if (ativo) { setItens(r.itens); setTotal(r.total); setErro(r.erro ?? null); setCarregando(false) } }).catch(() => { if (ativo) { setErro('Não foi possível carregar as respostas.'); setCarregando(false) } }); return () => { ativo = false } }, [id, pagina, atualizacao])
  return <Card title="Respostas" action={<span className="flex gap-2"><Button size="sm" disabled={carregando} onClick={() => { setCarregando(true); setErro(null); setAtualizacao((v) => v + 1) }}>Atualizar</Button><a className={cn(linkBotao, '!h-7 text-xs')} href={`/config/formularios/${id}/respostas.csv`}><Download size={14} aria-hidden />Exportar CSV</a></span>}><div className="flex flex-col gap-2"><p className={ajuda}>{total} envios registrados · as tarefas anteriores a este recurso permanecem nas listas.</p>{erro ? <p className="text-bad" role="alert">{erro}</p> : carregando ? <p role="status">Carregando respostas…</p> : !itens.length ? <EmptyState title="Nenhuma resposta ainda" text="Compartilhe o formulário para receber os primeiros envios." /> : <>{itens.map((r) => <details className="rounded-lg border border-line p-3 [&_dd]:whitespace-pre-wrap [&_dd]:[overflow-wrap:anywhere] [&_dl]:my-3 [&_dl]:grid [&_dl]:gap-3 [&_dl]:sm:grid-cols-2 [&_dt]:text-xs [&_dt]:text-faint [&_summary]:flex [&_summary]:cursor-pointer [&_summary]:flex-wrap [&_summary]:justify-between [&_summary]:gap-2" key={r.id}><summary><strong>{String(r.respostas.title ?? 'Resposta')}</strong><span>{new Date(r.criadaEm).toLocaleString('pt-BR')} · {r.pontuacao} pontos</span></summary><dl>{r.perguntas.filter((c) => r.respostas[c.key] !== undefined).map((c) => <div key={c.key}><dt>{c.label}</dt><dd>{Array.isArray(r.respostas[c.key]) ? (r.respostas[c.key] as string[]).join(', ') : typeof r.respostas[c.key] === 'boolean' ? r.respostas[c.key] ? 'Sim' : 'Não' : String(r.respostas[c.key])}</dd></div>)}</dl>{!!Object.keys(r.origem).length && <p className={ajuda}>Origem: {Object.entries(r.origem).map(([k,v]) => `${k}: ${v}`).join(' · ')}</p>}{r.tarefaId && <a href={`/tarefas/${r.tarefaId}`} className="text-link hover:underline" target="_blank" rel="noopener noreferrer">Abrir tarefa criada</a>}</details>)}<div className="flex items-center justify-center gap-3 text-xs"><Button size="sm" disabled={!pagina} onClick={() => { setCarregando(true); setPagina((v) => v - 1) }}>Anterior</Button><span>Página {pagina + 1} de {Math.max(1, Math.ceil(total / 50))}</span><Button size="sm" disabled={(pagina + 1) * 50 >= total} onClick={() => { setCarregando(true); setPagina((v) => v + 1) }}>Próxima</Button></div></>}</div></Card>
}
