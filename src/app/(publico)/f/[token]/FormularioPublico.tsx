'use client'

import { ArrowDown, ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, LoaderCircle, MessageCircle, Quote } from 'lucide-react'
import Image from 'next/image'
import Script from 'next/script'
import { useEffect, useId, useRef, useState, useTransition, type CSSProperties } from 'react'
import { configuracaoFormulario, type ConfigFormulario, destinoFinalFormulario, destinoWhatsappFormulario, interpolarTexto, leadQualificado, PAISES_TELEFONE, perguntasVisiveis, pontuacaoFormulario, telefoneComMascara, validarResposta, videoEmbutido, type CampoFormulario, type RegraDestino, type MidiaFormulario, type MensagemWhatsappFormulario, type RespostasFormulario, type ValorResposta } from '@/dominio/formularios'
import type { FormularioPublico as Dados, CampoPublico } from '@/servicos/formularios'
import { enviarFormularioAcao, salvarEtapaFormularioAcao, type RespostaPublica } from '@/acoes/f/token'
import s from './formulario-publico.module.css'

export function FormularioPublico({ token, formulario, previa = false }: { token: string; formulario: Dados; previa?: boolean }) {
  const config = configuracaoFormulario(formulario.configuracao)
  const [respostas, setRespostas] = useState<RespostasFormulario>({})
  const [indice, setIndice] = useState(0)
  const [comecou, setComecou] = useState(!config.boasVindas)
  const [erro, setErro] = useState<string | null>(null)
  const [enviado, setEnviado] = useState(false)
  const [whatsapp, setWhatsapp] = useState<MensagemWhatsappFormulario | null>(null)
  const [regra, setRegra] = useState<Pick<RegraDestino, 'titulo' | 'texto' | 'link' | 'destino'> | null>(null)
  const [pendente, iniciar] = useTransition()
  const sessao = useRef('')
  const comecouFunil = useRef(false)
  const campos = perguntasVisiveis(formulario.campos, respostas).map((c) => c.label.includes('{') || c.descricao?.includes('{') ? { ...c, label: interpolarTexto(c.label, formulario.campos, respostas), descricao: c.descricao && interpolarTexto(c.descricao, formulario.campos, respostas) } : c) as CampoPublico[]
  const posicao = Math.min(indice, Math.max(0, campos.length - 1))
  const atual = campos[posicao]
  const conversa = config.modo === 'conversa'
  const ultimo = posicao === campos.length - 1
  const perguntas = campos.filter((c) => c.tipo !== 'statement')
  const respondidas = perguntas.filter((c) => { const v = respostas[c.key]; return v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) }).length
  const progresso = enviado ? 100 : !comecou ? 0 : conversa ? Math.round((posicao / Math.max(1, campos.length)) * 100) : Math.round((respondidas / Math.max(1, perguntas.length)) * 100)
  const todas = formulario.campos
  const rodizio = config.depoimentos.length ? (conversa ? posicao : respondidas) % config.depoimentos.length : -1
  const depoimento: MidiaFormulario | null = rodizio >= 0 ? { tipo: 'depoimento', posicao: 'abaixo', ...config.depoimentos[rodizio] } : null
  useEffect(() => {
    if (previa || enviado || !respondidas) return
    if (config.eventosFunil && !comecouFunil.current) { comecouFunil.current = true; eventoFunil(config, formulario.nome, 'primeiro_campo') }
    if (!config.salvarPorEtapa) return
    const espera = setTimeout(() => { sessao.current ||= crypto.randomUUID(); void salvarEtapaFormularioAcao(token, sessao.current, respostas, posicao, utmDaUrl()) }, 1500)
    return () => clearTimeout(espera)
  }, [respostas]) // eslint-disable-line react-hooks/exhaustive-deps
  const estilo = {
    '--form-botao': config.corBotao, '--form-texto': config.corTexto, '--form-resposta': config.corResposta, '--form-fundo': config.corFundo,
    '--form-em-botao': (parseInt(config.corBotao.slice(1,3),16)*.299+parseInt(config.corBotao.slice(3,5),16)*.587+parseInt(config.corBotao.slice(5,7),16)*.114)>150?'#111113':'#ffffff', '--form-raio': `${config.bordas}px`, fontFamily: config.fonte === 'serif' ? 'Georgia, serif' : config.fonte === 'mono' ? 'var(--font-mono)' : 'var(--font-ui)',
    backgroundImage: config.imagemFundo ? `url(${JSON.stringify(config.imagemFundo)})` : undefined,
  } as CSSProperties
  const mudar = (key: string, valor: ValorResposta) => { setRespostas((a) => ({ ...a, [key]: valor })); setErro(null) }
  const avancar = () => {
    const falha = validarResposta(atual, respostas[atual.key])
    if (falha) { setErro(falha); return }
    setErro(null); setIndice(posicao + 1)
  }
  const enviar = (armadilha: string) => iniciar(async () => {
    const invalidos = campos.map((c) => ({ c, erro: validarResposta(c, respostas[c.key]) })).find((r) => r.erro)
    if (invalidos) { setErro(invalidos.erro); setIndice(campos.indexOf(invalidos.c)); return }
    if (previa) { const d = destinoFinalFormulario(formulario.nome, todas, respostas, config); setWhatsapp(d.whatsapp); setRegra(d.regra); setEnviado(true); return }
    const form = new FormData()
    for (const c of campos) {
      if (c.tipo === 'statement') continue
      const valor = respostas[c.key]
      if (valor === undefined || valor === '') continue
      if (Array.isArray(valor)) valor.forEach((v) => form.append(c.key, v))
      else form.set(c.key, typeof valor === 'boolean' ? valor ? 'on' : 'off' : String(valor))
    }
    form.set('website', armadilha)
    if (sessao.current) form.set('__sessao', sessao.current)
    if (config.capturarUtm) {
      const parametros = new URLSearchParams(window.location.search)
      for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid']) {
        const valor = parametros.get(k); if (valor) form.set(`__${k}`, valor.slice(0, 500))
      }
    }
    const eventId = crypto.randomUUID()
    form.set('__event_id', eventId); form.set('__url', window.location.href.slice(0, 500))
    const cookie = (n: string) => document.cookie.split('; ').find((c) => c.startsWith(`${n}=`))?.slice(n.length + 1)
    const fbclid = new URLSearchParams(window.location.search).get('fbclid')
    const fbp = cookie('_fbp'), fbc = cookie('_fbc') ?? (fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined)
    if (fbp) form.set('__fbp', fbp); if (fbc) form.set('__fbc', fbc)
    setErro(null)
    try { const r: RespostaPublica = await enviarFormularioAcao(token, form); if ('erro' in r) setErro(r.erro); else { setWhatsapp(r.whatsapp ?? null); setRegra(r.regra ?? null); setEnviado(true); registrarConversao(config, formulario.nome, eventId, config.eventosFunil && leadQualificado(config, todas, respostas)) } }
    catch { setErro('Não foi possível enviar agora. Suas respostas foram mantidas; tente de novo.') }
  })
  const rastreio = !previa && <Rastreamento config={config} />
  return (
    <section aria-label={formulario.nome} className={s.pagina} data-modo={config.modo} data-previa={previa} data-logo={config.logoPosicao} data-layout={config.layout} data-painel={config.painelPosicao} style={estilo}>
      {rastreio}
      {previa && <div className={s.avisoPrevia}>Prévia · nenhum dado será enviado</div>}
      {config.barraProgresso && <div className={s.progresso} role="progressbar" aria-label="Progresso do formulário" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progresso}><span style={{ width: `${progresso}%` }} /></div>}
      {config.layout === 'dividido' && <aside className={s.painel} data-imagem={!!config.painelImagem} style={config.painelImagem ? { backgroundImage: `linear-gradient(rgba(0,0,0,.55), rgba(0,0,0,.55)), url(${JSON.stringify(config.painelImagem)})` } : undefined}>
        {config.painelTitulo && <h2>{interpolarTexto(config.painelTitulo, todas, respostas)}</h2>}
        {config.painelTexto && <p>{interpolarTexto(config.painelTexto, todas, respostas)}</p>}
        {!!config.painelLogos.length && <ul className={s.logos} aria-label="Clientes">{config.painelLogos.map((u, i) => <li key={`${u}-${i}`}><Image unoptimized width={110} height={40} src={u} alt="" referrerPolicy="no-referrer" /></li>)}</ul>}
        {depoimento && <div className={s.rodizio} key={rodizio}><Midia m={depoimento} /></div>}
      </aside>}
      <div className={s.principal}>
      {config.logo && <div className={s.logo}><Image unoptimized width={150} height={64} src={config.logo} alt="Logotipo" referrerPolicy="no-referrer" /></div>}
      <div className={s.cartao}>
        {enviado ? <div className={s.sucesso}><CheckCircle2 aria-hidden /><h1 role="status">{interpolarTexto(regra?.titulo || config.tituloFinal, todas, respostas)}</h1><p>{interpolarTexto(regra?.texto || config.textoFinal, todas, respostas)}</p>{config.mostrarPontuacao && <p className={s.pontuacao}>Sua pontuação: <strong>{pontuacaoFormulario(formulario.campos, respostas)}</strong></p>}{whatsapp ? <FinalWhatsapp whatsapp={whatsapp} rotulo={config.botaoFinal.trim() || 'Enviar pelo WhatsApp'} previa={previa} /> : regra ? regra.destino === 'link' && regra.link ? <a className={s.botao} href={regra.link} rel="noopener noreferrer">{config.botaoFinal.trim() || 'Continuar'}<ArrowRight aria-hidden /></a> : null : config.destinoFinal === 'link' && config.linkFinal && config.botaoFinal ? <a className={s.botao} href={config.linkFinal} rel="noopener noreferrer">{config.botaoFinal}<ArrowRight aria-hidden /></a> : null}</div> : !comecou ? <section className={s.boasVindas}><h1>{config.tituloBoasVindas || formulario.nome}</h1><p>{config.textoBoasVindas || formulario.descricao}</p><button className={s.botao} type="button" onClick={() => setComecou(true)}>{config.botaoInicio}<ArrowRight aria-hidden /></button></section> : <>
          {!conversa && <header className={s.cabecalho}><h1>{formulario.nome}</h1>{formulario.descricao && <p>{formulario.descricao}</p>}</header>}
          <form className={s.formulario} aria-busy={pendente} onSubmit={(e) => { e.preventDefault(); if (conversa && !ultimo) avancar(); else enviar(String(new FormData(e.currentTarget).get('website') ?? '')) }}>
            {!conversa && <p className={s.instrucao}>Os campos com asterisco são obrigatórios.</p>}
            <fieldset className={s.campos} disabled={pendente}>
              <legend className={s.oculto}>Dados do formulário</legend>
              {(conversa ? atual ? [atual] : [] : campos).map((c) => <CampoPergunta key={c.key} campo={c} valor={respostas[c.key]} aoMudar={(v) => mudar(c.key, v)} numero={conversa ? posicao + 1 : undefined} />)}
            </fieldset>
            <input className={s.oculto} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {erro && <p className={s.erro} role="alert">{erro}</p>}
            <div className={s.rodape}>
              {conversa && posicao > 0 && <button className={s.voltar} type="button" disabled={pendente} onClick={() => { setErro(null); setIndice(posicao - 1) }}><ArrowLeft aria-hidden /> Voltar</button>}
              <button className={s.botao} type="submit" disabled={pendente}>
                {pendente ? <LoaderCircle className={s.carregando} aria-hidden /> : conversa && !ultimo ? <ArrowDown aria-hidden /> : <Check aria-hidden />}
                {pendente ? 'Enviando…' : conversa && !ultimo ? atual?.tipo === 'statement' ? 'Continuar' : 'Avançar' : config.textoEnvio}
              </button>
              {conversa ? <span className={s.contador}>{posicao + 1} de {campos.length}</span> : config.barraProgresso && <span className={s.contador}>{progresso}%</span>}
            </div>
            {(conversa ? atual ? [atual] : [] : campos).map((c) => <Midias key={c.key} midias={c.midias} posicao="abaixo" />)}
          </form>
        </>}
      </div>
      {config.layout !== 'dividido' && depoimento && <div className={s.rodizio} key={rodizio}><Midia m={depoimento} /></div>}
      {config.rodape && <p className={s.rodapePagina}>{config.rodape}</p>}
      </div>
    </section>
  )
}

/** Imagem, carrossel, vídeo (VSL) e depoimento de uma pergunta. Os links já foram validados como HTTPS no schema. */
export function Midias({ midias, posicao }: { midias?: MidiaFormulario[]; posicao: 'acima' | 'abaixo' }) {
  const lista = (midias ?? []).filter((m) => m.posicao === posicao)
  return lista.length ? <div className={s.midias}>{lista.map((m, i) => <Midia key={i} m={m} />)}</div> : null
}
function Midia({ m }: { m: MidiaFormulario }) {
  if (m.tipo === 'imagem') return m.url ? <figure className={s.figura}><Image unoptimized width={800} height={450} src={m.url} alt={m.legenda || 'Imagem'} referrerPolicy="no-referrer" />{m.legenda && <figcaption>{m.legenda}</figcaption>}</figure> : null
  if (m.tipo === 'carrossel') return <div className={s.carrossel} role="group" aria-roledescription="carrossel" aria-label="Carrossel de imagens" tabIndex={0}>{m.urls.filter(Boolean).map((u, i, a) => <Image key={`${u}-${i}`} unoptimized width={640} height={480} src={u} alt={`Imagem ${i + 1} de ${a.length}`} referrerPolicy="no-referrer" />)}</div>
  if (m.tipo === 'video') {
    const v = videoEmbutido(m.url)
    if (!v) return null
    return <figure className={s.figura}><div className={s.video}>{v.tipo === 'iframe' ? <iframe src={v.src} title={m.legenda || 'Vídeo'} loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <video src={v.src} controls playsInline preload="metadata" aria-label={m.legenda || 'Vídeo'} />}</div>{m.legenda && <figcaption>{m.legenda}</figcaption>}</figure>
  }
  return <figure className={s.depoimento}><blockquote><Quote aria-hidden />{m.texto}</blockquote>{m.autor && <figcaption>{m.foto && <Image unoptimized width={28} height={28} src={m.foto} alt="" referrerPolicy="no-referrer" />}{m.autor}</figcaption>}</figure>
}

function FinalWhatsapp({ whatsapp, rotulo, previa }: { whatsapp: MensagemWhatsappFormulario; rotulo: string; previa: boolean }) {
  const [copiada, setCopiada] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [copiando, setCopiando] = useState(false)
  const destino = destinoWhatsappFormulario(whatsapp)
  const copiar = async (abrir: boolean) => {
    setCopiando(true); setErro(null)
    try {
      await navigator.clipboard.writeText(whatsapp.mensagem)
      setCopiada(true)
      if (abrir && !previa) window.location.assign(destino.url)
    } catch { setErro('Não foi possível copiar automaticamente. Abra o resumo abaixo, selecione e copie a mensagem completa. Depois abra o WhatsApp e cole na conversa.') }
    finally { setCopiando(false) }
  }
  return <div className={s.finalWhatsapp}>
    <p>{previa ? 'Prévia da mensagem. O WhatsApp não será aberto.' : destino.copiarAntes ? 'Seu resumo ficou longo. Copie a mensagem completa e cole na conversa do WhatsApp para enviar.' : 'O WhatsApp abrirá com todas as respostas organizadas. Confira a mensagem e toque em enviar.'}</p>
    <div className={s.acoesWhatsapp}>
      {previa ? <button className={s.botao} type="button" disabled><MessageCircle aria-hidden />{rotulo}</button> : destino.copiarAntes ? <button className={s.botao} type="button" disabled={copiando} onClick={() => void copiar(true)}><MessageCircle aria-hidden />{copiando ? 'Copiando…' : 'Copiar resumo e abrir WhatsApp'}</button> : <a className={s.botao} href={destino.url} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />{rotulo}</a>}
      <button className={s.voltar} type="button" disabled={copiando} onClick={() => void copiar(false)}><Copy aria-hidden />{copiada ? 'Resumo copiado' : 'Copiar resumo'}</button>
    </div>
    {copiada && <p className={s.avisoWhatsapp} role="status">Mensagem completa copiada.</p>}
    {erro && <><p className={s.erro} role="alert">{erro}</p>{!previa && <a className={s.voltar} href={`https://wa.me/${whatsapp.numero}`} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>}</>}
    <details className={s.resumoWhatsapp} open={erro ? true : undefined}><summary>Ver mensagem completa</summary><textarea aria-label="Mensagem para WhatsApp" readOnly rows={12} value={whatsapp.mensagem} onFocus={(e) => e.currentTarget.select()} /></details>
  </div>
}

export function CampoPergunta({ campo: c, valor, aoMudar, numero }: { campo: CampoFormulario; valor?: ValorResposta; aoMudar: (v: ValorResposta) => void; numero?: number }) {
  const id = useId()
  const tipo = c.tipo ?? (c.key === 'description' ? 'long_text' : 'text')
  const longo = ['long_text', 'address', 'statement'].includes(tipo)
  const opcoes = c.opcoes ?? []
  const valores = Array.isArray(valor) ? valor : valor === undefined ? [] : [String(valor)]
  const [tocado, setTocado] = useState(false)
  const aviso = tocado && ['email', 'phone', 'cpf', 'cnpj', 'site'].includes(tipo) ? validarResposta({ ...c, required: false }, valor) : null
  return <div className={s.campo} data-largo={longo || c.key === 'title'} onBlur={() => setTocado(true)}>
    <Midias midias={c.midias} posicao="acima" />
    <label htmlFor={id} className={s.pergunta}>{numero && <span className={s.numero}>{numero} <ArrowRight aria-hidden /></span>}{c.label}{c.required && <span className={s.asterisco} aria-hidden> *</span>}</label>
    {c.descricao && <p id={`${id}-ajuda`} className={s.descricao}>{c.descricao}</p>}
    {c.imagem && <div className={s.midia}><Image unoptimized width={800} height={400} src={c.imagem} alt="Imagem da pergunta" referrerPolicy="no-referrer" /></div>}
    {tipo === 'statement' ? null : tipo === 'multiple_choice' ? <div className={s.escolhas} role="group" aria-label={c.label}>{opcoes.map((o, i) => <label key={o} className={s.opcao} data-marcada={valores.includes(o)}><input type={c.multipla ? 'checkbox' : 'radio'} name={c.key} value={o} checked={valores.includes(o)} onChange={(e) => aoMudar(c.multipla ? e.target.checked ? [...valores, o] : valores.filter((v) => v !== o) : o)} /><span className={s.letra}>{String.fromCharCode(65 + i)}</span><span>{o}</span>{valores.includes(o) && <Check aria-hidden />}</label>)}</div> : tipo === 'rating' ? <div className={s.escala} role="group" aria-label={c.label}>{Array.from({ length: Math.min(10, Math.max(2, c.maximo ?? 5)) }, (_, i) => i + 1).map((n) => <button key={n} className={s.nota} aria-pressed={valor === n} type="button" onClick={() => aoMudar(n)}>{n}</button>)}</div> : tipo === 'checkbox' ? <div className={s.escolhas} role="group" aria-label={c.label}>{[true, false].map((v) => <label key={String(v)} className={s.opcao} data-marcada={valor === v}><input type="radio" name={c.key} checked={valor === v} onChange={() => aoMudar(v)} />{v ? 'Sim' : 'Não'}</label>)}</div> : tipo === 'terms' ? <label className={s.termos}><input id={id} type="checkbox" checked={valor === true} onChange={(e) => aoMudar(e.target.checked)} />Li e concordo com os termos apresentados.</label> : tipo === 'phone' && c.telefoneAvancado ? <TelefonePais id={id} nome={c.key} obrigatorio={c.required} descricaoId={c.descricao ? `${id}-ajuda` : undefined} valor={String(valor ?? '')} aoMudar={aoMudar} /> : tipo === 'dropdown' ? <select id={id} aria-describedby={c.descricao ? `${id}-ajuda` : undefined} required={c.required} value={String(valor ?? '')} onChange={(e) => aoMudar(e.target.value)}><option value="" disabled={c.required}>{c.placeholder || 'Selecione uma opção'}</option>{opcoes.map((o) => <option key={o} value={o}>{o}</option>)}</select> : longo ? <textarea id={id} name={c.key} aria-describedby={c.descricao ? `${id}-ajuda` : undefined} rows={4} required={c.required} maxLength={c.limite ?? 20000} value={String(valor ?? '')} placeholder={c.placeholder || 'Escreva sua resposta…'} onChange={(e) => aoMudar(e.target.value)} /> : <input id={id} name={c.key} aria-describedby={c.descricao ? `${id}-ajuda` : undefined} required={c.required} maxLength={c.key === 'title' ? 200 : c.limite ?? 20000} min={c.minimo} max={c.maximo} step={tipo === 'number' || tipo === 'money' ? 'any' : undefined} type={tipo === 'email' ? 'email' : tipo === 'phone' ? 'tel' : tipo === 'date' ? 'date' : tipo === 'site' ? 'url' : tipo === 'number' || tipo === 'money' ? 'number' : 'text'} autoComplete={tipo === 'name' ? 'name' : tipo === 'email' ? 'email' : tipo === 'phone' ? 'tel' : undefined} value={String(valor ?? '')} placeholder={c.placeholder || (tipo === 'date' ? undefined : 'Sua resposta…')} onChange={(e) => aoMudar((tipo === 'number' || tipo === 'money') && e.target.value !== '' ? Number(e.target.value) : e.target.value)} />}
    {aviso && <p className={s.erroCampo} role="alert">{aviso}</p>}
  </div>
}
/** Telefone com país, máscara e o valor já formatado, como "+55 (91) 99999-9999". */
function TelefonePais({ id, nome, obrigatorio, descricaoId, valor, aoMudar }: { id: string; nome: string; obrigatorio: boolean; descricaoId?: string; valor: string; aoMudar: (v: ValorResposta) => void }) {
  const [ddi, setDdi] = useState('55')
  const local = valor.replace(/^\+\d+\s?/, '')
  return <div className={s.telefone}>
    <select aria-label="País do telefone" value={ddi} onChange={(e) => { setDdi(e.target.value); aoMudar(telefoneComMascara(e.target.value, local)) }}>{PAISES_TELEFONE.map((p) => <option key={p.ddi} value={p.ddi}>{p.bandeira} +{p.ddi}</option>)}</select>
    <input id={id} name={nome} type="tel" inputMode="tel" autoComplete="tel-national" aria-describedby={descricaoId} required={obrigatorio} value={local} placeholder={ddi === '55' ? '(91) 99999-9999' : 'Número com DDD'} onChange={(e) => aoMudar(telefoneComMascara(ddi, e.target.value))} />
  </div>
}

type JanelaRastreio = Window & { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void }
/** Pixel da Meta e tag do Google. IDs já validados no schema (só letras, números e hífen). */
function Rastreamento({ config }: { config: ConfigFormulario }) {
  return <>
    {config.metaPixelId && <Script id="pixel-meta" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(config.metaPixelId)});fbq('track','PageView');`}</Script>}
    {config.googleTagId && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.googleTagId)}`} strategy="afterInteractive" /><Script id="tag-google" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(config.googleTagId)});`}</Script></>}
  </>
}
function utmDaUrl(): Record<string, string> {
  const p = new URLSearchParams(window.location.search), utm: Record<string, string> = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid']) { const v = p.get(k); if (v) utm[k] = v.slice(0, 500) }
  return utm
}
const EVENTOS_FUNIL = { primeiro_campo: { meta: 'FormStart', google: 'form_start' }, qualificado: { meta: 'QualifiedLead', google: 'qualified_lead' } } as const
/** Eventos de funil opcionais: Pixel (evento personalizado), Google e dataLayer. */
function eventoFunil(config: ConfigFormulario, nome: string, evento: keyof typeof EVENTOS_FUNIL, eventId?: string) {
  const w = window as JanelaRastreio & { dataLayer?: unknown[] }
  try {
    if (config.metaPixelId) w.fbq?.('trackCustom', EVENTOS_FUNIL[evento].meta, { content_name: nome }, eventId ? { eventID: eventId } : undefined)
    if (config.googleTagId) w.gtag?.('event', EVENTOS_FUNIL[evento].google, { form_name: nome })
    ;(w.dataLayer ??= []).push({ event: EVENTOS_FUNIL[evento].google, form_name: nome })
  } catch { /* rastreamento nunca impede o envio */ }
}
function registrarConversao(config: ConfigFormulario, nome: string, eventId: string, qualificado = false) {
  const w = window as JanelaRastreio
  if (qualificado) eventoFunil(config, nome, 'qualificado', `${eventId}-qualificado`)
  try {
    if (config.metaPixelId) w.fbq?.('track', 'Lead', { content_name: nome }, { eventID: eventId })
    if (config.googleTagId) {
      w.gtag?.('event', 'generate_lead', { form_name: nome })
      if (config.googleRotuloConversao) w.gtag?.('event', 'conversion', { send_to: `${config.googleTagId}/${config.googleRotuloConversao}`, transaction_id: eventId })
    }
  } catch { /* rastreamento nunca impede o envio */ }
}
