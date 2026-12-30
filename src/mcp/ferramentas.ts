import { EntradaFormularioSchema } from '@/dominio/formularios'
import { definirChecklist, lerAutomacoes, lerChecklist } from '@/servicos/interface-extras'
import * as atalhos from '@/servicos/atalhos'
import { ANTECEDENCIAS } from '@/dominio/atalhos'
import * as formularios from '@/servicos/formularios'
import { lerPainel, salvarCartao } from '@/servicos/painel'
import { FORMAS, MODELOS, OPERACOES, PERIODOS, SERVICOS, TIPOS_CARTAO, urlDeInsercao } from '@/dominio/painel'
import { ESTRATEGIA_POR_NOME } from '@/dominio/publicacao'
import * as z from 'zod'
import { descricaoParaTexto, textoParaDescricao } from '@/dominio/descricao'
import { dataDeHoje, lerFiltros } from '@/dominio/filtros'
import { CATALOGO_CAMPOS, TIPOS_CAMPO, type TipoCampoPersonalizado } from '@/dominio/personalizacao'
import { PRIORIDADES } from '@/dominio/tarefas'
import type { Supabase } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'
import { atualizarCadastro, buscarCliente, conexoesDoCliente, definirPaginaMeta, listarClientes, marcasDeTrabalhoDesde } from '@/servicos/clientes-plataforma'
import { lerPaginaMeta, urlBibliotecaAnuncios } from '@/dominio/biblioteca-anuncios'
import { analisarBio, urlDaBio } from '@/dominio/bio'
import { lerContaAnuncios, referencias, ROTULO_PAPEL, taxasDoAnuncio, totaisAnuncios } from '@/dominio/anuncios-meta'
import { diasDoPeriodo, rankingDeTrabalho } from '@/dominio/trabalho-clientes'
import { dataLocal, horaLocal, instante, lerCompromisso, ocorrencias, paraEntrada, semanaDe, somarDias, type EntradaCompromisso } from '@/dominio/agenda'
import * as agenda from '@/servicos/agenda'
import * as chat from '@/servicos/chat'
import * as modelosTarefa from '@/servicos/modelos'
import * as caixa from '@/servicos/caixa-de-entrada'
import { plataformaDoFormato } from '@/dominio/hashtags'
import { hashtagsDoCliente, hashtagsDoClienteTodas, legendaComHashtags, salvarHashtagsDoCliente } from '@/servicos/hashtags-cliente'
import { idDaPastaDoDrive } from '@/dominio/caixa-de-entrada'
import { proximasJanelas, ranquearHorarios } from '@/dominio/horarios-postagem'
import { guiaDeAnuncioGoogle, guiaDeAnuncioMeta, guiaDePost, MODOS_META_GUIA } from '@/dominio/guia-publicacao'
import { DISPOSITIVOS_META, POSICOES_META, TAMANHO_MAX_IMAGEM } from '@/dominio/controle-anuncios'
import { after } from 'next/server'
import * as abasDaLista from '@/servicos/visoes-lista'
import { ehTipoDeVisao } from '@/dominio/visoes-lista'
import * as conteudoSvc from '@/servicos/conteudo'
import { extrairMencoes, segmentarTexto } from '@/dominio/mencoes'
import { listaDeProjetos, painelDoEscopo } from '@/servicos/painel-projetos'
import { formatarDuracao } from '@/dominio/painel-projetos'
import { lerCollabs } from '@/dominio/publicacao'
import { avisosGoogle, totaisCampanhas } from '@/dominio/google'
import { totalLeads } from '@/dominio/performance'
import { analisarCombinado, analisarOrganico, analisarPago, engajamentoOrganico, porFormato, separarSeguidores } from '@/dominio/insights'
import { lerPeriodo } from '@/dominio/periodo-anuncios'
import { CAMPOS, METODOS, chavesInvalidas, preenchimento, type Metodo } from '@/dominio/estrategia'
import * as estrategia from '@/servicos/estrategia'

/** Período das ferramentas de anúncios: de/ate (AAAA-MM-DD) ou os últimos 7/30 dias até ontem. */
const periodoDaIA = (a: { dias?: 7 | 30; de?: string; ate?: string }) => lerPeriodo({ dias: String(a.dias ?? 7), de: a.de, ate: a.ate }, dataDeHoje(new Date()))
import { ROTULO_STATUS_TIME, STATUS_TIME, duracao, minutosDesde, situacao } from '@/dominio/time'
import * as time from '@/servicos/time'
import * as campos from '@/servicos/campos-personalizados'
import { definirLocais } from '@/servicos/campos-alcance'
import { cobre, lerAlcance, listasDoAlcance } from '@/dominio/alcance'
import { conferirFormula } from '@/dominio/formulas'
import { campoCitado, formulaParaGravar, nativoCitado } from '@/dominio/formula-campos'
import { dadosGestaoCampos } from '@/servicos/campos-gestao'
import { criarComentario } from '@/servicos/comentarios'
import { listarArvore } from '@/servicos/espacos'
import * as estrutura from '@/servicos/estrutura'
import { buscarLista, listarTags } from '@/servicos/listas'
import * as status from '@/servicos/status'
import * as tarefas from '@/servicos/tarefas'
import * as etiquetas from '@/servicos/etiquetas'
import * as aparencia from '@/servicos/aparencia'
import * as documentos from '@/servicos/documentos'
import { anexarTexto, conteudoAtual } from '@/servicos/documentos-yjs'
import { arvoreDePaginas } from '@/dominio/documentos'
import { listarEquipe } from '@/servicos/usuarios'
import * as financeiro from '@/servicos/financeiro'
import * as financeiroBanco from '@/servicos/financeiro-banco'
import { conciliar, faturamentoPorMes, noContexto, porCategoria, projetar as projetarCaixa, recorrentes, resumoBanco, ultimosMeses } from '@/dominio/financeiro-analise'
import * as telas from '@/servicos/telas'
import { CATEGORIAS, TIPOS_LANCAMENTO, calcularMargens, lerMes, limitesDoMes, margensPorCliente, resumir } from '@/dominio/financeiro'
import { calcularFunil, lerDadosFunil } from '@/dominio/funil'
import type { NoEspaco, NoPasta, ItemLista } from '@/dominio/arvore-espacos'

/**
 * Catálogo ÚNICO das ferramentas MCP da plataforma. Toda funcionalidade nova da plataforma que a IA deva usar
 * entra aqui (uma entrada = uma ferramenta). `escrita: true` só fica disponível para tokens com escopo de escrita.
 */
export type Contexto = { sb: Supabase; userId: string; nome: string; papel: string; escopo: 'read' | 'write' }

export type Ferramenta = {
  nome: string
  descricao: string
  escrita: boolean
  entrada: z.ZodRawShape
  executar: (ctx: Contexto, args: never) => Promise<unknown>
}

function definir<S extends z.ZodRawShape>(f: {
  nome: string
  descricao: string
  escrita: boolean
  entrada: S
  executar: (ctx: Contexto, args: z.infer<z.ZodObject<S>>) => Promise<unknown>
}): Ferramenta {
  return f as unknown as Ferramenta
}

async function soDonoDoFinanceiro(sb: Contexto['sb']) {
  if ((await financeiroBanco.acessoFinanceiro(sb)) !== 'dono') throw new Error('Só o dono do financeiro tem acesso a isso (se o SQL do financeiro ainda não foi rodado, rode primeiro).')
}

const id = (descricao: string) => z.string().uuid().describe(descricao)
const data = (descricao: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe(`${descricao} (AAAA-MM-DD)`)
const configCampo = z
  .object({
    options: z.array(z.string().min(1)).max(100).optional().describe('Opções (lista suspensa e rótulos)'),
    optionColors: z.record(z.string(), z.string()).optional().describe('Cor #RRGGBB por texto de opção'),
    optionEffects: z.record(z.string(), z.object({ efeito: z.enum(['vidro', 'degrade']), cor2: z.string().optional() })).optional().describe('Efeito da cor por texto de opção (degrade usa cor2)'),
    currency: z.string().optional(),
    decimals: z.number().int().min(0).max(8).optional(),
    max: z.number().optional(),
    placeholder: z.string().optional(),
    buttonLabel: z.string().optional(),
    buttonUrl: z.string().optional(),
    formula: z.string().max(4000).optional().describe('Só no tipo formula. Estilo ClickUp, ex.: DAYS(field("Vencimento"), TODAY()) ou IF(field("Valor") > 1000, "Alto", "Baixo")'),
    formato: z.enum(['auto', 'numero', 'moeda', 'percentual']).optional().describe('Só no tipo formula: como mostrar o número'),
  })
  .describe('Configuração do campo (só as chaves que o tipo usa)')

/** Confere a fórmula e troca os nomes dos campos por ids, para renomear não quebrar a conta. */
async function conferirConfigFormula(sb: Contexto['sb'], c: z.infer<typeof configCampo> | undefined, proprio?: string) {
  if (!c?.formula?.trim()) return c
  const g = await dadosGestaoCampos(sb)
  const outros = g.campos.filter((x) => x.id !== proprio)
  const erro = conferirFormula(c.formula, (r) => !!campoCitado(outros, r) || !!nativoCitado(r))
  if (erro) throw new Error(`Fórmula inválida: ${erro}`)
  return { ...c, formula: formulaParaGravar(c.formula, outros) }
}

const valorCampo = z
  .union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()])
  .describe('Valor do campo: texto, número, true/false, lista de textos (rótulos) ou null para limpar. Datas em AAAA-MM-DD; lista suspensa = o texto de uma das opções.')

const resumoLista = (l: ItemLista) => ({ id: l.id, nome: l.nome, cliente: l.clienteNome, mes: l.mes })
const resumoPasta = (p: NoPasta) => ({ id: p.id, nome: p.nome, listas: p.listas.map(resumoLista) })
const resumoEspaco = (e: NoEspaco): unknown => ({
  id: e.id,
  nome: e.nome,
  subareas: e.filhos.map(resumoEspaco),
  pastas: e.pastas.map(resumoPasta),
  listas: e.listas.map(resumoLista),
})

const STATUS_CATEGORIAS = ['todo', 'in_progress', 'done'] as const

// Carregado na hora: o serviço do Google é server-only (usa a chave mestra).
const googleAgenda = () => import('@/servicos/google-agenda')

const hora = (descricao: string) => z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe(`${descricao} (HH:MM, fuso de Belém)`)
const entradaCompromisso = {
  titulo: z.string().min(1).max(120).describe('Título'),
  descricao: z.string().max(2000).optional().describe('Descrição (texto simples)'),
  data: data('Dia do compromisso (o primeiro, se for fixo)'),
  horaInicio: hora('Início').optional(),
  horaFim: hora('Fim').optional(),
  diaInteiro: z.boolean().optional().describe('Dia inteiro (ignora as horas)'),
  visibilidade: z.enum(['privado', 'equipe', 'selecionados']).optional().describe('privado (padrão), equipe ou selecionados'),
  pessoas: z.array(z.string().uuid()).max(50).optional().describe('Com visibilidade selecionados: ids de listar_equipe'),
  repetir: z.enum(['nunca', 'diario', 'semanal', 'mensal']).optional().describe('nunca (padrão), diario, semanal ou mensal'),
  repetirAte: data('Último dia da repetição').nullable().optional(),
  clienteId: id('Cliente vinculado (id de listar_clientes); null tira o vínculo').nullable().optional(),
  tags: z.array(z.string().uuid()).max(20).optional().describe('Tags do compromisso (ids de listar_tags_agenda); a lista substitui as atuais'),
  categoriaId: id('Categoria (id de listar_categorias_agenda); null deixa sem categoria').nullable().optional(),
}

/** Campos de artigo do blog aceitos pelo MCP (criar exige título e conteúdo; atualizar aceita qualquer subconjunto). */
const CAMPOS_POST_MCP = (criando: boolean) => ({
  titulo: criando ? z.string().min(1).max(160) : z.string().min(1).max(160).optional(),
  conteudo: (criando ? z.string().min(1).max(200000) : z.string().max(200000).optional()).describe('Markdown do artigo, sem "# " (o título é o H1)'),
  subtitulo: z.string().max(200).optional(),
  slug: z.string().max(90).optional(),
  palavraChave: z.string().max(80).optional(),
  palavrasSecundarias: z.array(z.string().max(80)).max(15).optional(),
  tema: z.string().max(300).optional(),
  publico: z.string().max(200).optional().describe('Para quem é o artigo'),
  descricao: z.string().max(300).optional().describe('Meta description / resumo (120 a 160 caracteres)'),
  seoTitulo: z.string().max(80).optional(),
  tags: z.array(z.string().max(40)).max(10).optional(),
  entidades: z.array(z.string().max(80)).max(20).optional(),
  breadcrumb: z.string().max(60).optional(),
  canonical: z.string().url().optional(),
  indexar: z.boolean().optional(),
  ogTitulo: z.string().max(100).optional(),
  ogDescricao: z.string().max(300).optional(),
  capaAlt: z.string().max(200).optional(),
  capaLegenda: z.string().max(200).optional(),
  capaCredito: z.string().max(120).optional(),
  ctaLabel: z.string().max(80).optional(),
  ctaUrl: z.string().max(300).optional().describe('/maquinadevendas ou https://…'),
  ctaContexto: z.string().max(300).optional(),
  cta2Label: z.string().max(80).optional(),
  cta2Url: z.string().max(300).optional(),
  ctaPosicao: z.enum(['meio', 'final', 'ambos']).optional(),
  relacionadosIds: z.array(z.string().uuid()).max(4).optional(),
  aviso: z.string().max(300).optional().describe('Aviso editorial (uso de IA, parceria)'),
  notaAtualizacao: z.string().max(300).optional(),
  revisarEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  categoriaId: id('Categoria (de contexto_blog)').optional(),
  autorId: id('Autor (de contexto_blog)').optional(),
  guiaCompleto: z.boolean().optional(),
  briefing: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional().describe('Campos do briefing (chaves de contexto_blog.camposDoBriefing)'),
})
type EntradaPostMcp = { [K in keyof ReturnType<typeof CAMPOS_POST_MCP>]?: unknown } & Record<string, unknown>

/** Junta o que veio do MCP com o artigo atual (na atualização, o que não veio continua igual). */
function camposDoMcp(a: EntradaPostMcp, atual: import('@/servicos/blog').PostEquipe | null): import('@/servicos/blog').CamposPost {
  const v = <T,>(k: string, padrao: T): T => (a[k] === undefined ? padrao : (a[k] as T))
  return {
    titulo: v('titulo', atual?.titulo ?? ''), slug: v('slug', atual?.slug ?? ''), seoTitulo: v('seoTitulo', atual?.seoTitulo ?? ''), resumo: v('descricao', atual?.resumo ?? ''),
    palavraChave: v('palavraChave', atual?.palavraChave ?? ''), publico: v('publico', atual?.publico ?? ''), tema: v('tema', atual?.tema ?? ''), palavrasSecundarias: v('palavrasSecundarias', atual?.palavrasSecundarias ?? []),
    conteudo: v('conteudo', atual?.conteudo ?? ''), capaChave: atual?.capaChave ?? null, capaAlt: v('capaAlt', atual?.capaAlt === atual?.titulo ? '' : (atual?.capaAlt ?? '')),
    categoriaId: v('categoriaId', atual?.categoriaId ?? null), autorId: v('autorId', atual?.autorId ?? null), pilar: v('guiaCompleto', atual?.pilar ?? false),
    subtitulo: v('subtitulo', atual?.subtitulo ?? ''), tags: v('tags', atual?.tags ?? []), breadcrumb: v('breadcrumb', atual?.breadcrumb ?? ''), canonical: v('canonical', atual?.canonical ?? ''),
    indexar: v('indexar', atual?.indexar ?? true), ogTitulo: v('ogTitulo', atual?.ogTitulo ?? ''), ogDescricao: v('ogDescricao', atual?.ogDescricao ?? ''),
    capaLegenda: v('capaLegenda', atual?.capaLegenda ?? ''), capaCredito: v('capaCredito', atual?.capaCredito ?? ''),
    cta: { label: v('ctaLabel', atual?.cta.label ?? ''), url: v('ctaUrl', atual?.cta.url ?? ''), contexto: v('ctaContexto', atual?.cta.contexto ?? ''), label2: v('cta2Label', atual?.cta.label2 ?? ''), url2: v('cta2Url', atual?.cta.url2 ?? ''), posicao: v('ctaPosicao', atual?.cta.posicao ?? 'ambos') },
    relacionadosIds: v('relacionadosIds', atual?.relacionadosIds ?? []), entidades: v('entidades', atual?.entidades ?? []),
    briefing: { ...(atual?.briefing ?? {}), ...((a.briefing as Record<string, string | string[]>) ?? {}) }, aviso: v('aviso', atual?.aviso ?? ''), notaAtualizacao: v('notaAtualizacao', atual?.notaAtualizacao ?? ''),
    revisarEm: v('revisarEm', atual?.revisarEm ?? null),
  }
}

/** Commit em produção (Vercel); 'local' fora dela. */
export const VERSAO = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local'

const PUBLICO_META = z.object({
  locais: z.array(z.object({ chave: z.string().max(40), tipo: z.enum(['cidade', 'estado']), raioKm: z.number().min(10).max(80).optional() })).max(25).optional(),
  idadeMin: z.number().int().min(18).max(65).optional(),
  idadeMax: z.number().int().min(18).max(65).optional(),
  generos: z.enum(['todos', 'homens', 'mulheres']).optional(),
  interesses: z.array(z.object({ id: z.string().max(40), nome: z.string().max(120) })).max(25).optional(),
  advantage: z.boolean().optional().describe('Público Advantage+ (a Meta amplia quando achar melhor)'),
})
const lista = (k: keyof typeof POSICOES_META) => z.array(z.enum(POSICOES_META[k])).max(POSICOES_META[k].length).optional()
const POSICIONAMENTOS = z.object({
  plataformas: z.array(z.enum(['facebook', 'instagram', 'whatsapp'])).min(1),
  facebook: lista('facebook'),
  instagram: lista('instagram'),
  whatsapp: lista('whatsapp'),
  dispositivos: z.array(z.enum(DISPOSITIVOS_META)).optional(),
}).describe('Onde o anúncio aparece. Só posições de plataformas listadas em plataformas. Sem este campo, a Meta escolhe (Advantage+). Ex.: só feed = {plataformas:["facebook","instagram"],facebook:["feed"],instagram:["stream"]}')
const ANUNCIO_META = z.object({
  criativoId: id('Criativo da biblioteca'),
  nome: z.string().max(80).optional(),
  texto: z.string().min(1).max(2200).describe('Texto principal'),
  titulo: z.string().max(80).optional(),
  descricao: z.string().max(120).optional(),
  botao: z.string().regex(/^[A-Z_]{3,40}$/).optional().describe('CTA da Meta para site/formulário, ex.: LEARN_MORE, SIGN_UP, GET_QUOTE, CONTACT_US'),
})

export const FERRAMENTAS: Ferramenta[] = [
  definir({
    nome: 'descrever_plataforma',
    descricao: 'COMECE POR AQUI. Explica como a plataforma da Grupo SRV é organizada, as regras, os tipos de campo e as ferramentas disponíveis.',
    escrita: false,
    entrada: {},
    executar: async (ctx) => ({
      voce: { nome: ctx.nome, papel: ctx.papel, permissao: ctx.escopo === 'write' ? 'leitura e escrita' : 'somente leitura' },
      versao: { servidor: VERSAO, aviso: 'Se um parâmetro citado aqui não aparecer no schema das ferramentas, o app está com a lista antiga em cache: reconecte o conector e abra uma conversa nova.' },
      hierarquia: 'Espaço › (Subárea) › Pasta › Lista › Tarefa › Subtarefa. Pastas e listas também podem ficar soltas na raiz. A lista não precisa de cliente; o cliente é uma tag opcional de cada tarefa (a lista pode ter um cliente padrão).',
      regras: [
        'Você age com as permissões da pessoa dona do token: o banco recusa o que ela não pode fazer (por exemplo, só gestor do espaço cria pasta, lista e campo).',
        'Toda tarefa precisa de pelo menos um responsável (se você não informar, usa a pessoa dona do token).',
        'Modelos de tarefa: título e subtarefas prontos, compartilhados pela equipe (listar_modelos_tarefa, salvar_modelo_tarefa, criar_tarefa_de_modelo). Na plataforma: "+ Tarefa ▾ > A partir de modelo" e "Importar CSV" na barra da lista. Conversas diretas do chat são canais privados de duas pessoas chamados dm-<início dos ids>; listar_canais_chat as mostra.',
        'Visualizações: cada lista tem as suas abas (listar_visoes_lista / criar_visao_lista), como no ClickUp: dá para ter várias do mesmo tipo, cada uma com os próprios filtros, agrupamento e colunas. Na plataforma: botão "+ Visualização" ao lado das abas.',
        'Caixa de entrada de vídeos (aba Caixa de entrada): vídeos que chegam por upload na plataforma, pelo computador de quem usa a IA (preparar_envio_caixa + PUT + confirmar_envio_caixa) ou do Google Drive do cliente (buscar_videos_drive + importar_video_drive). Vencimento das tarefas = data + horário opcional (horario HH:MM); nos posts de conteúdo, agendar_post grava o vencimento da tarefa com o mesmo dia e horário do agendamento. Hashtags fixas por cliente e plataforma (hoje Instagram): hashtags_cliente / definir_hashtags_cliente (as cadastradas nas configurações do cliente). Ao criar ou atualizar o post (criar_post_da_caixa, atualizar_conteudo_post) a plataforma acrescenta sozinha, no fim da legenda e depois de uma linha em branco, as hashtags da plataforma do post (reels, feed e stories = Instagram): não as escreva na legenda. O post não pode ir sem legenda (a descrição da tarefa não é publicada). Fluxo de publicação em lote: ficha_conteudo_cliente (tom, hashtags) → listar_caixa_de_entrada → transcricao_video_caixa (texto já transcrito pelo Whisper; se "processando", espere e chame de novo; ouvir_video_caixa e audio_do_video_caixa entregam o áudio como alternativa) → sugerir_horarios_publicacao → criar_post_da_caixa (legenda + descrição da tarefa + vídeo no post) → MOSTRAR a tabela (vídeo, legenda, dia e hora) e esperar o OK da pessoa → agendar_post. Nunca agende sem a confirmação. Para subir o vídeo como ANÚNCIO: guia_publicacao (tipo anuncio_meta) → importar_video_drive com paraBiblioteca=true (ou criativo_da_caixa para vídeo já na caixa) → criar_campanha_meta / adicionar_anuncio_meta com texto, título, descrição e botão. Anúncio do Google é só de Pesquisa (texto); vídeo no Google precisa estar no YouTube e ainda não é suportado.',
        'Estratégia do cliente (aba Estratégia e aba Estratégia na página do cliente): 5 métodos por cliente — publico (persona, mapa de empatia, dores/problemas/desafios/medos/desejos/objeções, jobs to be done, nível de consciência de Schwartz, gatilhos, canais, linguagem), jornada (Descoberta → Atração → Consideração → Ação → Apologia: como acontece, como influenciar, conversão entre etapas e checklists simples/complexo), posicionamento (big idea, círculo dourado, declaração de posicionamento, proposta de valor, slogan, manifesto, arquétipos, tom de voz em 4 escalas 0–4, valores, somos/não somos, pilares, mensagens, universo de palavras), receita (Arquitetura de Receita/bowtie: Consciência, Educação, Seleção, Compromisso, Onboarding, Impacto, Expansão com volume, conversão, tempo e ações, mais ticket, CAC, LTV, churn, receita e meta) e swot (forças, fraquezas, oportunidades, ameaças e a matriz cruzada TOWS). estrategia_cliente lê tudo com o rótulo de cada chave; salvar_estrategia_cliente altera só as chaves enviadas (texto ou lista vazia apaga). Use a estratégia (público, tom de voz, palavras) ao escrever conteúdo e anúncios do cliente. Na seção receita, a tela oferece copiar para a gravata os números reais do último mês fechado (impressões, leads, vendas, CAC e ticket); pela IA, os mesmos números vêm de performance_cliente e entram com salvar_estrategia_cliente.',
        'Avisos automáticos no sino (não há ferramenta para dispará-los): toda segunda, admins e gestores recebem o resumo da semana de cada cliente com anúncios (leads, investido, custo por lead e conversão de clique para lead contra a semana anterior; começa com "Atenção" se os leads caíram ou o custo por lead subiu 25% ou mais); todo dia, campanha ligada sem gasto há 2 dias; e, só para admins, token da Meta inválido ou a 10 dias de vencer e erros do servidor em produção.',
        'Painel de espaço e de pasta: a tela do espaço ou da pasta tem Visão geral em cartões (lista de tarefas, portfólio, listas, pastas, cálculo, gráficos de linha/barras/pizza/anel/bateria, tempo, notas, discussão, recursos, documentos, favoritos, recentes, atividade, inserções por endereço https) e as mesmas visualizações de uma lista, juntando tudo que está dentro. ver_painel_local mostra os cartões; salvar_cartao_painel cria ou ajusta um. Excluir, mover e redimensionar arrastando é na tela. Precisa da migração 20261229000094.',
        'Subtarefa é uma tarefa com paiId. Ela herda a lista e o cliente da tarefa mãe.',
        'Status são por lista, em 3 categorias: todo (a fazer), in_progress (em andamento), done (concluído). Uma lista nova já vem com status padrão.',
        'Formulários públicos (Configurações → Formulários): listar_formularios traz formulários, listas e campos disponíveis; salvar_formulario cria ou edita perguntas (tipos próprios com key q_<uuid>, nomes, descrições, opções, ordem, pontuação e condição baseada em pergunta anterior), aparência e modo de preenchimento conversa/pagina; configuracao.destinoFinal=whatsapp com whatsappFinal e protocoloFinal configura o botão de WhatsApp com resumo das respostas e protocolo no rodapé; aba Rastreamento: configuracao.metaPixelId (Pixel da Meta: PageView ao abrir, Lead ao enviar), metaApiToken (API de Conversões da Meta, enviada pelo servidor com o mesmo event_id para deduplicar; nunca vai ao navegador), metaCodigoTeste, googleTagId (AW- ou G-; generate_lead ao enviar) e googleRotuloConversao (conversão do Google Ads); configuracao.usarDominioBiolytics usa o endereço Biolytics do cliente selecionado (requer página criada). publicar=false salva rascunho; publicar_formulario libera o último rascunho. duplicar_formulario copia sem respostas e sem landing; respostas_formulario traz os novos envios com tarefa e UTMs; alternar_formulario controla o link; arquivar_formulario preserva as tarefas. Só admin. Cada envio cria uma tarefa com responsável. Não confundir com formulários instantâneos da Meta.',
        'Campos personalizados aparecem em uma lista, numa pasta, num espaço ou em todos os espaços (definir_local_campo, ou Configurações → Campos personalizados); o valor de cada tarefa vai em definir_valor_campo (ou em valoresCampos ao criar em lote). Gestão: listar_campos_do_espaco, criar_campo, atualizar_campo (nome, cor, ícone, opções, fórmula), definir_local_campo, ligar_campo_a_lista, desligar_campo_da_lista e arquivar_campo (nunca exclui; os valores ficam). Excluir um campo de vez, apagando os valores, só o administrador faz, na própria plataforma (menu da coluna ou Configurações → Campos personalizados). Só gestor do espaço altera campos; mudar o alcance é só do admin.',
        'Campo fórmula (tipo formula): o resultado é calculado na leitura e não se grava com definir_valor_campo. Escreva configuracao.formula como no ClickUp: campos com field("Nome do campo") (também Vencimento, Início, Status, Prioridade, Título e Cliente da tarefa), operadores + - * / % ^ & = != > >= < <=, e funções como IF, IFS, AND, OR, SUM, AVERAGE, MIN, MAX, ROUND, DAYS(fim, inicio), DATEDIF, TODAY, NETWORKDAYS e CONCATENATE.',
        'Automações da lista (botão "Automatizar"): o banco as executa ao criar tarefa, mudar status, concluir, o cliente aprovar o post ou no dia do vencimento; podem avisar, mudar status, atribuir, criar subtarefa ou escrever no canal da lista. Atenção: criar ou mover tarefas pela IA também dispara essas regras. Checklist: checklist_tarefa / definir_checklist.',
        'Descrições e comentários são texto simples; use quebras de linha para parágrafos.',
        'Atalhos do topo da plataforma (ao lado da foto): nova tarefa, central do usuário, bloco de notas pessoal (listar_notas / criar_nota: só o dono lê), gravar tela e voz (clipes, só pela tela), lembrete (listar_lembretes / criar_lembrete / concluir_lembrete: aparece na hora para quem recebe e entra no sino quando a plataforma está aberta; não há e-mail nem push no celular) e documento. A central do usuário (ícone de maleta) tem atividade, tarefas, comentários, calendário e gráfico organizacional (ver_organograma; cargo e chefe são editados pelo administrador na tela).',
        'Aparência: toda cor aceita Hex e um efeito (sólido, vidro ou degradê com segunda cor); espaços, pastas, listas e campos aceitam também um ícone (personalizar_aparencia). Na plataforma: botão direito ou "…" num espaço, pasta ou lista da barra lateral abre o menu dele (favorito, renomear, copiar link, criar, cor e ícone, automações, status, etiquetas, mover, importar, modelos, ocultar, duplicar, arquivar, compartilhamento). Não há exclusão definitiva: excluir e arquivar tiram das telas e os dados continuam no banco.',
        'Financeiro (só o admin): lançamentos de entrada e despesa (equipe, tráfego pago, ferramentas…) com valor em reais, data, categoria, cliente opcional e situação paga/pendente. Use listar_lancamentos e resumir_financeiro (que traz também a margem de lucro do mês: líquida e de contribuição, pelo que está lançado, pago ou não, sem separar mensalidade de projeto e avulso; a de contribuição desconta só tráfego pago, freelancers e equipe; impostos entram na líquida); criar_lancamento grava um lançamento (repetirMeses repete todo mês). Parte do banco (só o dono do financeiro, somente consulta: a plataforma nunca movimenta dinheiro): resumo_banco_financeiro (saldo, Cofrinhos, cartão, receitas, despesas e categorias do mês), listar_movimentos_banco e projecao_financeira (próximos 6 meses); transferências, Cofrinhos e pagamento de fatura não contam como receita nem despesa, e dado ausente vem como null. salvar_previsao_crm registra uma venda prevista. Para LER um item já subido (inclusive ativo, com texto, público e criativo) use detalhar_objeto_meta; para EDITAR nome, texto, título, descrição, botão, link, faixa etária ou fim use editar_objeto_meta (mostre o antes e o depois e confirme com a pessoa; item ativo exige confirmarAlteracaoEmAtivo). Status e orçamento continuam só por pausar_anuncio e propor_alteracao_anuncio. Não há exclusão por aqui.',
        'Funis: desenhos de funil (tráfego → página → lead → venda) com taxa de conversão em cada ligação. calcular_funil devolve visitantes por etapa, leads, vendas, receita, custo por lead/venda e ROAS. Quadros brancos são desenhados só na tela (listar_quadros mostra os nomes).',
        'Agenda: cada pessoa vê os próprios compromissos, os da equipe toda e os em que foi selecionada. visibilidade: privado (só quem criou), equipe (todos) ou selecionados (quem criou + pessoas, ids de listar_equipe); só admin e gestor criam para outras pessoas. Compromisso fixo = repetir diario/semanal/mensal (repetirAte opcional). Horários no fuso de Belém (HH:MM). Compromisso pode ter uma categoria (listar_categorias_agenda / criar_categoria_agenda; a cor dela pinta o compromisso), um cliente (clienteId) e tags da equipe (listar_tags_agenda / criar_tag_agenda). Quem conectou o Google Agenda recebe os compromissos lá automaticamente. Não há exclusão por aqui.',
        'Projetos: uma lista (solta) marcada como "de projetos"; cada tarefa principal dela é um projeto (normalmente um cliente) e as subtarefas são as entregas. relatorio_projetos traz o foco (tempo lançado nas tarefas pelo cronômetro ou à mão), o andamento de cada projeto e o listaId da lista. Para criar um projeto, crie uma tarefa nessa lista (criar_tarefa ou criar_tarefas_em_lote com as entregas como subtarefas).',
        'Conteúdo (posts): nas listas de conteúdo (ex.: Máquina de Conteúdo), a tarefa-mãe é o tema/campanha e TODA subtarefa é um post (criar uma subtarefa já cria o post em rascunho, formato feed). Cada post tem versões, mídias e aprovação do cliente pelo portal. agendar_post agenda no Instagram/Facebook (com aprovação do cliente ou direto) e situacao_publicacao_post mostra como está; a plataforma publica sozinha no horário. Collab: até 3 @ do Instagram convidados como coautores (feed, Reels e carrossel; Stories não); o convidado aceita no app. Destino google = Google Meu Negócio do cliente (post Novidade com o texto, até 1.500 caracteres, e a primeira foto; vídeo e Stories não vão).',
        'Anúncios e Google: a aba Anúncios junta o investimento de todos os clientes (Meta e Google Ads). Por cliente: anuncios_meta_cliente (Meta, pela conta act_ do cadastro), campanhas_google_ads_cliente (Google Ads, pela conta de 10 dígitos do cadastro, via MCC da agência) e metricas_google_meu_negocio (perfil do Meu Negócio ligado na página do cliente). O Google usa UMA conta Google da agência, conectada pelo admin na aba Anúncios. A aba Anúncios tem o panorama de todos os clientes e um seletor para ver um cliente só, com insights e recomendações. Com um cliente escolhido, a Visão geral mostra um relatório por plataforma (Meta em azul, Google em verde): funil com a taxa de uma etapa para a outra, números com alta ou queda contra o período anterior, gráficos de barras, linha e pizza. A mesma leitura sai em relatorio_anuncios_cliente.',
        'Blog (www.gruposrv.com.br/blog): blog público da agência para atrair clientes pelo Google, em 4 categorias (tráfego pago, redes sociais e conteúdo, vendas e marketing, Google e presença local), cada uma com um guia completo (pilar). Todo artigo leva para a landing /maquinadevendas. A equipe escreve na aba Blog (com checklist de SEO e rascunho pela IA). Fluxo do modelo mestre: contexto_blog (marca, categorias, autores, briefing, artigos) → criar_post_blog (sempre rascunho, com briefing, SEO, CTA, social e capa) → validar_post_blog (checklist e, no ar, validação técnica) → publicar_post_blog com revisao=true. A revisão humana é aprovada por uma pessoa na plataforma; só depois dá para publicar ou agendar. Não há exclusão por aqui.',
        'Performance (aba Performance): por cliente e mês, investimento e leads pagos (Meta: formulários e conversas no WhatsApp/Direct; Google Ads: conversões), orgânico do Instagram (toques nos botões de contato do perfil e visitas à página da bio da plataforma: uma página só preto e branco com o nome e a logo do cliente, o botão do WhatsApp com mensagem pronta e botões extras, no domínio dedicado BIO_DOMINIO quando configurado; as visitas são contadas por origem (bio, story, anuncio) e cada toque por botão, sem robôs; ver_cliente traz o endereço em linkBio e link_bio_cliente o relatório: visitas, toques por botão, origem, por dia e insights; a aba Relatórios → Link da bio mostra o mesmo), leads orgânicos (cada pessoa que conclui o quiz da página da bio e abre o WhatsApp, uma vez por dia) e o faturamento (obrigatório) e o número de vendas (opcional) lançados pela equipe; calcula CPL, ROAS, custo por venda, ticket médio e conversão. Use performance_cliente e registrar_resultado_mes. Não há exclusão por aqui.',
        'Biolytics (área própria na barra lateral, /biolytics): a plataforma de captação e medição de cada cliente. Cada cliente usa os módulos que precisar; hoje são o Link da bio (página preto e branco com os botões do cliente; link_bio_cliente traz cliques no link, visualizações, toques por botão e origem) e o Quiz do WhatsApp (o botão do WhatsApp da página abre até 3 perguntas de múltipla escolha; o WhatsApp só abre depois do quiz e só então conta um lead orgânico, uma vez por pessoa por dia, e as respostas vão na mensagem; link_bio_cliente traz quiz.iniciaram, quiz.concluiram e as respostas; definir_quiz_bio_cliente troca as perguntas; sem perguntas vale um quiz padrão). Sem cliente a área compara todos; com um cliente mostra Visão geral e uma aba por módulo, com métricas, insights e a configuração. Formulário e outros módulos entram na mesma área conforme forem criados.',
        'Estratégia de tráfego da agência: há dois papéis de campanha. LEAD (conversas no WhatsApp/Direct, formulário): o resultado é a conversa/lead e se avalia pelo custo por resultado. MARCA (campanhas de tráfego/conteúdo para o Instagram, ex.: "CONTEÚDO / TRAF-INSTA", seguidores, reconhecimento): levam pessoas ao perfil, que viram lead depois; o objetivo primário NÃO é lead, então se avaliam pelo custo por clique no link, CTR no link e crescimento de seguidores — nunca as reprove nem as compare com as de lead por não gerarem conversas. anuncios_meta_cliente já traz o papel de cada anúncio e as referências de cada papel.',
        'Controle de anúncios: estrutura_anuncios_cliente mostra campanhas › conjuntos › anúncios (Meta) e campanhas (Google Ads) com ids, status, orçamento, gasto e leads, mais os pedidos pendentes e o histórico. pausar_anuncio pausa na hora (só admin e gestor). Ativar e mudar orçamento NUNCA são diretos: propor_alteracao_anuncio cria um pedido que admin ou gestor aprova na aba Anúncios (avisa no sino). Para criar na Meta: o criativo precisa estar na biblioteca do cliente (a equipe sobe na aba Anúncios → Criativos; veja listar_criativos_cliente); monte o público com buscar_locais_meta e buscar_interesses_meta; para formulário de cadastro use listar_formularios_meta; então criar_campanha_meta (campanha + conjunto + anúncios; posicionamentos opcional escolhe plataformas e posições, e editar_objeto_meta troca no conjunto) ou adicionar_anuncio_meta (criativo novo num conjunto existente). Imagem que está no computador sobe com preparar_envio_criativo + PUT + confirmar_envio_criativo (vídeo: preparar_envio_caixa). Tudo nasce PAUSADO; para ir ao ar, proponha ativar. No Google Ads: buscar_locais_google e ideias_palavras_google (volume de buscas e lance) ajudam a montar criar_campanha_google_pesquisa (orçamento, locais, palavras com correspondência, negativas e anúncio responsivo com 3 a 15 títulos de até 30 caracteres e 2 a 4 descrições de até 90), que nasce PAUSADA. Sempre confirme com a pessoa o cliente, o objetivo, o orçamento, o público e os textos antes de criar. Não há exclusão por aqui.',
        'Arquivos (ciclo de renovação): todo dia a plataforma apaga os arquivos vencidos e marca o registro como arquivado: mídias de post publicado 90 dias depois da publicação (não publicado: 180 dias sem versão nova), anexos de tarefas e do chat em 12 meses, criativos já enviados à Meta em 90 dias e gravações de reunião logo depois da ata. Blog e capas de cliente nunca saem. Mídia arquivada não pode ser publicada nem usada em anúncio: peça para subir de novo.',
        'Posts e métricas: a aba Posts mostra os posts em lista, Kanban e calendário, com as métricas do Instagram de cada publicado (atualizadas a cada 5 minutos). posts_publicados lista os publicados com métricas e nota; insight_post traz as métricas, a comparação com a mediana do perfil (nota bom, mediano ou ruim) e a última análise; analisar_post faz a IA assistir o vídeo/imagem e explicar o que deu certo, o que não deu e o que replicar.',
        'GMN (Google Meu Negócio, aba GMN): pelos dados PÚBLICOS do Google (Places API), sem depender da API do Business Profile. Primeiro ligue o lugar do cliente no Google (gmn_buscar_lugares + definir_lugar_google_cliente). gmn_cliente traz o perfil, a nota de saúde de 0 a 100 (Fraco/Razoável/Bom por item), as avaliações em destaque, a evolução e o link de avaliação. gmn_geogrid roda a palavra-chave numa grade ao redor do endereço e guarda a posição em cada ponto (próxima da do Maps, não idêntica); gmn_varreduras lê as varreduras com os concorrentes do top 3; gmn_acompanhar liga o geogrid automático toda segunda, com aviso se a posição piorar. Prospecção: gmn_buscar_lugares (segmento + cidade) e gmn_analisar_lugar (pré-análise e texto de abordagem).',
        'Performance e Relatórios são uma área só (a aba Performance; /relatorios apenas redireciona para ela). Sem cliente: o resumo de todos os clientes no mês (investimento da Meta, do Google e total, leads, CPL, faturamento, ROAS) e a comparação por canal. Com um cliente, as abas: Resumo (panorama_cliente + resultado do mês), Evolução (12 meses; performance_cliente), Projeção (projecao_cliente: próximos 3 meses a partir da média dos últimos 3 meses fechados, com cenários de manter o ritmo, investir mais, mais leads orgânicos, conversão melhor e tudo junto, e recomendações), Meta Ads (anuncios_meta_cliente), Google Ads (campanhas_google_ads_cliente), Orgânico (insights_instagram_cliente), Google Meu Negócio (gmn_cliente), e Lançamentos (faturamento obrigatório e vendas opcionais com registrar_resultado_mes). A página da bio e o quiz não ficam mais na Performance: vivem no Biolytics. Há botão para enviar o relatório ao cliente (gerar_relatorio_cliente: link, WhatsApp e PDF) e para baixar a planilha .xlsx do período. Lead orgânico = pessoa que conclui o quiz (até 3 perguntas, de 2 a 4 opções, editáveis em Lançamentos; sem perguntas vale um quiz padrão) da página da bio e então abre o WhatsApp de atendimento.',
        'Relatório para o cliente: gerar_relatorio_cliente cria um link público com os números do período e o texto do WhatsApp, com Meta Ads e Google Ads separados (investido, leads e custo por lead de cada um, em dados.anuncios.meta e dados.anuncios.google); na página do cliente há o mesmo botão e a lista dos gerados. No dia 1 a plataforma gera o do mês anterior de cada cliente ativo e avisa a equipe no sino para enviar.',
        'Comentários das redes: na aba Insights, os comentários do Instagram e do Facebook dos clientes (posts e anúncios) chegam a cada 15 minutos, classificados pelo tom; negativos e agressivos geram aviso no sino para admin e gestor. Use listar_comentarios_redes, responder_comentario_rede e ocultar_comentario_rede (não há exclusão por aqui).',
        'Insights (orgânico): a aba Insights mostra o Instagram de todos os clientes (panorama) ou de um cliente (posts, melhor formato, alcance por dia, recomendações); TikTok, YouTube, Facebook e LinkedIn estão como em breve e o Google Meu Negócio aguarda a liberação do Google. Use insights_instagram_cliente. A página do cliente tem o relatório em três partes (pago, orgânico e os dois juntos), o mesmo de relatorio_cliente_pago_e_organico.',
        'Time: quem da equipe está ativo agora (site aberto e mexendo nos últimos 5 min), ocioso ou offline, há quanto tempo, e o status que cada um escolheu (disponível, reunião, intervalo, foco, gravando, externo, ausente; com prazo volta sozinho a disponível). ver_time mostra o quadro; definir_meu_status muda o status da pessoa dona do token; relatorio_time traz os minutos ativos por pessoa e dia (de todos só para admin e gestor; os demais veem só os próprios).',
        'Chat da equipe: canais (#geral e os que a equipe criar; privados só para membros), mensagens com respostas em tópico, @menções que avisam no sino. Use listar_canais_chat, ler_canal_chat e enviar_mensagem_chat. Não há exclusão por aqui.',
        'Reuniões (notetaker): a equipe grava a reunião na plataforma e a IA cria um documento "Ata — <assunto> — dd/mm" com as páginas Ata (resumo, participantes, tópicos, decisões, próximos passos) e Transcrição. Para ler, use listar_documentos / buscar_documento.',
        'Documentos: textos da equipe com páginas aninhadas, que podem ser vinculados a listas (visualização Documentos) e a um cliente. Escreva com criar_documento / atualizar_pagina_documento (só acrescenta texto). Nada é apagado por aqui: para tirar uma tarefa do caminho use arquivar_tarefa. Etiquetas são marcadores livres do espaço (etiquetas_tarefa, definir_etiquetas_tarefa, mudar_etiqueta; criar e editar só gestor ou admin) e não são a tag de cliente. A tag de cliente é da TAREFA (não só da lista): defina com clienteId ao criar ou com atualizar_tarefa, que troca a tag da tarefa-mãe e das subtarefas.',
      ],
      prioridades: PRIORIDADES,
      categoriasDeStatus: STATUS_CATEGORIAS,
      tiposDeCampo: CATALOGO_CAMPOS.map((c) => ({ tipo: c.tipo, nome: c.nome, descricao: c.descricao })),
      comoTrabalhar: 'listar_arvore → achar ou criar a lista (criar_lista) → criar_campo se precisar → criar_tarefas_em_lote (várias tarefas com subtarefas de uma vez).',
      ferramentas: FERRAMENTAS.map((f) => ({ nome: f.nome, escrita: f.escrita, descricao: f.descricao })),
    }),
  }),

  definir({
    nome: 'listar_arvore',
    descricao: 'Mostra espaços, pastas e listas visíveis para você, com ids. Use os ids nas outras ferramentas.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      const nav = await listarArvore(sb)
      return { espacos: nav.espacos.map(resumoEspaco), pastasSoltas: nav.pastasRaiz.map(resumoPasta), listasSoltas: nav.listasRaiz.map(resumoLista) }
    },
  }),

  definir({
    nome: 'listar_clientes',
    descricao: 'Clientes cadastrados (usados como tag opcional nas tarefas), com o que está ligado em cada um (WhatsApp, Página do Facebook, conta de anúncios da Meta, Google Ads, Meu Negócio). Detalhe e o que falta: ver_cliente.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => (await listarClientes(sb)).map((c) => ({ id: c.id, nome: c.nome, status: c.status, bibliotecaAnuncios: c.metaPaginaId ? urlBibliotecaAnuncios(c.metaPaginaId) : null, ligado: conexoesDoCliente(c).ligado })),
  }),

  definir({
    nome: 'ver_cliente',
    descricao: 'Cadastro de um cliente: contato, status, WhatsApp, Página do Facebook (e o Instagram ligado a ela), conta de anúncios act_, conta do Google Ads, Meu Negócio, link da bio, e a lista do que falta ligar para cada recurso funcionar.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)') },
    executar: async ({ sb }, a) => {
      const c = await buscarCliente(sb, a.clienteId)
      if (!c) throw new Error('Cliente não encontrado.')
      const [pagina, bio] = await Promise.all([
        c.metaPaginaId ? (await import('@/servicos/publicacao-meta')).contaDaPagina(c.metaPaginaId) : null,
        (await import('@/servicos/performance')).linkBioDoCliente(sb, c.id),
      ])
      return {
        id: c.id, nome: c.nome, status: c.status, interno: c.interno, email: c.email, razaoSocial: c.razaoSocial, documento: c.documento,
        whatsapp: c.whatsapp, whatsappAtendimento: c.whatsappAtendimento, paginaFacebook: c.metaPaginaId, instagram: pagina && !('erro' in pagina) ? pagina.instagram : null, ...(pagina && 'erro' in pagina ? { erroPagina: pagina.erro } : {}),
        contaAnunciosMeta: c.metaContaId ? `act_${c.metaContaId}` : null, googleAds: c.googleAdsId, meuNegocio: c.googlePerfil ? { id: c.googlePerfil, nome: c.googlePerfilNome } : null,
        linkBio: bio?.slug ? urlDaBio(bio.slug) : null,
        ...conexoesDoCliente(c),
      }
    },
  }),

  definir({
    nome: 'atualizar_cliente',
    descricao: 'Edita o cadastro do cliente (só os campos informados; texto vazio tira o valor): nome, WhatsApp do cliente (DDD + número; para onde vão os relatórios), WhatsApp de atendimento (onde chegam os leads; botão da página da bio), Página do Facebook (id ou link), conta de anúncios (act_123 ou link do Gerenciador), conta do Google Ads (10 dígitos), e-mail e status. Recusa conta ou Página que já está em outro cliente. O Meu Negócio é ligado na página do cliente.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      nome: z.string().max(120).optional(),
      whatsapp: z.string().max(30).optional(),
      paginaMeta: z.string().max(300).optional().describe('Id ou link da Página do Facebook'),
      contaMeta: z.string().max(300).optional().describe('act_123… ou link do Gerenciador de Anúncios'),
      googleAds: z.string().max(20).optional().describe('Conta do Google Ads (123-456-7890)'),
      email: z.string().max(200).optional(),
      whatsappAtendimento: z.string().max(30).optional().describe('WhatsApp de atendimento do cliente (onde chegam os leads; botão da página da bio): DDD + número'),
      status: z.enum(['ativo', 'pausado', 'encerrado']).optional(),
    },
    executar: async ({ sb }, a) => {
      const { clienteId, ...m } = a
      const c = await atualizarCadastro(sb, clienteId, m)
      return { ok: true, cliente: { id: c.id, nome: c.nome, status: c.status, whatsapp: c.whatsapp, whatsappAtendimento: c.whatsappAtendimento, paginaFacebook: c.metaPaginaId, contaAnunciosMeta: c.metaContaId, googleAds: c.googleAdsId }, ...conexoesDoCliente(c) }
    },
  }),

  definir({
    nome: 'definir_biblioteca_anuncios_cliente',
    descricao: 'Liga o cliente ao Meta. pagina: link da Biblioteca de Anúncios (com view_all_page_id=) ou ID da página do Facebook (link público dos anúncios). contaAnuncios: conta de anúncios (act_123… ou link do Gerenciador) para a galeria com os resultados. Informe só o que muda; vazio tira o vínculo. Só admin e gestor.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      pagina: z.string().max(500).optional().describe('Link da Biblioteca de Anúncios ou ID da página; vazio tira'),
      contaAnuncios: z.string().max(500).optional().describe('Conta de anúncios act_123… ou link do Gerenciador; vazio tira'),
    },
    executar: async ({ sb }, a) => {
      const campos: { meta_page_id?: string | null; meta_ad_account_id?: string | null } = {}
      if (a.pagina !== undefined) {
        const p = lerPaginaMeta(a.pagina)
        if ('erro' in p) throw new Error(p.erro)
        campos.meta_page_id = p.id
      }
      if (a.contaAnuncios !== undefined) {
        const c = lerContaAnuncios(a.contaAnuncios)
        if ('erro' in c) throw new Error(c.erro)
        campos.meta_ad_account_id = c.id
      }
      if (!Object.keys(campos).length) throw new Error('Informe pagina e/ou contaAnuncios.')
      await definirPaginaMeta(sb, a.clienteId, campos)
      return { ok: true, bibliotecaAnuncios: campos.meta_page_id ? urlBibliotecaAnuncios(campos.meta_page_id) : undefined }
    },
  }),

  definir({
    nome: 'anuncios_meta_cliente',
    descricao: 'Anúncios ATIVOS do cliente no Meta (Facebook/Instagram) com os resultados de 7 ou 30 dias: campanha e conjunto de cada um, impressões, alcance, cliques, cliques no link, CTR, CPM, CPC, gasto, frequência, resultados (formulários + conversas no WhatsApp/Direct) e custo por resultado, o papel do anúncio (Geração de leads ou Marca, pelo objetivo da campanha), diagnóstico da Meta quando houver e a avaliação da plataforma (bom / médio / fraco / poucos dados): lead pelo custo por resultado; marca (tráfego/conteúdo para o Instagram) pelo custo por clique e CTR no link, comparando só anúncios do mesmo papel. O cliente precisa ter a conta de anúncios cadastrada.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (!cliente.metaContaId) throw new Error('Este cliente não tem conta de anúncios do Meta cadastrada.')
      const ma = await import('@/servicos/meta-anuncios')
      const [r, conta, porTipo] = await Promise.all([ma.anunciosAtivos(cliente.metaContaId, periodoDaIA(a)), ma.totaisDoPeriodoMeta(cliente.metaContaId, periodoDaIA(a)), ma.resumoMetaPorTipo(cliente.metaContaId, periodoDaIA(a))])
      if ('erro' in r) throw new Error(r.erro)
      // Sem a URL da imagem (longa e expira) e sem campos vazios: cabe inteiro na resposta.
      const anuncios = r.anuncios.map(({ imagem, texto, qualidade, engajamento, conversao, custoPorResultado, visualizacoesVideo, link, cliques, ...x }) => ({
        // ctr e cpc (como a Meta devolve) usam todos os cliques; ctrLink/cpcLink usam só os cliques no link.
        ...x, cliquesTodos: cliques, ...taxasDoAnuncio({ ...x, cliques }), papel: ROTULO_PAPEL[x.papel], temImagem: !!imagem, texto: texto.slice(0, 160), ...(custoPorResultado !== null ? { custoPorResultado: Math.round(custoPorResultado * 100) / 100 } : {}), ...(visualizacoesVideo ? { visualizacoesVideo } : {}), ...(link ? { link } : {}),
        ...(qualidade || engajamento || conversao ? { diagnosticoMeta: { qualidade, engajamento, conversao } } : {}),
      }))
      const ref = referencias(r.anuncios)
      const arred = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100)
      return {
        cliente: cliente.nome,
        periodo: periodoDaIA(a),
        // totais = totaisAtivos (compatibilidade). O gasto da conta inteira está em totaisConta.
        totais: totaisAnuncios(r.anuncios),
        totaisAtivos: totaisAnuncios(r.anuncios),
        totaisConta: 'erro' in conta ? { erro: conta.erro } : { ...conta, gasto: Math.round(conta.gasto * 100) / 100, leads: totalLeads(conta), custoPorLead: totalLeads(conta) ? Math.round((conta.gasto / totalLeads(conta)) * 100) / 100 : null },
        // captacao = campanhas de LEAD (leads e custo por lead); reconhecimento = campanhas de MARCA (tráfego para o perfil): visitasPerfil e custoPorVisitaPerfil vêm do resultado da Meta (profile_visit_view); cliques no link e custo por clique são o apoio.
        porTipo: 'erro' in porTipo ? { erro: porTipo.erro } : { captacao: porTipo.captacao, reconhecimento: porTipo.reconhecimento },
        origemDosTotais: 'totaisAtivos soma só os anúncios ATIVOS agora (os listados); totaisConta soma todas as campanhas que gastaram no período, inclusive as pausadas no meio dele — use totaisConta para investimento e leads do período.',
        referencias: {
          comoCalcula: 'Média de cada papel = gasto ÷ resultados (lead) ou gasto ÷ cliques no link (marca), só com os anúncios de 500+ impressões no período; por isso pode diferir do total da conta.',
          lead: { ...ref.lead, custoPorResultado: arred(ref.lead.custoPorResultado), custoPorClique: arred(ref.lead.custoPorClique) },
          marca: { ...ref.marca, custoPorResultado: arred(ref.marca.custoPorResultado), custoPorClique: arred(ref.marca.custoPorClique) },
        },
        observacoes: ['cliquesTodos (todos os cliques) e cliquesLink (cliques no link) são contagens separadas da Meta e podem diferir ~1% para mais ou para menos; para tráfego use cliquesLink.', 'ctr e cpc (iguais a ctrTodos e cpcTodos) usam todos os cliques; a avaliação e as referências usam ctrLink e cpcLink.'],
        anuncios,
      }
    },
  }),

  definir({
    nome: 'acoes_meta_cliente',
    descricao: 'Diagnóstico da contagem de leads da Meta: cada conjunto que gastou no período com o destino (WHATSAPP, ON_AD, WEBSITE…), as ações brutas da Meta (lead, onsite_conversion.lead_grouped, offsite_conversion.fb_pixel_lead, onsite_conversion.messaging_conversation_started_7d…) e o que a plataforma contou. Use para conferir números com o Gerenciador de Anúncios.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional(), de: data('Início do período').optional(), ate: data('Fim do período').optional() },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente?.metaContaId) throw new Error('Cliente sem conta de anúncios da Meta.')
      const r = await (await import('@/servicos/meta-anuncios')).diagnosticoAcoesMeta(cliente.metaContaId, periodoDaIA(a))
      if ('erro' in r) throw new Error(r.erro)
      return { cliente: cliente.nome, periodo: periodoDaIA(a), ...r }
    },
  }),

  definir({
    nome: 'campanhas_google_ads_cliente',
    descricao: 'Campanhas ATIVAS do cliente no Google Ads com os números de 7 ou 30 dias: investido, impressões, cliques, CTR, CPC, conversões e valor das conversões, mais os totais. O cliente precisa ter a conta do Google Ads no cadastro e a agência ter conectado o Google (aba Anúncios).',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (!cliente.googleAdsId) throw new Error('Este cliente não tem conta do Google Ads cadastrada.')
      const r = await (await import('@/servicos/google-agencia')).campanhasGoogle(cliente.googleAdsId, periodoDaIA(a))
      if ('erro' in r) throw new Error(r.erro)
      const totais = totaisCampanhas(r.campanhas)
      return { cliente: cliente.nome, periodo: periodoDaIA(a), moeda: r.moeda, totais, avisos: avisosGoogle(totais), campanhas: r.campanhas }
    },
  }),

  definir({
    nome: 'relatorio_anuncios_cliente',
    descricao: 'O relatório da aba Anúncios para um cliente, por plataforma: números do período e do período anterior de mesmo tamanho (investimento, alcance, impressões, cliques, contatos ou conversões, vendas, valor), dia a dia, idade (no Meta, com gênero), aparelho e tipo de contato. Alcance, vendas, idade e gênero dependem do que a plataforma informa (null = não informou).',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), plataforma: z.enum(['meta', 'google']), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const conta = a.plataforma === 'meta' ? cliente.metaContaId : cliente.googleAdsId
      if (!conta) throw new Error(`Este cliente não tem conta do ${a.plataforma === 'meta' ? 'Meta Ads' : 'Google Ads'} cadastrada.`)
      const s = await import('@/servicos/relatorio-anuncios')
      const periodo = periodoDaIA(a)
      const r = await (a.plataforma === 'meta' ? s.relatorioMeta : s.relatorioGoogle)(conta, periodo)
      if ('erro' in r) throw new Error(r.erro)
      return { cliente: cliente.nome, plataforma: a.plataforma, periodo, periodoAnterior: s.periodoAnterior(periodo), ...r }
    },
  }),

  definir({
    nome: 'metricas_google_meu_negocio',
    descricao: 'Métricas do perfil do Google Meu Negócio do cliente nos últimos 7 ou 30 dias (até ontem): visualizações (Busca e Maps), ligações, site, rotas, mensagens, reservas/cardápio quando disponíveis, avaliações novas e respondidas, termos de busca mensais e detalhe por dia. Não inclui Google Ads. O cliente precisa ter o perfil ligado na página dele.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (!cliente.googlePerfil) throw new Error('Este cliente não tem o perfil do Google Meu Negócio ligado.')
      const p = periodoDaIA(a)
      const r = await (await import('@/servicos/google-agencia')).metricasDoNegocio(cliente.googlePerfil, p.de, p.ate)
      if ('erro' in r) throw new Error(r.erro)
      return { cliente: cliente.nome, perfil: cliente.googlePerfilNome, periodo: p, ...r }
    },
  }),

  definir({
    nome: 'insights_instagram_cliente',
    descricao: 'Insights orgânicos do Instagram no período: seguidores, saldo de seguidores (e seguidores_novos: ganhos, perdidos, orgânicos x pagos) e, somente para os posts publicados no período, alcance, visualizações, interações, engajamento, desempenho por formato recomendações e o público atual dos seguidores por idade e gênero (publicoSeguidores; null se a Meta não entregar). Métricas da conta que incluem anúncios são excluídas. Traz também cliquesLinkBio (cliques no link da bio da plataforma no período). O cliente precisa ter a Página do Facebook (com o Instagram profissional ligado) no cadastro.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (!cliente.metaPaginaId) throw new Error('Este cliente não tem a Página do Facebook no cadastro.')
      const p = periodoDaIA(a)
      const [ig, cliquesLinkBio, pagos] = await Promise.all([(await import('@/servicos/insights-instagram')).instagramDoCliente(cliente.metaPaginaId, p, true), (await import('@/servicos/performance')).cliquesLinkBioNoPeriodo(sb, cliente.id, p.de, p.ate), (await import('@/servicos/meta-anuncios')).seguidoresPagosNoPeriodo(cliente.metaContaId, p)])
      if ('erro' in ig) throw new Error(ig.erro)
      const organico = (await import('@/dominio/insights')).metricasOrganicas(ig)
      const dias = (Date.parse(p.ate) - Date.parse(p.de)) / 86_400_000 + 1
      const avisos = [
        'alcance, visualizações e interações abaixo somam somente os posts publicados no período; métricas da conta que incluem anúncios foram excluídas.',
        'seguidores_novos separa quem passou a seguir (ganhos) em organicos e pagos: pagos = seguidores que a Meta atribui aos anúncios (todas as campanhas); organicos = ganhos − pagos (a atribuição tem janela de clique e visualização, então pode passar dos ganhos do dia). saldo = ganhos − perdidos. novosSeguidores é o saldo (orgânico + pago).',
        ...(ig.posts.length ? [] : ['Nenhum post de feed/Reels no período (Stories não entram nesta conta).']),
        ...(ig.alcancePorDia.length < dias ? ['O Instagram leva até 48 horas para fechar o dia: os últimos dias podem faltar em alcancePorDia.'] : []),
      ]
      return { cliente: cliente.nome, periodo: p, usuario: ig.usuario, seguidores: ig.seguidores, novosSeguidores: ig.novosSeguidores, seguidores_novos: separarSeguidores({ ganhos: ig.seguidoresGanhos, perdidos: ig.seguidoresPerdidos, pagos }), cliquesLinkBio, publicoSeguidores: await (await import('@/servicos/insights-instagram')).publicoDoCliente(cliente.metaPaginaId), ...organico, posts: ig.posts.map((x) => ({ id: x.id, formato: x.formato, em: x.em, link: x.link, legenda: x.legenda.slice(0, 200), alcance: x.alcance, visualizacoes: x.visualizacoes, interacoes: x.interacoes, curtidas: x.curtidas, comentarios: x.comentarios, salvamentos: x.salvamentos, compartilhamentos: x.compartilhamentos })), engajamentoPosts: engajamentoOrganico(ig), porFormato: porFormato(ig.posts), analise: analisarOrganico(ig, dias), avisos }
    },
  }),

  definir({
    nome: 'relatorio_cliente_pago_e_organico',
    descricao: 'Relatório do cliente em três partes, com insights e recomendações: tráfego pago (Meta + Google Ads), orgânico (Instagram) e os dois juntos (investimento e alcance por dia, alcance nos dias com e sem anúncio, custo por seguidor). Mesmo relatório da página do cliente.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const p = periodoDaIA(a)
      const google = await (await import('@/servicos/google-agencia')).situacaoGoogle()
      const d = await (await import('@/servicos/relatorio-cliente')).dadosDoCliente(cliente, p, google.conectado)
      const dias = (Date.parse(p.ate) - Date.parse(p.de)) / 86_400_000 + 1
      const organico = d.ig ? (await import('@/dominio/insights')).metricasOrganicas(d.ig) : null
      const cliquesLinkBio = await (await import('@/servicos/performance')).cliquesLinkBioNoPeriodo(sb, cliente.id, p.de, p.ate)
      const pagos = await (await import('@/servicos/meta-anuncios')).seguidoresPagosNoPeriodo(cliente.metaContaId, p)
      return {
        cliente: cliente.nome,
        periodo: p,
        avisos: d.erros,
        pago: { ...d.pago, analise: analisarPago(d.pago) },
        organico: d.ig && organico ? { usuario: d.ig.usuario, seguidores: d.ig.seguidores, novosSeguidores: d.ig.novosSeguidores, seguidores_novos: separarSeguidores({ ganhos: d.ig.seguidoresGanhos, perdidos: d.ig.seguidoresPerdidos, pagos }), cliquesLinkBio, ...organico, analise: analisarOrganico(d.ig, dias) } : null,
        combinado: { pagoPorDia: d.pagoPorDia, analise: analisarCombinado(d.ig, d.pagoPorDia, d.pago) },
      }
    },
  }),

  definir({
    nome: 'contexto_blog',
    descricao: 'Contexto para escrever no blog do Grupo SRV: contexto da marca (oferta, promessa, mecanismo, tom, o que nunca prometer), categorias (pilares), autores, os campos do briefing aceitos e os artigos existentes (para links internos e para não repetir palavra-chave). COMECE POR AQUI antes de criar um artigo.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      const b = await import('@/servicos/blog')
      const { CAMPOS_BRIEFING } = await import('@/dominio/blog')
      const [marca, cats, auts, posts, chaves] = await Promise.all([b.contextoMarca(), b.categorias(), b.autores(sb), b.postsDaEquipe(sb), b.palavrasChaveDosPosts(sb)])
      const chave = new Map(chaves.map((c) => [c.id, c.palavraChave]))
      return {
        marca,
        categorias: cats.map((c) => ({ id: c.id, nome: c.nome, slug: c.slug, descricao: c.descricao })),
        autores: auts.map((a) => ({ id: a.id, nome: a.nome, cargo: a.cargo })),
        camposDoBriefing: CAMPOS_BRIEFING.map((c) => ({ chave: c.chave, rotulo: c.rotulo, tipo: c.tipo, opcoes: c.opcoes })),
        artigos: posts.map((p) => ({ id: p.id, titulo: p.titulo, url: `/blog/${p.slug}`, palavraChave: chave.get(p.id) ?? '', status: p.status })),
        regras: ['Artigo novo entra sempre como rascunho; a revisão humana é aprovada por uma pessoa na plataforma.', 'Não use "# " no conteúdo (o título é o H1). Comece pela resposta direta de 40 a 80 palavras. Termine com "## Perguntas frequentes" e perguntas em "### ".', 'Nunca invente cases, números, garantias ou depoimentos; nada de marcadores como [inserir link].'],
      }
    },
  }),

  definir({
    nome: 'listar_posts_blog',
    descricao: 'Artigos do blog (www.gruposrv.com.br/blog): título, endereço, categoria, palavra-chave, situação (rascunho, em revisão, agendado, publicado), revisão humana, data, visitas e cliques no CTA dos últimos 90 dias.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      const b = await import('@/servicos/blog')
      const desde = somarDias(dataDeHoje(new Date()), -90)
      const [posts, numeros] = await Promise.all([b.postsDaEquipe(sb), b.desempenho(sb, desde)])
      const agora = Date.now()
      return posts.map((p) => ({
        id: p.id, titulo: p.titulo, url: `https://www.gruposrv.com.br/blog/${p.slug}`, categoria: p.categoria?.nome, palavraChave: p.palavraChave,
        situacao: p.status === 'publicado' && p.publicadoEmBruto && Date.parse(p.publicadoEmBruto) > agora ? 'agendado' : p.status, revisado: p.revisado, revisarEm: p.revisarEm,
        publicadoEm: p.publicadoEmBruto, visitas: p.visitas, desempenho90dias: numeros.get(p.id) ?? null, guiaCompleto: p.pilar,
      }))
    },
  }),

  definir({
    nome: 'criar_post_blog',
    descricao: 'Cadastra um artigo do blog como RASCUNHO, com todos os campos do modelo mestre: texto (Markdown, sem "# "), SEO, briefing, CTA, social, capa (textos) e relacionados. Depois use validar_post_blog e enviar o artigo para revisão (publicar_post_blog com revisao=true). Quem aprova a revisão é uma pessoa.',
    escrita: true,
    entrada: CAMPOS_POST_MCP(true),
    executar: async ({ sb }, a) => {
      const b = await import('@/servicos/blog')
      const novo = await b.salvarPost(sb, null, camposDoMcp(a as EntradaPostMcp, null))
      return { id: novo, situacao: 'rascunho', editar: `/editor-blog/${novo}` }
    },
  }),

  definir({
    nome: 'atualizar_post_blog',
    descricao: 'Atualiza campos de um artigo do blog (só os informados mudam). Mesmos campos de criar_post_blog. Não publica.',
    escrita: true,
    entrada: { postId: id('Artigo (de listar_posts_blog)'), ...CAMPOS_POST_MCP(false) },
    executar: async ({ sb }, a) => {
      const b = await import('@/servicos/blog')
      const atual = await b.postDaEquipe(sb, a.postId)
      if (!atual) throw new Error('Artigo não encontrado.')
      await b.salvarPost(sb, a.postId, camposDoMcp(a as EntradaPostMcp, atual))
      const { revalidatePath } = await import('next/cache')
      revalidatePath('/blog', 'layout')
      return { ok: true, editar: `/editor-blog/${a.postId}` }
    },
  }),

  definir({
    nome: 'validar_post_blog',
    descricao: 'Checklist de qualidade do artigo (SEO, conteúdo, conversão, publicação: nota de 0 a 100 e o que bloqueia a publicação) e, se já estiver no ar, a validação técnica da página publicada (status 200, robots, canonical, H1, JSON-LD, og:image, sitemap, links internos), cada item como aprovado ou corrigir.',
    escrita: false,
    entrada: { postId: id('Artigo (de listar_posts_blog)') },
    executar: async ({ sb }, a) => {
      const b = await import('@/servicos/blog')
      const { bloqueiosDePublicacao, SITE } = await import('@/dominio/blog')
      const p = await b.postDaEquipe(sb, a.postId)
      if (!p) throw new Error('Artigo não encontrado.')
      const q = await b.qualidadeDoPost(sb, p)
      const noAr = p.status === 'publicado' && !!p.publicadoEmBruto && Date.parse(p.publicadoEmBruto) <= Date.now()
      const tecnica = noAr ? await (await import('@/servicos/blog-validacao')).validarPublicado(p.slug, p.canonical || `${SITE}/blog/${p.slug}`, p.indexar) : null
      return {
        nota: q.nota, bloqueiosParaPublicar: bloqueiosDePublicacao(q),
        checklist: q.itens.map((i) => ({ grupo: i.grupo, item: i.texto, situacao: i.ok ? 'aprovado' : 'corrigir', bloqueia: !!i.bloqueia })),
        validacaoTecnica: tecnica ?? 'não aplicável (o artigo ainda não está no ar)',
        revisaoHumana: p.revisadoEm ? { aprovadoPor: p.revisadoPor, em: p.revisadoEm } : 'pendente',
      }
    },
  }),

  definir({
    nome: 'publicar_post_blog',
    descricao: 'Envia o artigo para revisão (revisao=true), publica agora, agenda (quando = data e hora futuras, ISO) ou tira do ar (voltarParaRascunho). Publicar e agendar só funcionam depois da revisão humana aprovada na plataforma e sem bloqueios do checklist.',
    escrita: true,
    entrada: { postId: id('Artigo (de listar_posts_blog)'), revisao: z.boolean().optional().describe('Só enviar para revisão'), quando: z.string().datetime({ offset: true }).optional().describe('ISO 8601; vazio = agora'), voltarParaRascunho: z.boolean().optional() },
    executar: async ({ sb }, a) => {
      const b = await import('@/servicos/blog')
      const { bloqueiosDePublicacao } = await import('@/dominio/blog')
      const post = await b.postDaEquipe(sb, a.postId)
      if (!post) throw new Error('Artigo não encontrado.')
      if (a.voltarParaRascunho) await b.definirPublicacao(sb, a.postId, null)
      else if (a.revisao) await b.definirPublicacao(sb, a.postId, 'revisao')
      else {
        const bloqueios = bloqueiosDePublicacao(await b.qualidadeDoPost(sb, post))
        if (bloqueios.length) throw new Error(`Ainda não dá para publicar: ${bloqueios.join('; ')}.`)
        await b.definirPublicacao(sb, a.postId, a.quando ?? new Date().toISOString())
      }
      const { revalidatePath } = await import('next/cache')
      revalidatePath('/blog', 'layout')
      return { ok: true, url: `https://www.gruposrv.com.br/blog/${post.slug}` }
    },
  }),

  definir({
    nome: 'listar_comentarios_redes',
    descricao: 'Comentários do Instagram e do Facebook dos clientes (posts orgânicos ou anúncios), já classificados pelo tom (positivo, neutro, negativo, agressivo), com as respostas. filtro: todos, sem_resposta, alerta (negativos e agressivos sem decisão), respondidos, ocultos. atualizar=true busca os novos na Meta antes (grava no banco: só com token de escrita; prefira atualizar_comentarios_redes).',
    escrita: false,
    entrada: {
      origem: z.enum(['organico', 'anuncio']).describe('Posts orgânicos ou anúncios'),
      clienteId: id('Cliente (de listar_clientes); vazio = todos').optional(),
      filtro: z.enum(['todos', 'sem_resposta', 'alerta', 'respondidos', 'ocultos']).optional(),
      atualizar: z.boolean().optional(),
    },
    executar: async ({ sb, escopo }, a) => {
      if (a.atualizar && escopo !== 'write') throw new Error('atualizar=true grava os comentários novos no banco: precisa de token de escrita (ou chame sem atualizar).')
      const c = await import('@/servicos/comentarios-redes')
      if (a.atualizar) await c.sincronizarComentarios(a.clienteId ? [a.clienteId] : undefined)
      const lista = await c.listarComentarios(sb, { origem: a.origem, clienteId: a.clienteId ?? null, filtro: a.filtro ?? 'todos' })
      if (!lista) throw new Error('Falta a migração dos comentários.')
      return lista.map((x) => ({ plataforma: x.plataforma, id: x.id, cliente: x.clienteNome, autor: x.autor, texto: x.texto, em: x.criadoEm, tom: x.tom, motivo: x.motivo, respondido: !!x.respondidoEm, oculto: x.oculto, resolvido: !!x.resolvidoEm, post: x.postTexto, anuncio: x.anuncioNome || undefined, link: x.postLink, respostas: x.respostas }))
    },
  }),

  definir({
    nome: 'atualizar_comentarios_redes',
    descricao: 'Busca na Meta os comentários novos do Instagram e do Facebook (de um cliente ou de todos), classifica o tom e grava; negativos e agressivos avisam no sino. A rotina já faz isso a cada 15 minutos. Depois, leia com listar_comentarios_redes.',
    escrita: true,
    entrada: { clienteId: id('Cliente (de listar_clientes); vazio = todos').optional() },
    executar: async (_ctx, a) => (await import('@/servicos/comentarios-redes')).sincronizarComentarios(a.clienteId ? [a.clienteId] : undefined),
  }),

  definir({
    nome: 'responder_comentario_rede',
    descricao: 'Publica uma resposta a um comentário do Instagram ou do Facebook, como o perfil/Página do cliente (fica pública). Use o id e a plataforma de listar_comentarios_redes. Tom educado e profissional; nunca discuta nem exponha dados pessoais.',
    escrita: true,
    entrada: { plataforma: z.enum(['instagram', 'facebook']), comentarioId: z.string().regex(/^[0-9_]{1,120}$/), texto: z.string().min(1).max(2000) },
    executar: async ({ sb, userId }, a) => {
      await (await import('@/servicos/comentarios-redes')).responderComentario(sb, userId, a.plataforma, a.comentarioId, a.texto)
      return { ok: true }
    },
  }),

  definir({
    nome: 'ocultar_comentario_rede',
    descricao: 'Oculta (ou mostra de novo, com ocultar=false) um comentário do Instagram ou do Facebook do cliente. Ocultar não apaga: só quem escreveu e os amigos dele continuam vendo.',
    escrita: true,
    entrada: { plataforma: z.enum(['instagram', 'facebook']), comentarioId: z.string().regex(/^[0-9_]{1,120}$/), ocultar: z.boolean() },
    executar: async ({ sb }, a) => {
      await (await import('@/servicos/comentarios-redes')).ocultarComentario(sb, a.plataforma, a.comentarioId, a.ocultar)
      return { ok: true }
    },
  }),

  definir({
    nome: 'performance_cliente',
    descricao: 'Performance mês a mês do cliente (até 12 meses terminando em mes): investido na Meta e no Google, formulários, conversas, conversões do Google, cliques nos links do perfil do Instagram, cliques no link da bio, leads orgânicos (quiz concluído na página da bio), faturamento e vendas lançados, com CPL, ROAS, custo por venda, ticket médio e conversão de cada mês.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe('Último mês (AAAA-MM); padrão o mês atual'), meses: z.number().int().min(1).max(12).optional().describe('Quantos meses; padrão 6') },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const d = await import('@/dominio/performance')
      const p = await import('@/servicos/performance')
      const hoje = dataDeHoje(new Date())
      const google = await (await import('@/servicos/google-agencia')).situacaoGoogle()
      const [h, bio] = await Promise.all([p.historicoDoCliente(sb, cliente, d.mesesAte(d.lerMes(a.mes, hoje), a.meses ?? 6), hoje, google.conectado), p.linkBioDoCliente(sb, cliente.id)])
      const semFaturamento = h.meses.filter((m) => m.faturamento === null && p.investido(m) > 0).map((m) => m.mes)
      const avisos = [
        ...h.erros,
        'formularios = todos os leads da Meta: leadsNaMeta (formulário instantâneo e leads em mensagens) + leadsSite (evento Lead do pixel do site).',
        'investidoMeta é o gasto da CONTA inteira na Meta (todas as campanhas, de qualquer objetivo) e investidoGoogle o da conta do Google Ads.',
        'cpl = custo por lead GERAL (todo o investimento ÷ leads pagos). cplCaptacao = só o investimento das campanhas de captação (sem investidoMetaMarca, as de tráfego/conteúdo) ÷ leads pagos.',
        ...(h.meses.some((m) => m.mes === hoje.slice(0, 7)) ? [`${hoje.slice(0, 7)} está em andamento: o gasto de hoje é parcial, e a Meta e o Google recalculam os últimos dias (cliques inválidos, reprocessamento), então o valor pode subir ou cair alguns reais entre leituras. Mês fechado também pode receber ajuste da plataforma nas semanas seguintes.`] : []),
        ...(semFaturamento.length ? [`Faturamento não lançado em ${semFaturamento.join(', ')}: ROAS fica nulo. Lance com registrar_resultado_mes (ou na aba Performance); o número de vendas é opcional (sem ele, só custo por venda, ticket médio e conversão ficam nulos).`] : []),
        ...(!bio?.slug ? ['O link da bio ainda não foi criado (aba Performance → cliente → Link da bio): cliquesLinkBio fica 0 porque não é medido.'] : h.meses.every((m) => !m.cliquesLinkBio) ? [`Nenhuma visita à página da bio (${urlDaBio(bio.slug)}) no período: confira se esse endereço está na bio do Instagram.`] : []),
        ...(!cliente.metaPaginaId ? ['Sem a Página do Facebook no cadastro: cliquesPerfilInstagram fica nulo.'] : h.meses.some((m) => m.cliquesPerfilInstagram === null) ? ['cliquesPerfilInstagram null = a Meta não entregou a métrica (profile_links_taps) nesse mês; 0 = ninguém tocou nos links do perfil.'] : []),
      ]
      return {
        cliente: cliente.nome,
        avisos,
        meses: h.meses.map((m) => {
          const investidoCaptacao = p.investido(m) - m.investidoMetaMarca
          return { ...m, investido: p.investido(m), investidoCaptacao, leadsPagos: p.leadsPagos(m), ...d.indicadores({ investido: p.investido(m), leadsPagos: p.leadsPagos(m), leadsOrganicos: m.leadsOrganicos, faturamento: m.faturamento, vendas: m.vendas }), cplCaptacao: p.leadsPagos(m) ? investidoCaptacao / p.leadsPagos(m) : null }
        }),
      }
    },
  }),

  definir({
    nome: 'registrar_resultado_mes',
    descricao: 'Lança (ou corrige) o faturamento (R$, obrigatório) e, se houver, o número de vendas (opcional) do cliente num mês. Sem vendas, o ROAS sai normal; custo por venda, ticket médio e conversão ficam em branco. Substitui o que havia no mês.',
    escrita: true,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).describe('AAAA-MM'), faturamento: z.number().min(0).describe('Faturamento do mês em R$ (obrigatório)'), vendas: z.number().int().min(0).nullable().optional().describe('Número de vendas (opcional)'), notas: z.string().max(500).optional() },
    executar: async ({ sb }, a) => {
      await (await import('@/servicos/performance')).salvarResultadoMes(sb, a.clienteId, a.mes, { faturamento: a.faturamento, vendas: a.vendas ?? null, notas: a.notas ?? '' })
      return { ok: true }
    },
  }),

  definir({
    nome: 'panorama_cliente',
    descricao: 'Panorama geral de UM cliente no período, todos os canais juntos (a aba Performance → Resumo): Meta Ads (captação separada de reconhecimento, visitas ao perfil, seguidores pelos anúncios), Google Ads, Instagram orgânico (seguidores orgânicos x pagos, alcance dos posts, cliques no link da bio), Google Meu Negócio (nota, saúde, geogrid, métricas e avaliações novas), link da bio (cliques, visualizações e toques por botão), campanhas do período, destaques e pontos de atenção. Não guarda nada e não gera link (para o relatório do cliente use gerar_relatorio_cliente); Meta e Google ficam separados, nunca somados em leads ou custo por lead.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const p = periodoDaIA(a)
      const { dados, avisos } = await (await import('@/servicos/relatorio-compartilhado')).calcularRelatorio(sb, cliente, p, { mostrarInvestimento: true })
      return { periodo: p, ...dados, avisosInternos: avisos }
    },
  }),

  definir({
    nome: 'link_bio_cliente',
    descricao: 'Relatório do link da bio do cliente no período: endereço da página, cliques no link, visualizações (a página abriu), pessoas distintas por dia, leads orgânicos (quem concluiu o quiz do WhatsApp; uma vez por pessoa por dia), respostas do quiz por pergunta, toques em cada botão (WhatsApp de atendimento e botões extras, inclusive os já removidos que tiveram toque), visitas por origem (bio, story, anuncio), por dia, e os insights e recomendações (botão mais tocado, toques por visita, botões parados). Os robôs não contam. A mesma análise da área Biolytics.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Últimos 7 ou 30 dias até ontem; padrão 7'), de: data('Início de um período escolhido (com ate; substitui dias)').optional(), ate: data('Fim do período escolhido').optional() },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const p = periodoDaIA(a)
      const bio = await (await import('@/servicos/performance')).linkBioDoCliente(sb, cliente.id)
      if (!bio?.slug) throw new Error('Este cliente ainda não tem a página da bio (aba Performance → cliente → Link da bio).')
      const r = await (await import('@/servicos/bio')).resumoDaBio(sb, cliente.id, p.de, p.ate, !!cliente.whatsappAtendimento)
      return { cliente: cliente.nome, periodo: p, endereco: urlDaBio(bio.slug), enderecoStories: urlDaBio(bio.slug, 'story'), enderecoAnuncios: urlDaBio(bio.slug, 'anuncio'), ...r, toquesPorVisualizacao: r.visualizacoes ? Math.round((r.toques / r.visualizacoes) * 100) / 100 : null, taxaDeAbertura: r.cliques ? Math.round((r.visualizacoes / r.cliques) * 1000) / 10 : null, analise: analisarBio(r), avisos: ['cliques = quem tocou no link da bio; visualizacoes = a página chegou a abrir no aparelho (clique sem visualização = desistiu antes); pessoas = distintas por dia, somadas nos dias do período.', 'leadsOrganicos = pessoas que responderam a todo o quiz da página e abriram o WhatsApp (uma por pessoa por dia); quiz.iniciaram = quem tocou no botão do WhatsApp e abriu o quiz; quiz.respostas = o que responderam.', ...(cliente.whatsappAtendimento ? [] : ['O cliente não tem WhatsApp de atendimento: a página não tem o botão do WhatsApp.'])] }
    },
  }),

  definir({
    nome: 'definir_quiz_bio_cliente',
    descricao: 'Define o quiz do WhatsApp da página da bio do cliente (Biolytics): aparência (texto e cores do botão, título e descrição do quiz; omitidos voltam ao padrão) e até 3 perguntas de múltipla escolha, cada uma com 2 a 4 opções de até 40 caracteres (pergunta até 80). Substitui todas as perguntas atuais; lista vazia volta ao quiz padrão. Só admin e gestor. O WhatsApp só abre na página depois de a pessoa responder, e só então conta um lead orgânico.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      perguntas: z.array(z.object({ pergunta: z.string().min(1).max(80), opcoes: z.array(z.string().min(1).max(40)).min(2).max(4) })).max(3),
      textoBotao: z.string().max(40).optional().describe('Texto do botão do WhatsApp (vazio = "Chamar no WhatsApp")'),
      corFundoBotao: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Cor do botão, #rrggbb; informe junto com corLetraBotao'),
      corLetraBotao: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Cor da letra do botão, #rrggbb'),
      titulo: z.string().max(80).optional().describe('Título mostrado no começo do quiz'),
      descricao: z.string().max(200).optional().describe('Descrição mostrada no começo do quiz'),
    },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const svc = await import('@/servicos/bio')
      await svc.salvarAparencia(sb, cliente.id, { botaoTexto: a.textoBotao, botaoFundo: a.corFundoBotao, botaoLetra: a.corLetraBotao, titulo: a.titulo, descricao: a.descricao })
      await svc.salvarPerguntasBio(sb, cliente.id, a.perguntas.map((p) => ({ pergunta: p.pergunta, opcoes: p.opcoes.join('\n') })))
      return { ok: true, perguntas: a.perguntas.length || 'quiz padrão' }
    },
  }),

  definir({
    nome: 'projecao_cliente',
    descricao: 'Projeção dos próximos 3 meses do cliente, a partir da média dos últimos 3 meses fechados com faturamento e vendas lançados (Meta, Google, leads orgânicos): base (investimento, leads, conversão, CPL, CPA = custo por cliente, ticket médio, ROAS) e cinco cenários (manter o ritmo, investir mais, mais leads orgânicos, conversão melhor, tudo junto) com totais de 3 meses e mês a mês, mais insights e recomendações. As melhorias entram aos poucos (1/3, 2/3, 100%) e mais verba rende menos que proporcional. base=null: faltam faturamento e vendas lançados (registrar_resultado_mes).',
    escrita: false,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      investirMaisPct: z.number().min(0).max(300).optional().describe('% a mais de investimento no cenário; padrão 30'),
      organicoMaisPct: z.number().min(0).max(500).optional().describe('% a mais de leads orgânicos; padrão 50'),
      conversaoMelhorPct: z.number().min(0).max(100).optional().describe('% de melhora relativa na conversão; padrão 20'),
    },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const [pj, pr, gg, dom] = await Promise.all([import('@/servicos/performance'), import('@/servicos/projecao'), import('@/servicos/google-agencia'), import('@/dominio/projecao')])
      const hoje = dataDeHoje(new Date())
      const meses = pr.mesesDaBase(hoje)
      const h = await pj.historicoDoCliente(sb, cliente, meses, hoje, (await gg.situacaoGoogle()).conectado)
      const base = dom.baseDaProjecao(h.meses.map(pr.paraBase))
      if (!base) return { cliente: cliente.nome, mesesDaBase: meses, base: null, aviso: 'Lance o faturamento e as vendas de pelo menos um dos meses (registrar_resultado_mes).' }
      const cenarios = dom.projetar(base, { investimento: a.investirMaisPct ?? dom.AJUSTES_PADRAO.investimento, organico: a.organicoMaisPct ?? dom.AJUSTES_PADRAO.organico, conversao: a.conversaoMelhorPct ?? dom.AJUSTES_PADRAO.conversao })
      return { cliente: cliente.nome, mesesDaBase: meses, base, cenarios, analise: dom.analisarProjecao(base, cenarios), erros: h.erros }
    },
  }),

  definir({
    nome: 'estrutura_anuncios_cliente',
    descricao: 'Campanhas da Meta (com os conjuntos e a quantidade de anúncios) e campanhas do Google Ads do cliente, com ids, status, orçamento (reais), gasto e leads do período; mais os pedidos aguardando aprovação e as últimas alterações. Padrão: só as ATIVAS. status=pausados ou todos inclui as pausadas; comGasto=true esconde as sem gasto no período. Para ver os anúncios de uma campanha (ids para adicionar_anuncio_meta, pausar_anuncio, propor_alteracao_anuncio), chame com campanhaId (TEXTO entre aspas). pagina = página de 60 campanhas. Campanha ou conjunto (com orçamento próprio) ligado e sem gasto no período vem com alerta.',
    escrita: false,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      status: z.enum(['ativos', 'pausados', 'todos']).default('ativos'),
      comGasto: z.boolean().default(false).describe('Só campanhas com gasto no período'),
      campanhaId: z.string().regex(/^\d{1,25}$/).optional().describe('Abre uma campanha da Meta com os conjuntos e os anúncios. SEMPRE como texto entre aspas (ids da Meta têm 18 dígitos e perdem precisão como número).'),
      pagina: z.number().int().min(1).max(20).default(1).describe('Página de 60 campanhas'),
      dias: z.union([z.literal(7), z.literal(30)]).optional().describe('Gasto dos últimos 7 ou 30 dias até ontem; padrão 7'),
      de: data('Início de um período escolhido (com ate)').optional(),
      ate: data('Fim do período escolhido').optional(),
    },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const p = periodoDaIA(a)
      const ctl = await import('@/servicos/controle-anuncios')
      const g = await import('@/servicos/google-agencia')
      const { estruturaParaIA, googleParaIA } = await import('@/dominio/controle-anuncios')
      const google = await g.situacaoGoogle()
      const filtro = { status: a.status, comGasto: a.comGasto, campanhaId: a.campanhaId, pagina: a.pagina, periodo: p }
      const [meta, goog, pendentes, ultimas] = await Promise.all([
        cliente.metaContaId ? ctl.estruturaMeta(cliente.metaContaId, p).then((x) => estruturaParaIA(x, filtro)).catch((e: Error) => ({ erro: e.message })) : null,
        !a.campanhaId && cliente.googleAdsId && google.conectado
          ? g.estruturaGoogle(cliente.googleAdsId, p).then((x) => ('erro' in x ? x : googleParaIA(x, filtro)))
          : null,
        ctl.propostasPendentes(sb, cliente.id),
        a.campanhaId ? Promise.resolve([]) : ctl.historico(sb, cliente.id, 10),
      ])
      return { cliente: cliente.nome, periodo: p, meta, google: goog, pedidosPendentes: pendentes.map((x) => ({ id: x.id, plataforma: x.plataforma, nivel: x.nivel, objetoId: x.objetoId, nome: x.nome, acao: x.acao, valorAtual: x.valorAtual, valorNovo: x.valorNovo, motivo: x.motivo, em: x.em })), ultimasAlteracoes: ultimas.map((x) => ({ plataforma: x.plataforma, nome: x.nome, acao: x.acao, antes: x.antes, depois: x.depois, origem: x.origem, por: x.por, em: x.em })) }
    },
  }),

  definir({
    nome: 'listar_criativos_cliente',
    descricao: 'Criativos (imagens e vídeos) que a equipe subiu na biblioteca do cliente (aba Anúncios → Criativos), com id, nome e tipo. Use o id em criar_campanha_meta e adicionar_anuncio_meta.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)') },
    executar: async ({ sb }, a) => (await import('@/servicos/controle-anuncios')).listarCriativos(sb, a.clienteId).then((l) => l.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, criadoEm: c.criadoEm }))),
  }),

  definir({
    nome: 'buscar_locais_meta',
    descricao: 'Procura cidades e estados do Brasil para o público dos anúncios da Meta. Devolve a chave (use em publico.locais) e o tipo (cidade ou estado).',
    escrita: false,
    entrada: { busca: z.string().min(2).max(80).describe('Ex.: Belém, Ananindeua, Pará') },
    executar: async (_ctx, a) => (await import('@/servicos/controle-anuncios')).buscarLocais(a.busca),
  }),

  definir({
    nome: 'buscar_interesses_meta',
    descricao: 'Procura interesses para segmentar o público dos anúncios da Meta (ex.: odontologia, imóveis, academia). Devolve id, nome e tamanho do público.',
    escrita: false,
    entrada: { busca: z.string().min(2).max(80) },
    executar: async (_ctx, a) => (await import('@/servicos/controle-anuncios')).buscarInteresses(a.busca),
  }),

  definir({
    nome: 'listar_formularios_meta',
    descricao: 'Formulários de cadastro (Lead Ads, formulário instantâneo) da Página do cliente, para campanhas de formulário. Lista vazia = a Página não tem formulário instantâneo (o token tem leads_retrieval). Os "formularios" de performance_cliente também contam o evento Lead do pixel do site (leadsSite), então podem existir sem formulário na Página.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)') },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      return (await import('@/servicos/controle-anuncios')).formulariosDoCliente(cliente)
    },
  }),

  definir({
    nome: 'buscar_locais_google',
    descricao: 'Procura cidades, estados e regiões do Brasil para segmentar campanhas do Google Ads. Devolve o recurso (geoTargetConstants/…) para usar em locais.',
    escrita: false,
    entrada: { busca: z.string().min(2).max(80).describe('Ex.: Belém, Pará, Ananindeua') },
    executar: async (_ctx, a) => {
      const r = await (await import('@/servicos/google-agencia')).buscarLocaisGoogle(a.busca)
      if ('erro' in r) throw new Error(r.erro)
      return r
    },
  }),

  definir({
    nome: 'ideias_palavras_google',
    descricao: 'Ideias de palavras-chave do Planejador do Google Ads para o cliente: buscas por mês, concorrência e faixa de lance (R$) no topo da página. Parta de palavras e/ou do site do cliente.',
    escrita: false,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      palavras: z.array(z.string().min(2).max(80)).max(10).default([]),
      url: z.string().url().optional().describe('Site do cliente (opcional)'),
      locais: z.array(z.string().regex(/^geoTargetConstants\/\d+$/)).max(10).default([]).describe('De buscar_locais_google; vazio = Brasil'),
    },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente?.googleAdsId) throw new Error('Cliente sem conta do Google Ads no cadastro.')
      if (!a.palavras.length && !a.url) throw new Error('Informe palavras ou o site.')
      const r = await (await import('@/servicos/google-agencia')).ideiasDePalavras(cliente.googleAdsId, a)
      if ('erro' in r) throw new Error(r.erro)
      return r.slice(0, 50)
    },
  }),

  definir({
    nome: 'criar_campanha_google_pesquisa',
    descricao: 'Cria no Google Ads uma campanha de PESQUISA completa, PAUSADA: orçamento diário, estratégia (cliques = Maximizar cliques, para conta sem conversões; conversoes = Maximizar conversões), locais, idioma português, um grupo com as palavras-chave (ampla, frase ou exata), negativas e um anúncio responsivo (3 a 15 títulos de até 30 caracteres, 2 a 4 descrições de até 90, URL https). Opcionais: cpcMaximo (teto de CPC em cliques), cpaDesejado (em conversoes), sitelinks e telefone (extensão de chamada). Tudo numa transação: se algo falhar, nada é criado. Para ir ao ar, propor_alteracao_anuncio (ativar, plataforma google, nível campanha). Só admin e gestor.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      nome: z.string().min(3).max(120),
      orcamentoDiario: z.number().positive().max(50000).describe('Reais por dia'),
      estrategia: z.enum(['cliques', 'conversoes']),
      locais: z.array(z.string().regex(/^geoTargetConstants\/\d+$/)).max(25).default([]),
      palavras: z.array(z.object({ texto: z.string().min(1).max(80), correspondencia: z.enum(['ampla', 'frase', 'exata']) })).min(1).max(80),
      negativas: z.array(z.string().min(1).max(80)).max(200).optional(),
      titulos: z.array(z.string().min(1).max(30)).min(3).max(15),
      descricoes: z.array(z.string().min(1).max(90)).min(2).max(4),
      url: z.string().url(),
      caminho1: z.string().max(15).optional(),
      caminho2: z.string().max(15).optional(),
      cpcMaximo: z.number().positive().max(1000).optional().describe('Só em estrategia=cliques: teto do CPC em reais'),
      cpaDesejado: z.number().positive().max(100000).optional().describe('Só em estrategia=conversoes: CPA desejado em reais'),
      sitelinks: z.array(z.object({ texto: z.string().min(1).max(25), url: z.string().url(), descricao1: z.string().max(35).optional(), descricao2: z.string().max(35).optional() })).max(8).optional().describe('Extensões de sitelink (até 8)'),
      telefone: z.string().max(20).optional().describe('Extensão de chamada: DDD + número'),
    },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const r = await (await import('@/servicos/controle-anuncios')).criarCampanhaGoogle(sb, { id: userId, papel }, cliente, a)
      return { ...r, status: 'PAUSADA', proximoPasso: 'Revise e use propor_alteracao_anuncio (ativar, plataforma google, nível campanha) para ir ao ar.' }
    },
  }),

  definir({
    nome: 'pausar_anuncio',
    descricao: 'Pausa na hora uma campanha, conjunto ou anúncio da Meta, ou uma campanha do Google Ads (só admin e gestor). Fica no histórico. Ids de estrutura_anuncios_cliente.',
    escrita: true,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), plataforma: z.enum(['meta', 'google']), nivel: z.enum(['campanha', 'conjunto', 'anuncio']), objetoId: z.string().regex(/^\d{1,25}$/) },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      return { ok: true, resultado: await (await import('@/servicos/controle-anuncios')).executarAlteracao(sb, { id: userId, papel }, cliente, { plataforma: a.plataforma, nivel: a.nivel, objetoId: a.objetoId, acao: 'pausar' }, 'ia') }
    },
  }),

  definir({
    nome: 'detalhar_objeto_meta',
    descricao: 'Lê tudo de uma campanha, conjunto ou anúncio da Meta que JÁ FOI SUBIDO (ativo ou pausado): nome, status, objetivo, orçamento (reais), datas, público do conjunto (idades, locais, interesses) e, no anúncio, o criativo com texto, título, descrição e botão. Use antes de editar para ver o texto atual. Ids de estrutura_anuncios_cliente (campanhaId traz os anúncios).',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), nivel: z.enum(['campanha', 'conjunto', 'anuncio']), objetoId: z.string().regex(/^\d{1,25}$/) },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      return (await import('@/servicos/controle-anuncios')).detalharObjetoMeta(cliente, a.nivel, a.objetoId)
    },
  }),

  definir({
    nome: 'editar_objeto_meta',
    descricao: 'Edita na Meta um item que JÁ EXISTE, mesmo ativo (só admin e gestor; fica no histórico). Campanha: nome. Conjunto: nome, idadeMin/idadeMax, fim (AAAA-MM-DD) e posicionamentos. Anúncio: nome e, no criativo, texto (legenda), titulo, descricao, botao (ex.: LEARN_MORE, SIGN_UP, WHATSAPP_MESSAGE) e link — a Meta não edita o criativo: a plataforma cria um novo com a cópia ajustada e liga ao anúncio, que volta para análise. Não edita anúncio que usa publicação existente nem criativo dinâmico/carrossel (só o texto principal). Status e orçamento NÃO mudam aqui: use pausar_anuncio e propor_alteracao_anuncio. Se o item está ATIVO, confirme com a pessoa e envie confirmarAlteracaoEmAtivo=true. Leia o texto atual com detalhar_objeto_meta e mostre o antes e o depois para a pessoa aprovar.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      nivel: z.enum(['campanha', 'conjunto', 'anuncio']),
      objetoId: z.string().regex(/^\d{1,25}$/),
      nome: z.string().min(1).max(200).optional(),
      texto: z.string().min(1).max(2200).optional().describe('Texto principal (legenda) do anúncio'),
      titulo: z.string().max(80).optional(),
      descricao: z.string().max(120).optional(),
      botao: z.string().regex(/^[A-Z_]{3,40}$/).optional(),
      link: z.string().url().optional(),
      idadeMin: z.number().int().min(13).max(65).optional(),
      idadeMax: z.number().int().min(13).max(65).optional(),
      fim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Data de fim do conjunto'),
      posicionamentos: POSICIONAMENTOS.optional().describe('Só no conjunto: troca onde o anúncio aparece, mantendo locais, idades e interesses'),
      confirmarAlteracaoEmAtivo: z.boolean().optional().describe('true só depois de a pessoa confirmar a edição de um item ativo'),
    },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const { clienteId: _c, nivel, objetoId, confirmarAlteracaoEmAtivo, ...edicao } = a
      void _c
      return { ok: true, ...(await (await import('@/servicos/controle-anuncios')).editarObjetoMeta(sb, { id: userId, papel }, cliente, { nivel, objetoId, edicao, confirmarEmAtivo: confirmarAlteracaoEmAtivo })) }
    },
  }),

  definir({
    nome: 'propor_alteracao_anuncio',
    descricao: 'Pede para ATIVAR ou MUDAR O ORÇAMENTO (em reais; diário, ou total se o item usar orçamento total) de uma campanha, conjunto ou anúncio (Meta) ou campanha (Google Ads). Não executa: cria um pedido que admin ou gestor aprova na aba Anúncios. Explique o motivo com números.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      plataforma: z.enum(['meta', 'google']),
      nivel: z.enum(['campanha', 'conjunto', 'anuncio']),
      objetoId: z.string().regex(/^\d{1,25}$/),
      acao: z.enum(['ativar', 'orcamento']),
      valor: z.number().positive().max(50000).optional().describe('Novo orçamento em reais (obrigatório para orcamento)'),
      motivo: z.string().min(5).max(500),
    },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (a.acao === 'orcamento' && !a.valor) throw new Error('Informe o valor do novo orçamento.')
      const id = await (await import('@/servicos/controle-anuncios')).proporAlteracao(sb, cliente, { plataforma: a.plataforma, nivel: a.nivel, objetoId: a.objetoId, acao: a.acao, valor: a.valor, motivo: a.motivo })
      return { ok: true, pedidoId: id, aviso: 'Pedido criado. Admin ou gestor aprova na aba Anúncios da plataforma.' }
    },
  }),

  definir({
    nome: 'listar_publicos_salvos_meta',
    descricao: 'Públicos salvos da conta de anúncios do cliente na Meta (id, nome e a segmentação de cada um). Use o id em publicoSalvoId de criar_campanha_meta.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)') },
    executar: async ({ sb }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      return (await import('@/servicos/controle-anuncios')).listarPublicosSalvos(cliente)
    },
  }),

  definir({
    nome: 'criar_campanha_meta',
    descricao: 'Cria na Meta uma campanha completa, PAUSADA: campanha + conjunto (orçamento diário e público) + um anúncio por criativo. modo: whatsapp (conversas no WhatsApp ligado à Página), direct (conversas no Direct do Instagram), formulario (cadastro na Meta; precisa de formularioId), site (cliques para o link) ou perfil_instagram (papel MARCA: tráfego para o perfil do Instagram do cliente, otimizado para visitas ao perfil). Idade mínima maior que a máxima é recusada. Público salvo: publicoSalvoId (de listar_publicos_salvos_meta) usa a segmentação como está. campanhaId cria o conjunto numa campanha que já existe. Cidade sem raioKm vai só com a chave. posicionamentos (opcional): escolhe plataformas e posições (feed, stories, reels…). Um conjunto (publico + anuncios) ou vários (conjuntos, até 10); orçamento por conjunto (ABO, padrão) ou na campanha (cbo=true). Criativos: ids de listar_criativos_cliente. Público: locais de buscar_locais_meta (vazio = Brasil), interesses de buscar_interesses_meta. Para ir ao ar, use propor_alteracao_anuncio (ativar) na campanha e no conjunto. Só admin e gestor.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      nome: z.string().min(3).max(120),
      modo: z.enum(['whatsapp', 'direct', 'formulario', 'site', 'perfil_instagram']).describe('perfil_instagram = MARCA: tráfego para o perfil do Instagram (visitas e seguidores)'),
      orcamentoDiario: z.number().positive().max(50000).describe('Reais por dia'),
      inicio: data('Início').optional(),
      fim: data('Fim (opcional)').optional(),
      cbo: z.boolean().optional().describe('true = orçamento na CAMPANHA (CBO: a Meta divide entre os conjuntos); sem isso, cada conjunto tem o seu (ABO)'),
      publico: PUBLICO_META.optional().describe('Um conjunto só (formato simples). Para vários públicos, use conjuntos'),
      publicoSalvoId: z.string().regex(/^\d{1,25}$/).optional().describe('Formato simples: id de listar_publicos_salvos_meta; usa a segmentação salva exatamente como está (não envie publico)'),
      campanhaId: z.string().regex(/^\d{1,25}$/).optional().describe('Cria o(s) conjunto(s) DENTRO desta campanha que já existe (ex.: uma campanha vazia que sobrou), em vez de criar outra. O objetivo precisa bater com o modo; o orçamento segue a campanha (CBO se ela tiver orçamento)'),
      posicionamentos: POSICIONAMENTOS.optional().describe('Formato simples: posicionamentos do conjunto único (nos vários conjuntos, vai dentro de cada um)'),
      anuncios: z.array(ANUNCIO_META).min(1).max(10).optional().describe('Anúncios do conjunto único (formato simples)'),
      conjuntos: z.array(z.object({
        nome: z.string().max(120).optional(),
        publico: PUBLICO_META.optional(),
        orcamentoDiario: z.number().positive().max(50000).optional().describe('Só em ABO: reais por dia deste conjunto (sem ele, usa o orcamentoDiario geral)'),
        posicionamentos: POSICIONAMENTOS.optional(),
        publicoSalvoId: z.string().regex(/^\d{1,25}$/).optional().describe('Id de listar_publicos_salvos_meta (no lugar de publico)'),
        anuncios: z.array(ANUNCIO_META).min(1).max(10),
      })).min(1).max(10).optional().describe('Vários conjuntos (públicos), cada um com os seus anúncios'),
      link: z.string().url().optional().describe('Obrigatório no modo site'),
      formularioId: z.string().regex(/^\d{1,25}$/).optional().describe('Obrigatório no modo formulario'),
    },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (!a.conjuntos?.length && !((a.publico || a.publicoSalvoId) && a.anuncios?.length)) throw new Error('Informe conjuntos, ou publico (ou publicoSalvoId) + anuncios para um conjunto só.')
      const r = await (await import('@/servicos/controle-anuncios')).criarCampanhaMeta(sb, { id: userId, papel }, cliente, a)
      return { ...r, status: 'PAUSADA', proximoPasso: 'Revise no Gerenciador de Anúncios se quiser e use propor_alteracao_anuncio (ativar) na campanha e nos conjuntos.' }
    },
  }),

  definir({
    nome: 'adicionar_anuncio_meta',
    descricao: 'Sobe um criativo da biblioteca como anúncio novo, PAUSADO, num conjunto que já existe (o destino segue o do conjunto: WhatsApp, Direct, formulário ou site). Para ir ao ar, proponha ativar o anúncio. Só admin e gestor.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      conjuntoId: z.string().regex(/^\d{1,25}$/),
      criativoId: id('Criativo da biblioteca'),
      nome: z.string().max(80).optional(),
      texto: z.string().min(1).max(2200),
      titulo: z.string().max(80).optional(),
      descricao: z.string().max(120).optional(),
      botao: z.string().regex(/^[A-Z_]{3,40}$/).optional(),
      link: z.string().url().optional().describe('Para conjuntos de site'),
      formularioId: z.string().regex(/^\d{1,25}$/).optional().describe('Para conjuntos de formulário'),
    },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const anuncio = { criativoId: a.criativoId, nome: a.nome, texto: a.texto, titulo: a.titulo, descricao: a.descricao, botao: a.botao }
      const id = await (await import('@/servicos/controle-anuncios')).adicionarAnuncioMeta(sb, { id: userId, papel }, cliente, { conjuntoId: a.conjuntoId, link: a.link, formularioId: a.formularioId, anuncio })
      return { ok: true, anuncioId: id, status: 'PAUSADO' }
    },
  }),

  definir({
    nome: 'posts_publicados',
    descricao: 'Posts publicados no Instagram pela plataforma (os 60 mais recentes), com as métricas atuais (visualizações, alcance, interações, salvamentos, compartilhamentos) e a nota da análise, se já houver. Use o id em insight_post e analisar_post.',
    escrita: false,
    entrada: { clienteId: id('Cliente (de listar_clientes); vazio = todos').optional() },
    executar: async ({ sb }, a) => {
      const ip = await import('@/servicos/insights-post')
      const todos = (await conteudoSvc.listarAgendamentos(sb)).filter((p) => p.status === 'publicado' && p.igMediaId && (!a.clienteId || p.cliente?.id === a.clienteId))
      const posts = todos.sort((x, y) => (y.publicadoEm ?? '').localeCompare(x.publicadoEm ?? '')).slice(0, 60)
      const [m, notas] = await Promise.all([ip.metricasDosPosts(posts.map((p) => ({ igId: p.igMediaId!, formato: p.formato }))), ip.notasDosPosts(sb, posts.map((p) => p.id))])
      return posts.map((p) => ({ id: p.id, titulo: p.titulo, cliente: p.cliente?.nome, formato: p.formato, publicadoEm: p.publicadoEm, link: p.igLink, metricas: m.get(p.igMediaId!) ?? null, nota: notas.get(p.id) ?? null }))
    },
  }),

  definir({
    nome: 'insight_post',
    descricao: 'Métricas atuais de um post publicado, a comparação com a mediana dos posts dos últimos 90 dias do perfil (nota bom, mediano ou ruim, com os motivos) e a última análise da IA (o que deu certo, o que não deu, replicar, evitar).',
    escrita: false,
    entrada: { postId: id('Post (id de posts_publicados)') },
    executar: async ({ sb }, a) => (await import('@/servicos/insights-post')).insightDoPost(sb, a.postId),
  }),

  definir({
    nome: 'analisar_post',
    descricao: 'Faz a IA (Gemini) assistir o vídeo ou a imagem do post publicado, cruzar com as métricas e a média do perfil, e guardar a análise: tipo de conteúdo, resumo, o que deu certo, o que não deu, o que replicar e o que evitar. Leva até 1 ou 2 minutos em vídeos.',
    escrita: true,
    entrada: { postId: id('Post (id de posts_publicados)') },
    executar: async ({ sb }, a) => (await import('@/servicos/insights-post')).analisarPost(sb, a.postId),
  }),

  definir({
    nome: 'gmn_buscar_lugares',
    descricao: 'Procura negócios no Google pelo texto (ex.: "Aurum Joalheria Belém" para achar o lugar de um cliente, ou "clínica odontológica em Belém" para prospectar). Devolve id do lugar, nome, endereço, categoria, nota, avaliações, telefone e site.',
    escrita: false,
    entrada: { busca: z.string().min(3).max(120) },
    executar: async (_ctx, a) => (await import('@/servicos/places')).buscarLugares(a.busca),
  }),

  definir({
    nome: 'definir_lugar_google_cliente',
    descricao: 'Liga o lugar do Google (id de gmn_buscar_lugares) ao cliente; null desliga. É o que habilita a aba GMN, o geogrid e o card de avaliação desse cliente.',
    escrita: true,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), placeId: z.string().regex(/^[A-Za-z0-9_-]{10,300}$/).nullable() },
    executar: async ({ sb }, a) => {
      await (await import('@/servicos/places')).definirLugarDoCliente(sb, a.clienteId, a.placeId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'gmn_cliente',
    descricao: 'Perfil do cliente no Google (dados públicos): nome, nota, avaliações, categoria, contato, horário, avaliações em destaque, a análise de saúde (nota de 0 a 100 e cada item como bom/atencao/ruim, comparando com os concorrentes do último geogrid), a evolução diária de nota e avaliações e o link que abre a tela de avaliar.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)') },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      if (!cliente.googlePlaceId) throw new Error('O cliente não tem o lugar do Google ligado: use gmn_buscar_lugares e definir_lugar_google_cliente.')
      const p = await import('@/servicos/places')
      const { linkAvaliacao } = await import('@/dominio/gmn')
      const [s, evolucao] = await Promise.all([p.saudeDoCliente(sb, cliente.googlePlaceId, dataDeHoje(new Date()), cliente.id), p.evolucaoDoPerfil(sb, cliente.id)])
      const versus = await p.comparativoDoCliente(sb, cliente, cliente.googlePlaceId, s.detalhes.perfil, s.nota, dataDeHoje(new Date())).catch(() => null)
      const { telefoneDivergente } = await import('@/dominio/gmn')
      const divergente = telefoneDivergente(s.detalhes.telefone, [cliente.whatsapp, cliente.whatsappAtendimento])
      return { cliente: cliente.nome, avisos: divergente ? [divergente] : [], comparativoConcorrentes: versus, perfil: p.detalhesParaIA(s.detalhes), saude: { nota: s.nota, itens: s.itens.map((i) => ({ titulo: i.titulo, tom: i.tom, detalhe: i.detalhe })) }, evolucao, linkAvaliacao: linkAvaliacao(cliente.googlePlaceId) }
    },
  }),

  definir({
    nome: 'gmn_geogrid',
    descricao: 'Roda o geogrid: busca a palavra-chave em cada ponto de uma grade (3x3 a 9x9) ao redor do endereço do cliente e guarda a posição dele em cada ponto (até 60; null = fora). Devolve posição média, % no top 3, % em que aparece e os concorrentes mais frequentes. Sem custo no Google (busca só por ids). Pode levar até 1 ou 2 minutos em 9x9.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      palavra: z.string().min(2).max(80).describe('Como o cliente busca: ex.: joalheria, dentista perto de mim'),
      grade: z.union([z.literal(3), z.literal(5), z.literal(7), z.literal(9)]).default(5),
      raioKm: z.number().positive().max(50).default(3).describe('Do endereço até a borda da grade'),
    },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente?.googlePlaceId) throw new Error('O cliente não tem o lugar do Google ligado.')
      const p = await import('@/servicos/places')
      const { concorrentesDaGrade } = await import('@/dominio/gmn')
      const v = await p.rodarGeogrid(sb, cliente, cliente.googlePlaceId, a.palavra, a.grade, a.raioKm)
      const top = concorrentesDaGrade(v.pontos, cliente.googlePlaceId, 5)
      const nomes = await p.resumoDosLugares(sb, top.map((t) => t.id))
      const lider = (await import('@/dominio/gmn')).liderDaGrade(v.pontos, cliente.googlePlaceId)
      const nomeLider = lider ? (await p.resumoDosLugares(sb, [lider.id])).get(lider.id)?.nome ?? lider.id : null
      return { varreduraId: v.id, palavra: v.palavra, metricas: { ...v.metricas, primeiroLugarPct: (await import('@/dominio/gmn')).pctPrimeiro(v.pontos) }, lider: lider ? { nome: nomeLider, pctDosPontosEm1: lider.pct } : null, concorrentes: top.map((t) => ({ nome: nomes.get(t.id)?.nome ?? t.id, nota: nomes.get(t.id)?.nota ?? null, avaliacoes: nomes.get(t.id)?.avaliacoes ?? null, vezesNoTop3: t.vezes })), pontos: v.pontos.map((x) => ({ lat: Math.round(x.lat * 1e5) / 1e5, lng: Math.round(x.lng * 1e5) / 1e5, posicao: x.posicao })) }
    },
  }),

  definir({
    nome: 'gmn_acompanhar',
    descricao: 'Liga (ligado=true) ou desliga o geogrid automático de uma palavra-chave do cliente: toda segunda-feira a plataforma roda a varredura e avisa admin e gestor no sino se a posição média piorar 1+ ou o top 3 cair 10+ pontos.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente (id de listar_clientes)'),
      palavra: z.string().min(2).max(80),
      grade: z.union([z.literal(3), z.literal(5), z.literal(7), z.literal(9)]).default(5),
      raioKm: z.number().positive().max(50).default(3),
      ligado: z.boolean().default(true),
    },
    executar: async ({ sb }, a) => {
      const p = await import('@/servicos/places')
      await p.definirMonitor(sb, a.clienteId, { palavra: a.palavra, grade: a.grade, raioKm: a.raioKm }, a.ligado)
      return { ok: true, acompanhadas: await p.monitoresDoCliente(sb, a.clienteId) }
    },
  }),

  definir({
    nome: 'gmn_varreduras',
    descricao: 'Varreduras do geogrid do cliente (mais recentes primeiro): palavra, grade, raio, data e métricas. Com varreduraId, traz também a posição em cada ponto e os concorrentes do top 3.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), varreduraId: id('Uma varredura para detalhar').optional() },
    executar: async ({ sb }, a) => {
      const p = await import('@/servicos/places')
      const lista = await p.varreduras(sb, a.clienteId)
      if (!a.varreduraId) return lista.map((v) => ({ id: v.id, palavra: v.palavra, grade: v.grade, raioKm: v.raioKm, em: v.em, metricas: v.metricas }))
      const v = lista.find((x) => x.id === a.varreduraId)
      if (!v) throw new Error('Varredura não encontrada.')
      const cliente = await buscarCliente(sb, a.clienteId)
      const { concorrentesDaGrade } = await import('@/dominio/gmn')
      const top = concorrentesDaGrade(v.pontos, cliente?.googlePlaceId ?? '', 5)
      const nomes = await p.resumoDosLugares(sb, top.map((t) => t.id))
      const g = await import('@/dominio/gmn')
      const lider = g.liderDaGrade(v.pontos, cliente?.googlePlaceId ?? '')
      const nomeLider = lider ? (await p.resumoDosLugares(sb, [lider.id])).get(lider.id)?.nome ?? lider.id : null
      return { ...v, metricas: { ...v.metricas, primeiroLugarPct: g.pctPrimeiro(v.pontos) }, lider: lider ? { nome: nomeLider, pctDosPontosEm1: lider.pct } : null, pontos: v.pontos.map((x) => ({ lat: Math.round(x.lat * 1e5) / 1e5, lng: Math.round(x.lng * 1e5) / 1e5, posicao: x.posicao })), concorrentes: top.map((t) => ({ nome: nomes.get(t.id)?.nome ?? t.id, nota: nomes.get(t.id)?.nota ?? null, avaliacoes: nomes.get(t.id)?.avaliacoes ?? null, vezesNoTop3: t.vezes })) }
    },
  }),

  definir({
    nome: 'gmn_analisar_lugar',
    descricao: 'Pré-análise de QUALQUER negócio no Google (id de gmn_buscar_lugares): perfil público, nota de saúde de 0 a 100 com os itens, e um texto pronto de abordagem comercial com os pontos fracos.',
    escrita: false,
    entrada: { placeId: z.string().regex(/^[A-Za-z0-9_-]{10,300}$/) },
    executar: async ({ sb }, a) => {
      const p = await import('@/servicos/places')
      const { analisarSaude, textoProposta } = await import('@/dominio/gmn')
      const d = await p.detalhesDoLugar(sb, a.placeId)
      const s = analisarSaude(d.perfil, dataDeHoje(new Date()))
      return { perfil: p.detalhesParaIA(d), saude: { nota: s.nota, itens: s.itens.map((i) => ({ titulo: i.titulo, tom: i.tom, detalhe: i.detalhe })) }, textoAbordagem: textoProposta(d.nome, s) }
    },
  }),

  definir({
    nome: 'gerar_relatorio_cliente',
    descricao: 'Gera o relatório do período para mandar AO CLIENTE: um link público (sem login) com o resultado do mês inteiro e o mês a mês de 12 meses (o mesmo da aba Performance: investimento da Meta, do Google e total, leads pagos e orgânicos, CPL, faturamento e vendas lançados, ROAS, custo por venda, ticket médio e conversão; sem investimento visível, saem também CPL, ROAS e custo por venda), anúncios (investimento opcional, leads, custo por lead, cliques), Instagram (seguidores, alcance, interações, melhor post), Google (nota, avaliações, saúde do perfil e o mapa do último geogrid) e os destaques; devolve o link, o texto pronto do WhatsApp e o link wa.me para o número do cliente (null sem WhatsApp no cadastro; aí vem o do telefone, se houver, para confirmar). avisosInternos traz o que a equipe precisa saber e o cliente não vê: cadastro incompleto, Meu Negócio não ligado, campanhas ativas sem entrega, pausadas com gasto e conversões do Google sem valor. No dia 1 a plataforma já gera o do mês anterior sozinha.',
    escrita: true,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), de: data('Início'), ate: data('Fim'), mostrarInvestimento: z.boolean().default(true) },
    executar: async ({ sb }, a) => {
      if (a.ate < a.de) throw new Error('O fim precisa ser depois do início.')
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const r = await (await import('@/servicos/relatorio-compartilhado')).gerarRelatorio(sb, cliente, { de: a.de, ate: a.ate }, { mostrarInvestimento: a.mostrarInvestimento })
      return { url: r.url, textoWhatsapp: r.texto, linkWhatsapp: r.whatsapp, avisosInternos: r.avisos, resumo: { ...r.dados, avisosInternos: undefined } }
    },
  }),

  definir({
    nome: 'listar_relatorios_cliente',
    descricao: 'Lista os relatórios já gerados de um cliente, com id, URL, período, versão do cálculo, data de geração e se está desatualizado ou revogado.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), limite: z.number().int().min(1).max(50).default(20) },
    executar: async ({ sb }, a) => {
      const cliente = await buscarCliente(sb, a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const lista = await (await import('@/servicos/relatorio-compartilhado')).relatoriosDoCliente(sb, cliente, a.limite)
      return lista.map((r) => ({ id: r.id, url: r.url, de: r.de, ate: r.ate, versao: r.versao, geradoEm: r.em, automatico: r.automatico, desatualizado: r.desatualizado, revogado: r.revogado }))
    },
  }),

  definir({
    nome: 'revogar_relatorio_cliente',
    descricao: 'Revoga um relatório incorreto pelo id ou URL pública. O link deixa de mostrar os números e passa a informar que foi substituído. Só admin e gestor.',
    escrita: true,
    entrada: { id: id('Id de listar_relatorios_cliente').optional(), url: z.string().url().max(500).optional() },
    executar: async ({ sb, papel, userId }, a) => {
      if (papel !== 'admin' && papel !== 'gestor') throw new Error('Só admin e gestor revogam relatórios.')
      if (!!a.id === !!a.url) throw new Error('Informe somente id ou url.')
      await (await import('@/servicos/relatorio-compartilhado')).revogarRelatorio(sb, a.id ?? a.url!, userId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'relatorio_clientes_trabalhados',
    descricao: 'Ranking de em quais clientes a pessoa conectada trabalhou (botão "trabalhei hoje" da galeria) nos últimos 7, 14 ou 30 dias: dias trabalhados por cliente, último dia, saudável (≥ 2 dias por semana) ou precisando de atenção, e quantos clientes por dia.',
    escrita: false,
    entrada: { dias: z.union([z.literal(7), z.literal(14), z.literal(30)]).optional().describe('Período em dias; padrão 7') },
    executar: async ({ sb }, a) => {
      const dias = diasDoPeriodo(dataDeHoje(new Date()), a.dias ?? 7)
      const [clientes, marcas] = await Promise.all([listarClientes(sb), marcasDeTrabalhoDesde(sb, dias[0])])
      const r = rankingDeTrabalho(clientes.filter((c) => !c.interno && c.status !== 'encerrado'), marcas, dias)
      return { de: dias[0], ate: dias.at(-1), minimoSaudavel: r.minimo, ranking: r.ranking.map(({ id, nome, dias, ultimo, saudavel }) => ({ id, nome, dias, ultimo, saudavel })), porDia: r.porDia }
    },
  }),

  definir({
    nome: 'listar_equipe',
    descricao: 'Pessoas ativas da equipe (para escolher responsáveis).',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => listarEquipe(sb).then((p) => p.map((x) => ({ id: x.id, nome: x.nome }))),
  }),

  definir({
    nome: 'listar_campos_da_lista',
    descricao: 'Status (com ids) e campos personalizados de uma lista.',
    escrita: false,
    entrada: { listaId: id('Id da lista') },
    executar: async ({ sb }, { listaId }) => {
      const lista = await buscarLista(sb, listaId)
      if (!lista) throw new Error('Lista não encontrada ou sem acesso.')
      const definicoes = await campos.listarCamposDaLista(sb, listaId)
      return {
        lista: { id: lista.id, nome: lista.nome, espacoId: lista.espaco.id, cliente: lista.cliente.nome },
        status: lista.status.map((s) => ({ id: s.id, nome: s.nome, categoria: s.categoria })),
        campos: definicoes.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, opcoes: c.configuracao.options ?? null })),
      }
    },
  }),

  definir({
    nome: 'listar_tarefas',
    descricao: 'Tarefas e subtarefas de uma lista (paiId preenchido = subtarefa).',
    escrita: false,
    entrada: { listaId: id('Id da lista') },
    executar: async ({ sb }, { listaId }) =>
      (await tarefas.listarTarefas(sb, { listaId }, lerFiltros({}), dataDeHoje(new Date()))).map((t) => ({
        id: t.id,
        titulo: t.titulo,
        paiId: t.paiId,
        statusId: t.statusId,
        prioridade: t.prioridade,
        prazo: t.prazo,
        horario: t.horario ?? null,
        concluida: !!t.concluidaEm,
        responsaveis: t.responsaveis.map((r) => r.nome),
      })),
  }),

  definir({
    nome: 'buscar_tarefa',
    descricao: 'Detalhes de uma tarefa: descrição em texto, campos personalizados com valores e subtarefas.',
    escrita: false,
    entrada: { tarefaId: id('Id da tarefa') },
    executar: async ({ sb }, { tarefaId }) => {
      const t = await tarefas.buscarTarefa(sb, tarefaId)
      if (!t) throw new Error('Tarefa não encontrada ou sem acesso.')
      const definicoes = await campos.listarCamposDaTarefa(sb, tarefaId, t.lista.id)
      return {
        id: t.id,
        titulo: t.titulo,
        descricao: descricaoParaTexto(t.descricao),
        statusId: t.statusId,
        prioridade: t.prioridade,
        prazo: t.prazo,
        horario: t.horario ?? null,
        lista: { id: t.lista.id, nome: t.lista.nome },
        pai: t.pai,
        responsaveis: t.responsaveis.map((r) => ({ id: r.id, nome: r.nome })),
        campos: definicoes.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, valor: c.valor ?? null })),
        subtarefas: t.subtarefas.map((s) => ({ id: s.id, titulo: s.titulo })),
      }
    },
  }),

  definir({
    nome: 'criar_pasta',
    descricao: 'Cria uma pasta dentro de um espaço (ou solta na raiz, com espacoId vazio). Exige ser gestor do espaço.',
    escrita: true,
    entrada: { espacoId: id('Id do espaço').nullable().optional(), nome: z.string().min(1).max(80) },
    executar: async ({ sb }, a) => ({ pastaId: await estrutura.criarPasta(sb, a.espacoId ?? null, a.nome.trim()) }),
  }),

  definir({
    nome: 'criar_lista',
    descricao: 'Cria uma lista (já vem com os status padrão). Cliente é opcional. Exige ser gestor do espaço. mes opcional no formato AAAA-MM-01.',
    escrita: true,
    entrada: {
      espacoId: id('Id do espaço').nullable().optional(),
      pastaId: id('Id da pasta').nullable().optional(),
      clienteId: id('Id do cliente padrão das tarefas (opcional)').nullable().optional(),
      nome: z.string().min(1).max(80),
      mes: z.string().regex(/^\d{4}-\d{2}-01$/).nullable().optional(),
    },
    executar: async ({ sb }, a) => ({
      listaId: await estrutura.criarLista(sb, { espacoId: a.espacoId ?? null, pastaId: a.pastaId ?? null, clienteId: a.clienteId ?? null, nome: a.nome.trim(), mes: a.mes ?? null }),
    }),
  }),

  definir({
    nome: 'criar_status',
    descricao: 'Adiciona um status a uma lista. Exige ser gestor do espaço.',
    escrita: true,
    entrada: { listaId: id('Id da lista'), nome: z.string().min(1).max(40), categoria: z.enum(STATUS_CATEGORIAS), cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() },
    executar: async ({ sb }, a) => {
      await status.criarStatus(sb, a.listaId, a.nome.trim(), a.cor ?? '#87909e', a.categoria)
      return { ok: true }
    },
  }),

  definir({
    nome: 'criar_campo',
    descricao: 'Cria um campo personalizado no espaço da lista e já o liga à lista. Para lista suspensa e rótulos, informe opcoes (ou configuracao.optionColors para colorir). cor (#RRGGBB) e icone são opcionais. Exige ser gestor do espaço.',
    escrita: true,
    entrada: {
      listaId: id('Id da lista que receberá o campo'),
      nome: z.string().min(1).max(60),
      tipo: z.enum([...TIPOS_CAMPO] as [TipoCampoPersonalizado, ...TipoCampoPersonalizado[]]),
      opcoes: z.array(z.string().min(1)).max(100).optional(),
      cor: z.string().optional(),
      icone: z.string().optional(),
      configuracao: configCampo.optional(),
    },
    executar: async ({ sb, userId }, a) => {
      const lista = await buscarLista(sb, a.listaId)
      if (!lista) throw new Error('Lista não encontrada ou sem acesso.')
      const conferida = a.tipo === 'formula' ? await conferirConfigFormula(sb, a.configuracao) : a.configuracao
      const configuracao = { ...conferida, ...(a.opcoes ? { options: a.opcoes } : {}) }
      const campoId = await campos.criarCampo(sb, { espacoId: lista.espaco.id, listaId: a.listaId, nome: a.nome, tipo: a.tipo, configuracao, cor: a.cor ?? '#70262d', icone: a.icone ?? 'type', criadoPor: userId })
      return { campoId }
    },
  }),

  definir({
    nome: 'listar_formularios',
    descricao: 'Formulários públicos da plataforma (não os Lead Ads da Meta), com campos na ordem de exibição, token do link /f/{token}, status, destino e urlPublica (quando usa Biolytics). Inclui listas e campos disponíveis, clientes e responsáveis para montar o formulário. Só admin.',
    escrita: false,
    entrada: {},
    executar: async ({ sb, papel }) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      return formularios.dadosFormularios(sb)
    },
  }),

  definir({
    nome: 'salvar_formulario',
    descricao: 'Cria um formulário público ou edita um existente (formularioId). Envie a configuração completa; campos é a lista ordenada de perguntas, cada uma com key, label e required. title é sempre obrigatório. Até 40 perguntas; nomes editáveis até 120 caracteres. Perguntas próprias usam key q_<uuid> e tipo de pergunta. configuracao define modo conversa/pagina, cores, boas-vindas, encerramento, pontuação, captura de UTMs e deduplicação. Para o botão final no WhatsApp use configuracao.destinoFinal=whatsapp, whatsappFinal (DDI ou DDD brasileiro), protocoloFinal (opcional, ex. Meta Ads) e botaoFinal (rótulo opcional). Após salvar a resposta, abre mensagem formatada com as respostas visíveis, origem e protocolo no rodapé; a pessoa confirma o envio no WhatsApp. configuracao.usarDominioBiolytics=true usa biolytics.com.br/<cliente>/f/<token>; exige clienteId explícito com página Biolytics criada. Rastreamento: metaPixelId, metaApiToken (API de Conversões), metaCodigoTeste, googleTagId e googleRotuloConversao. condicao mostra a pergunta só conforme uma resposta anterior. midias (até 6 por pergunta) traz depoimento {texto,autor,foto}, imagem {url,legenda}, carrossel {urls 2 a 10} e video {url do YouTube, Vimeo ou .mp4}, cada um com posicao acima|abaixo; todas as URLs em HTTPS. configuracao.barraProgresso, logoPosicao (esquerda|centro) e rodape controlam barra, logotipo e texto final. Recursos opcionais, todos desligados por padrão (omita para um formulário simples): configuracao.layout=dividido com painelPosicao/painelImagem/painelTitulo/painelTexto/painelLogos (URLs HTTPS, até 8); configuracao.depoimentos [{texto,autor,foto}] em rodízio, um por etapa; configuracao.salvarPorEtapa=true guarda respostas parciais (leads incompletos) e mensagemRecuperacao ({nome}); configuracao.pontosQualificado (pontuação mínima) e eventosFunil=true disparam FormStart/QualifiedLead; configuracao.regrasDestino [{campo:pontos ou chave da pergunta, operador:igual|diferente|contem|maiorIgual|menorIgual, valor (alternativas com |), destino:link|whatsapp, link, whatsapp, titulo, texto}] define o encerramento condicional (a primeira que bater vale); em perguntas, telefoneAvancado=true (tipo phone) liga país, máscara e validação, e {nome} ou {Rótulo de outra pergunta} no texto repete respostas anteriores. publicar=false guarda rascunho sem alterar a versão pública. Campos personalizados precisam pertencer à lista. Cliente null usa o padrão da lista; landing null desvincula. Cada landing tem um único formulário. Só admin.',
    escrita: true,
    entrada: { formularioId: id('Formulário existente; omita para criar').optional(), publicar: z.boolean().default(true).describe('false salva só o rascunho; true publica'), ...EntradaFormularioSchema.shape },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      return { id: await formularios.salvarFormulario(sb, a.formularioId ?? null, EntradaFormularioSchema.parse(a), a.publicar) }
    },
  }),

  definir({
    nome: 'publicar_formulario',
    descricao: 'Publica o último rascunho salvo do formulário, liberando o link público. Só admin. Confira antes com listar_formularios.',
    escrita: true,
    entrada: { formularioId: id('Formulário com rascunho') },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      await formularios.publicarRascunhoFormulario(sb, a.formularioId)
      return { ok: true }
    },
  }),
  definir({
    nome: 'duplicar_formulario',
    descricao: 'Copia a configuração e as perguntas para um novo formulário em rascunho, com outro link e sem copiar respostas nem a ligação à landing. Só admin.',
    escrita: true,
    entrada: { formularioId: id('Formulário a copiar') },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      return { id: await formularios.duplicarFormulario(sb, a.formularioId) }
    },
  }),
  definir({
    nome: 'respostas_formulario',
    descricao: 'Novas respostas do formulário: data, perguntas da versão respondida, valores, pontuação, origem UTM e tarefa criada. 50 por página (pagina começa em zero). Só admin. Tarefas criadas antes do histórico de respostas continuam nas listas, sem retropreenchimento.',
    escrita: false,
    entrada: { formularioId: id('Formulário'), pagina: z.number().int().min(0).default(0) },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      return formularios.respostasFormulario(sb, a.formularioId, a.pagina)
    },
  }),

  definir({
    nome: 'alternar_formulario',
    descricao: 'Ativa ou desativa o link público de um formulário. Desativar impede novos envios; as tarefas já criadas permanecem. Não reativa formulários arquivados. Só admin.',
    escrita: true,
    entrada: { formularioId: id('Formulário'), ativo: z.boolean() },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      await formularios.alternarFormulario(sb, a.formularioId, a.ativo)
      return { ok: true }
    },
  }),

  definir({
    nome: 'arquivar_formulario',
    descricao: 'Arquiva o formulário e desativa o link público. Preserva as tarefas e respostas já recebidas, sem exclusão definitiva. Só admin.',
    escrita: true,
    entrada: { formularioId: id('Formulário') },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin gerencia formulários da plataforma.')
      await formularios.arquivarFormulario(sb, a.formularioId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'listar_campos_do_espaco',
    descricao: 'Campos personalizados (não arquivados) de um espaço, com tipo, opções, cor e ícone, e as listas em que cada um está ligado. Inclui os campos de outros alcances que aparecem no espaço (alcance: todos, espacos, pastas, listas e fora, que são as listas de onde foi tirado). Use para achar o campoId antes de atualizar_campo, definir_local_campo, ligar_campo_a_lista ou arquivar_campo. Sem espacoId, traz os campos da raiz.',
    escrita: false,
    entrada: { espacoId: id('Id do espaço (de listar_arvore)').optional() },
    executar: async ({ sb }, a) => {
      const g = await dadosGestaoCampos(sb)
      const doEspaco = a.espacoId ? listasDoAlcance(g.listas, g.espacos).filter((l) => l.espacos.includes(a.espacoId!)) : []
      return g.campos
        .filter((c) => {
          if (c.espacoId === (a.espacoId ?? null)) return true
          const alcance = lerAlcance(c.configuracao)
          return !!a.espacoId && (!!alcance.todos || !!alcance.espacos?.includes(a.espacoId) || doEspaco.some((l) => c.listaIds.includes(l.id) || cobre(alcance, l)))
        })
        .map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, configuracao: c.configuracao, alcance: lerAlcance(c.configuracao), cor: c.cor, icone: c.icone, listas: c.listaIds.map((l) => g.listas.find((x) => x.id === l)?.caminho ?? l) }))
    },
  }),

  definir({
    nome: 'atualizar_campo',
    descricao: 'Edita um campo personalizado: nome, cor (#RRGGBB), ícone e/ou configuracao (opções de lista suspensa e rótulos, optionColors, moeda, casas decimais, formula e formato, etc.; é mesclada com a atual: ao mexer em options, envie a lista COMPLETA). Só o que for informado muda. O tipo não muda (crie outro campo). Valores já preenchidos nas tarefas não são alterados; remover uma opção não limpa tarefas que já a usam. Exige ser gestor do espaço.',
    escrita: true,
    entrada: {
      campoId: id('Id do campo (de listar_campos_do_espaco ou listar_campos_da_lista)'),
      nome: z.string().min(1).max(80).optional(),
      cor: z.string().optional(),
      icone: z.string().optional(),
      configuracao: configCampo.optional(),
    },
    executar: async ({ sb }, { campoId, ...d }) => {
      await campos.atualizarCampo(sb, campoId, { ...d, configuracao: await conferirConfigFormula(sb, d.configuracao, campoId) })
      return { ok: true }
    },
  }),

  definir({
    nome: 'ligar_campo_a_lista',
    descricao: 'Liga um campo existente a outra lista. O campo passa a aparecer nas tarefas dessa lista. Levar um campo para lista de outro espaço é só para admin.',
    escrita: true,
    entrada: { listaId: id('Id da lista'), campoId: id('Id do campo') },
    executar: async ({ sb }, a) => {
      if ((await campos.listarCamposDaLista(sb, a.listaId)).some((c) => c.id === a.campoId)) return { ok: true, jaLigado: true }
      await campos.vincularCampoALista(sb, a.listaId, a.campoId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'desligar_campo_da_lista',
    descricao: 'Tira um campo de uma lista (ele some das tarefas dessa lista). Não apaga o campo nem os valores já preenchidos; ligar de novo os traz de volta.',
    escrita: true,
    entrada: { listaId: id('Id da lista'), campoId: id('Id do campo') },
    executar: async ({ sb }, a) => {
      await campos.desvincularCampoDaLista(sb, a.listaId, a.campoId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'definir_local_campo',
    descricao: 'Define onde um campo personalizado aparece, como em "Localizações" no gerenciador de campos: todos os espaços (todos=true) ou os espaços, pastas e listas informados (ids de listar_arvore). SUBSTITUI as localizações atuais: informe todas as que devem ficar (veja alcance e listas em listar_campos_do_espaco). Espaço e pasta valem também para listas criadas depois. Valores já preenchidos ficam guardados. Só admin.',
    escrita: true,
    entrada: {
      campoId: id('Id do campo'),
      todos: z.boolean().optional().describe('Em todos os espaços'),
      espacoIds: z.array(z.string().uuid()).max(200).optional(),
      pastaIds: z.array(z.string().uuid()).max(500).optional(),
      listaIds: z.array(z.string().uuid()).max(1000).optional(),
      excetoListaIds: z.array(z.string().uuid()).max(1000).optional().describe('Listas onde o campo NÃO aparece mesmo estando no alcance (o "fora" atual)'),
    },
    executar: async ({ sb, papel }, a) => {
      if (papel !== 'admin') throw new Error('Só admin muda onde o campo aparece.')
      await definirLocais(sb, a.campoId, { todos: a.todos, espacos: a.espacoIds, pastas: a.pastaIds, listas: a.listaIds, fora: a.excetoListaIds })
      return { ok: true }
    },
  }),

  definir({
    nome: 'arquivar_campo',
    descricao: 'Arquiva um campo personalizado: ele some de TODAS as listas. Os valores preenchidos nas tarefas ficam preservados (não é exclusão). Confirme com a pessoa antes. Exige ser gestor do espaço.',
    escrita: true,
    entrada: { campoId: id('Id do campo') },
    executar: async ({ sb }, a) => {
      await campos.arquivarCampo(sb, a.campoId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'criar_tarefa',
    descricao: 'Cria uma tarefa (ou subtarefa, com paiId). Descrição em texto simples.',
    escrita: true,
    entrada: {
      listaId: id('Id da lista'),
      titulo: z.string().min(1).max(200),
      descricao: z.string().max(50000).optional(),
      paiId: id('Id da tarefa mãe (para criar subtarefa)').optional(),
      statusId: id('Id do status').optional(),
      prioridade: z.enum(PRIORIDADES).optional(),
      prazo: data('Vencimento (é ele que posiciona a tarefa no calendário)').optional(),
      horario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe('Horário do vencimento HH:MM (Belém), opcional; só vale junto com prazo').optional(),
      responsaveis: z.array(id('Id de uma pessoa')).max(10).optional(),
      clienteId: id('Tag de cliente da tarefa (id de listar_clientes)').optional(),
    },
    executar: async (ctx, a) => {
      const tarefaId = await criarUma(ctx, a)
      if (a.clienteId) await tarefas.definirTagCliente(ctx.sb, tarefaId, a.clienteId)
      return { tarefaId }
    },
  }),

  definir({
    nome: 'listar_visoes_lista',
    descricao: 'Lista as abas (visualizações) de uma lista: id, tipo (lista, kanban, calendario, tabela, galeria, cronograma, carga, atividade, painel, documentos), nome e se é privada. Uma lista pode ter várias do mesmo tipo.',
    escrita: false,
    entrada: { listaId: id('Id da lista') },
    executar: async (ctx, a) => ({ visoes: (await abasDaLista.listarVisoes(ctx.sb, a.listaId)) ?? [] }),
  }),

  definir({
    nome: 'criar_visao_lista',
    descricao: 'Adiciona uma aba (visualização) à lista. Pode repetir o mesmo tipo (ex.: duas Listas com filtros diferentes, depois ajustadas na plataforma).',
    escrita: true,
    entrada: { listaId: id('Id da lista'), tipo: z.enum(['lista', 'kanban', 'calendario', 'tabela', 'galeria', 'cronograma', 'carga', 'atividade', 'painel', 'documentos']), privada: z.boolean().optional() },
    executar: async (ctx, a) => {
      if (!ehTipoDeVisao(a.tipo)) throw new Error('Tipo de visualização inválido.')
      return { visaoId: await abasDaLista.criarVisao(ctx.sb, ctx.userId, { listaId: a.listaId, tipo: a.tipo, privada: !!a.privada, fixada: true }) }
    },
  }),

  definir({
    nome: 'estrategia_cliente',
    descricao: 'Estratégia do cliente (aba Estratégia): estudo de público, jornada de compra, posicionamento e marca, arquitetura de receita e SWOT. Devolve, por método, o % preenchido e cada campo com chave, rótulo, tipo (texto ou lista) e valor (vazio = ainda não preenchido), mais os itens marcados (checklist da jornada "nivel.etapa:texto", arquétipos "arq.<id>"). metodo filtra um só. Use as chaves em salvar_estrategia_cliente.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), metodo: z.enum(['publico', 'jornada', 'posicionamento', 'receita', 'swot']).optional() },
    executar: async ({ sb }, a) => {
      const est = await estrategia.estrategiaDoCliente(sb, a.clienteId)
      return METODOS.filter((m) => !a.metodo || m.id === a.metodo).map((m) => ({
        metodo: m.id,
        rotulo: m.rotulo,
        preenchido: `${Math.round(preenchimento(m.id, est[m.id]) * 100)}%`,
        campos: CAMPOS[m.id].map((c) => ({ chave: c.chave, rotulo: c.rotulo, tipo: c.tipo, ...(c.ajuda ? { ajuda: c.ajuda } : {}), valor: c.tipo === 'texto' ? (est[m.id].textos[c.chave] ?? '') : (est[m.id].listas[c.chave] ?? []) })),
        marcados: est[m.id].marcados,
      }))
    },
  }),

  definir({
    nome: 'salvar_estrategia_cliente',
    descricao: 'Preenche a estratégia do cliente num método (publico, jornada, posicionamento, receita, swot). Só as chaves enviadas mudam: textos {chave: "texto"} e listas {chave: ["item", …]} (a lista enviada substitui a anterior; texto "" ou lista [] apaga). Chaves: as de estrategia_cliente. marcados substitui a lista inteira de itens marcados (checklist da jornada, ex.: "simples.descoberta:<texto do item>"; arquétipos "arq.heroi", até 2, o primeiro é o principal). Tom de voz: "0" a "4". consciencia: inconsciente, problema, solucao, produto ou total. Mostre à pessoa o que vai gravar antes, se ela não pediu para gravar direto.',
    escrita: true,
    entrada: {
      clienteId: id('Cliente'),
      metodo: z.enum(['publico', 'jornada', 'posicionamento', 'receita', 'swot']),
      textos: z.record(z.string(), z.string().max(4000)).optional(),
      listas: z.record(z.string(), z.array(z.string().max(500)).max(60)).optional(),
      marcados: z.array(z.string().max(600)).max(400).optional(),
    },
    executar: async ({ sb }, a) => {
      const metodo = a.metodo as Metodo
      const invalidas = chavesInvalidas(metodo, [...Object.keys(a.textos ?? {}), ...Object.keys(a.listas ?? {})])
      if (invalidas.length) throw new Error(`Chaves que não existem em "${metodo}": ${invalidas.join(', ')}. Veja as chaves em estrategia_cliente.`)
      const tipos = new Map(CAMPOS[metodo].map((c) => [c.chave, c.tipo]))
      const trocadas = [...Object.keys(a.textos ?? {}).filter((k) => tipos.get(k) !== 'texto'), ...Object.keys(a.listas ?? {}).filter((k) => tipos.get(k) !== 'lista')]
      if (trocadas.length) throw new Error(`Tipo errado (texto em vez de lista ou o contrário): ${trocadas.join(', ')}.`)
      const novo = await estrategia.alterarEstrategia(sb, a.clienteId, metodo, { textos: a.textos, listas: a.listas, marcados: a.marcados })
      return { ok: true, preenchido: `${Math.round(preenchimento(metodo, novo) * 100)}%` }
    },
  }),

  definir({
    nome: 'ficha_conteudo_cliente',
    descricao: 'Ficha de conteúdo do cliente para escrever legendas: tom de voz, hashtags fixas, chamada para ação, observações e a pasta do Google Drive dele. LEIA antes de escrever qualquer legenda.',
    escrita: false,
    entrada: { clienteId: id('Cliente (id de listar_clientes)') },
    executar: async ({ sb }, a) => caixa.buscarFicha(sb, a.clienteId),
  }),

  definir({
    nome: 'salvar_ficha_conteudo_cliente',
    descricao: 'Atualiza a ficha de conteúdo do cliente (só os campos enviados mudam). pastaDrive aceita o link da pasta do cliente no Google Drive ou o id dela.',
    escrita: true,
    entrada: { clienteId: id('Cliente'), pastaDrive: z.string().max(300).optional(), tom: z.string().max(2000).optional(), hashtags: z.string().max(2000).optional(), chamada: z.string().max(500).optional(), observacoes: z.string().max(4000).optional() },
    executar: async ({ sb }, a) => {
      const pasta = a.pastaDrive === undefined ? undefined : a.pastaDrive.trim() === '' ? '' : idDaPastaDoDrive(a.pastaDrive)
      if (a.pastaDrive?.trim() && !pasta) throw new Error('Não reconheci a pasta do Drive: cole o link da pasta (…/folders/…) ou o id.')
      await caixa.salvarFicha(sb, { clienteId: a.clienteId, pastaDrive: pasta, tom: a.tom, hashtags: a.hashtags, chamada: a.chamada, observacoes: a.observacoes })
      return { ok: true }
    },
  }),

  definir({
    nome: 'listar_caixa_de_entrada',
    descricao: 'Vídeos na caixa de entrada (aguardando envio, importando, prontos, já usados em post ou com erro), por cliente. O banco de vídeos é reutilizável: o vídeo continua "pronto" depois de virar post ou criativo (postId = último post onde foi usado). Cada vídeo "pronto" traz destino (para onde a pessoa mandou; null = ainda não escolheu), audioPronto (áudio já extraído) e transcricao (nao_pedida, processando, pronta ou erro): quando for "pronta", chame transcricao_video_caixa e receba o texto na hora. Use o id em transcricao_video_caixa e criar_post_da_caixa. Só os "pronto" podem virar post.',
    escrita: false,
    entrada: { clienteId: id('Cliente; vazio = todos').optional(), status: z.enum(['aguardando_envio', 'importando', 'pronto', 'usado', 'erro']).optional() },
    executar: async ({ sb }, a) => caixa.listarCaixa(sb, { clienteId: a.clienteId, status: a.status }),
  }),

  definir({
    nome: 'buscar_videos_drive',
    descricao: 'Procura vídeos (MP4/MOV) na pasta do Google Drive do cliente e nas subpastas (orgânico, anúncio…), do mais novo ao mais antigo. tipo filtra pela pasta (organico ou anuncio); busca filtra pelo nome. Devolve id, nome, tamanho e caminho; use o id em importar_video_drive. O Drive do cliente precisa estar na ficha (salvar_ficha_conteudo_cliente) e compartilhado com a conta de serviço.',
    escrita: false,
    entrada: { clienteId: id('Cliente'), tipo: z.enum(['organico', 'anuncio']).optional(), busca: z.string().max(100).optional(), limite: z.number().int().min(1).max(100).optional() },
    executar: async ({ sb }, a) => {
      const ficha = await caixa.buscarFicha(sb, a.clienteId)
      if (!ficha.pastaDrive) throw new Error('Este cliente não tem a pasta do Google Drive na ficha. Use salvar_ficha_conteudo_cliente com o link da pasta.')
      const { listarVideos } = await import('@/servicos/google-drive')
      return listarVideos(ficha.pastaDrive, { busca: a.busca, tipo: a.tipo, limite: a.limite })
    },
  }),

  definir({
    nome: 'importar_video_drive',
    descricao: 'Copia um vídeo do Google Drive (id de buscar_videos_drive) para a caixa de entrada do cliente. A cópia roda em segundo plano: devolve o id do item com status "importando"; consulte listar_caixa_de_entrada até virar "pronto" (vídeos grandes levam alguns minutos). Limite de 4 GB; acima de 1 GB a plataforma avisa que NÃO comprime mas a Meta pode recusar ou recomprimir: mostre o aviso à pessoa e só então envie confirmarVideoGrande=true.',
    escrita: true,
    entrada: { clienteId: id('Cliente'), arquivoId: z.string().regex(/^[A-Za-z0-9_-]{10,200}$/), tipo: z.enum(['organico', 'anuncio']).optional(), confirmarVideoGrande: z.boolean().optional().describe('true só depois de a pessoa confirmar o aviso de vídeo acima de 1 GB'), paraBiblioteca: z.boolean().optional().describe('true = ao terminar de copiar, já entra também na biblioteca de criativos de anúncio (use para subir como anúncio)'), nomeDoCriativo: z.string().max(200).optional() },
    executar: async ({ sb, userId }, a) => {
      const itemId = await caixa.iniciarImportacaoDrive(sb, userId, { clienteId: a.clienteId, arquivoId: a.arquivoId, tipo: a.paraBiblioteca ? 'anuncio' : a.tipo, confirmarGrande: a.confirmarVideoGrande })
      after(() => caixa.executarImportacao(itemId, a.paraBiblioteca ? { criarCriativo: { nome: a.nomeDoCriativo } } : undefined))
      return { itemId, status: 'importando', proximoPasso: a.paraBiblioteca ? 'Aguarde e consulte listar_caixa_de_entrada até "pronto"; o criativo aparece em listar_criativos_cliente (use o id em criar_campanha_meta ou adicionar_anuncio_meta).' : 'Aguarde e consulte listar_caixa_de_entrada até o status ser "pronto".' }
    },
  }),

  definir({
    nome: 'criativo_da_caixa',
    descricao: 'Põe um vídeo "pronto" da caixa de entrada na biblioteca de criativos de anúncio do cliente e devolve o criativoId (use em criar_campanha_meta e adicionar_anuncio_meta; a Meta recebe o vídeo na hora de criar o anúncio). O vídeo continua na caixa para ainda poder virar post — se for usar nos dois, crie o criativo ANTES de criar o post. Só admin e gestor sobem anúncios depois.',
    escrita: true,
    entrada: { itemId: id('Item da caixa (pronto)'), nome: z.string().max(200).optional().describe('Nome do criativo na biblioteca (padrão: nome do arquivo)') },
    executar: async ({ sb }, a) => ({ ...(await caixa.criativoDaCaixa(sb, a.itemId, a.nome)), proximoPasso: 'Use o criativoId em criar_campanha_meta (campanha nova) ou adicionar_anuncio_meta (conjunto existente). Antes, rode guia_publicacao com tipo anuncio_meta para ver o que perguntar à pessoa.' }),
  }),

  definir({
    nome: 'guia_publicacao',
    descricao: 'COMECE POR AQUI ao publicar vídeos: devolve o roteiro do que perguntar à pessoa (e os padrões), o que ler antes, os passos e os avisos, para tipo=post (orgânico agendado na Meta), anuncio_meta (campanha ou anúncio na Meta; informe modo para as perguntas exatas e as opções de botão) ou anuncio_google (campanha de Pesquisa). Pergunte o que faltar, mostre o resumo e só execute depois do OK.',
    escrita: false,
    entrada: { tipo: z.enum(['post', 'anuncio_meta', 'anuncio_google']), modo: z.enum(MODOS_META_GUIA).optional().describe('Só para anuncio_meta: whatsapp, direct, formulario, site ou perfil_instagram') },
    executar: async (_ctx, a) => (a.tipo === 'post' ? guiaDePost() : a.tipo === 'anuncio_meta' ? guiaDeAnuncioMeta(a.modo) : guiaDeAnuncioGoogle()),
  }),

  definir({
    nome: 'preparar_envio_criativo',
    descricao: 'Para subir uma IMAGEM (PNG ou JPEG, até 30 MB) que está no computador de quem usa a IA direto para a biblioteca de criativos de anúncio do cliente (aba Anúncios → Criativos). Devolve urlEnvio: faça um PUT do arquivo nela (curl -X PUT -H "Content-Type: <mime>" --upload-file <arquivo> "<urlEnvio>"; nada de base64 no MCP) e depois chame confirmar_envio_criativo com o envioId. Vídeo usa preparar_envio_caixa. Só admin e gestor.',
    escrita: true,
    entrada: { clienteId: id('Cliente (id de listar_clientes)'), nome: z.string().min(1).max(200), mime: z.enum(['image/png', 'image/jpeg']), tamanho: z.number().int().min(1).max(TAMANHO_MAX_IMAGEM).describe('Bytes do arquivo (até 30 MB)') },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      const r = await (await import('@/servicos/controle-anuncios')).prepararEnvioCriativo({ id: userId, papel }, cliente, a)
      return { ...r, comando: `curl -X PUT -H "Content-Type: ${a.mime}" --upload-file "<caminho do arquivo>" "${r.urlEnvio}"`, proximoPasso: 'Faça o PUT e chame confirmar_envio_criativo com o envioId.' }
    },
  }),

  definir({
    nome: 'confirmar_envio_criativo',
    descricao: 'Depois do PUT de preparar_envio_criativo: confere o arquivo pelo CONTEÚDO (um arquivo de outro tipo renomeado para .png é recusado e descartado), põe a imagem na biblioteca de criativos do cliente e devolve criativoId, nome, tipo, largura e altura. Chamar de novo com o mesmo envioId devolve o mesmo criativo. Use o criativoId em criar_campanha_meta e adicionar_anuncio_meta.',
    escrita: true,
    entrada: { clienteId: id('Cliente (o mesmo de preparar_envio_criativo)'), envioId: z.string().min(10).max(600) },
    executar: async ({ sb, userId, papel }, a) => {
      const cliente = (await listarClientes(sb)).find((c) => c.id === a.clienteId)
      if (!cliente) throw new Error('Cliente não encontrado.')
      return (await import('@/servicos/controle-anuncios')).confirmarEnvioCriativo(sb, { id: userId, papel }, cliente, a.envioId)
    },
  }),

  definir({
    nome: 'preparar_envio_caixa',
    descricao: 'Para enviar um vídeo que está no computador de quem usa a IA (Claude Code, Codex): cria o item na caixa e devolve uma URL de envio. Faça um PUT do arquivo nessa URL (curl -X PUT -H "Content-Type: <mime>" --upload-file <arquivo> "<urlEnvio>") e depois chame confirmar_envio_caixa. Só MP4 ou MOV, até 4 GB; acima de 1 GB peça a confirmação da pessoa (a plataforma não comprime, mas a Meta pode recusar ou recomprimir) e envie confirmarVideoGrande=true.',
    escrita: true,
    entrada: { clienteId: id('Cliente'), nome: z.string().min(1).max(255), mime: z.enum(['video/mp4', 'video/quicktime']), tamanho: z.number().int().min(1), tipo: z.enum(['organico', 'anuncio']).optional(), confirmarVideoGrande: z.boolean().optional().describe('true só depois de a pessoa confirmar o aviso de vídeo acima de 1 GB') },
    executar: async ({ sb, userId }, a) => {
      const r = await caixa.prepararEnvio(sb, userId, { clienteId: a.clienteId, nome: a.nome, mime: a.mime, tamanho: a.tamanho, tipo: a.tipo, origem: 'ia', confirmarGrande: a.confirmarVideoGrande })
      return { itemId: r.id, urlEnvio: r.urlEnvio, comando: `curl -X PUT -H "Content-Type: ${a.mime}" --upload-file "<caminho do arquivo>" "${r.urlEnvio}"`, validadeDaUrl: '1 hora' }
    },
  }),

  definir({
    nome: 'confirmar_envio_caixa',
    descricao: 'Depois do PUT de preparar_envio_caixa: confere que o arquivo chegou e libera o item (status "pronto").',
    escrita: true,
    entrada: { itemId: id('Item da caixa') },
    executar: async ({ sb }, a) => {
      await caixa.confirmarEnvio(sb, a.itemId)
      return { ok: true, status: 'pronto' }
    },
  }),

  definir({
    nome: 'transcricao_video_caixa',
    descricao: 'Devolve o TEXTO já transcrito da fala do vídeo da caixa (Whisper rodando no GitHub). A plataforma já extrai o áudio e transcreve sozinha quando o vídeo chega, e o texto fica guardado: quando estado for "pronta", a resposta é imediata. Se ainda ninguém pediu (ou a tentativa anterior falhou), pede agora. estado "processando": aguarde alguns minutos (cerca de 1 a 2x a duração do vídeo) e chame de novo; "pronta": use o texto para escrever legenda e hashtags e grave com criar_post_da_caixa (legenda + descricao); "indisponivel": o Whisper ainda não foi configurado na plataforma. refazer=true pede a transcrição de novo.',
    escrita: true,
    entrada: { itemId: id('Item da caixa (pronto)'), refazer: z.boolean().optional() },
    executar: async ({ sb }, a) => caixa.transcricaoDoVideo(sb, a.itemId, a.refazer),
  }),

  definir({
    nome: 'ouvir_video_caixa',
    descricao: 'Entrega o ÁUDIO do vídeo da caixa (extraído pelo ffmpeg) como conteúdo de áudio na própria resposta, sem link: use quando você não consegue abrir endereços. Vem em partes de ~10 minutos: peça parte=1 e, se totalPartes for maior, as seguintes. Transcreva a fala e escreva a legenda; grave com criar_post_da_caixa. Se o seu ambiente não processar áudio, use audio_do_video_caixa (endereço).',
    escrita: false,
    entrada: { itemId: id('Item da caixa (pronto)'), parte: z.number().int().min(1).optional().describe('Parte do áudio (começa em 1)') },
    executar: async ({ sb }, a) => {
      const p = await caixa.parteDoAudio(sb, a.itemId, a.parte ?? 1)
      return {
        __mcp: [
          { type: 'text', text: JSON.stringify({ nome: p.nome, parte: p.parte, totalPartes: p.totalPartes, proximoPasso: p.parte < p.totalPartes ? `Peça a parte ${p.parte + 1}.` : 'Transcreva, escreva a legenda e grave com criar_post_da_caixa.' }) },
          { type: 'audio', data: p.base64, mimeType: p.mime },
        ],
      }
    },
  }),

  definir({
    nome: 'audio_do_video_caixa',
    descricao: 'Devolve o endereço FIXO (não expira) para BAIXAR o áudio (MP3 mono, leve) extraído do vídeo da caixa. Baixe o arquivo, transcreva a fala na sua própria plataforma e escreva a legenda, as hashtags e as demais informações; depois grave tudo com criar_post_da_caixa (legenda + descricao). O áudio já é extraído sozinho quando o vídeo chega; se ainda não existir, esta ferramenta extrai na hora (pode levar de alguns segundos a poucos minutos em vídeo grande). O endereço fica valendo enquanto o vídeo estiver na caixa (some se for removido ou virar post), então pode baixar quando quiser. Só funciona com vídeo "pronto".',
    escrita: false,
    entrada: { itemId: id('Item da caixa (pronto)') },
    executar: async ({ sb }, a) => ({ ...(await caixa.audioDoVideo(sb, a.itemId)), proximoPasso: 'Baixe o áudio pela url, transcreva, e use ficha_conteudo_cliente (tom) para escrever. Grave com criar_post_da_caixa: legenda (o texto publicado; hashtags fixas entram sozinhas) e descricao (anotação da tarefa: transcrição e observações). Para trocar a legenda depois, use atualizar_conteudo_post.' }),
  }),

  definir({
    nome: 'hashtags_cliente',
    descricao: 'Lê as hashtags fixas cadastradas no cliente (configurações do cliente → aba Hashtags), por plataforma. Sem "plataforma", devolve todas. A plataforma do post vem do formato: reels, feed e stories = instagram. criar_post_da_caixa e atualizar_conteudo_post já acrescentam essas hashtags sozinhos no fim da legenda (depois de uma linha em branco): não as escreva na legenda.',
    escrita: false,
    entrada: { clienteId: id('Cliente'), plataforma: z.enum(['instagram']).optional() },
    executar: async ({ sb }, a) => (a.plataforma ? { plataforma: a.plataforma, hashtags: await hashtagsDoCliente(sb, a.clienteId, a.plataforma) } : { plataformas: await hashtagsDoClienteTodas(sb, a.clienteId) }),
  }),

  definir({
    nome: 'definir_hashtags_cliente',
    descricao: 'Troca as hashtags fixas de um cliente numa plataforma (hoje só instagram, até 30). Substitui a lista inteira: leia antes com hashtags_cliente e mostre o antes e o depois à pessoa. Os posts novos e os ainda não publicados passam a recebê-las.',
    escrita: true,
    entrada: { clienteId: id('Cliente'), plataforma: z.enum(['instagram']).default('instagram'), hashtags: z.string().max(2000).describe('Hashtags separadas por espaço, vírgula ou linha') },
    executar: async ({ sb }, a) => ({ plataforma: a.plataforma, hashtags: await salvarHashtagsDoCliente(sb, a.clienteId, a.plataforma, a.hashtags) }),
  }),

  definir({
    nome: 'definir_destino_video_caixa',
    descricao: 'Grava para onde um vídeo da caixa vai: a lista de conteúdo e como entra: "mae" (tarefa nova na lista), "subtarefa" (subtarefa nova dentro de tarefaId) ou "existente" (dentro de tarefaId, um post que já existe, ex.: a subtarefa "Post 01"). Use SÓ com o que a pessoa pediu na conversa (onde a tarefa deve ficar e como criar); se ela não disse, pergunte. A lista precisa ser do tipo Conteúdo. Ache os ids com listar_arvore e buscar_tarefa. A pessoa também pode escolher na Caixa de entrada (botão Destino).',
    escrita: true,
    entrada: { itemId: id('Item da caixa (pronto)'), listaId: id('Lista de conteúdo'), modo: z.enum(['mae', 'subtarefa', 'existente']), tarefaId: id('Tarefa (obrigatória em subtarefa e existente)').optional() },
    executar: async ({ sb }, a) => {
      await caixa.definirDestino(sb, a.itemId, { listaId: a.listaId, tarefaId: a.tarefaId ?? null, modo: a.modo })
      return { ok: true, proximoPasso: 'Crie o post com criar_post_da_caixa.' }
    },
  }),

  definir({
    nome: 'reutilizar_video_caixa',
    descricao: 'Devolve ao banco de vídeos (Caixa de entrada) um vídeo que aparece como "usado" (já virou post), para usar de novo em outro post, criativo ou ferramenta. Os vídeos novos NÃO saem mais do banco ao virar post: ficam "pronto" e reutilizáveis (postId mostra o último post em que foram usados). criar_post_da_caixa, criativo_da_caixa e transcricao_video_caixa já fazem isso sozinhos com vídeo "usado"; use esta só para deixar o item pronto antes (ex.: para escolher o destino). Falha se o arquivo não existir mais (post apagado ou arquivado): aí é preciso subir o vídeo de novo.',
    escrita: true,
    entrada: { itemId: id('Item da caixa (usado ou pronto)') },
    executar: async ({ sb }, a) => {
      await caixa.reutilizarItem(sb, a.itemId)
      return { ok: true, status: 'pronto' }
    },
  }),

  definir({
    nome: 'criar_post_da_caixa',
    descricao: 'Coloca um vídeo "pronto" da caixa num POST de conteúdo e grava a legenda. O DESTINO (lista, tarefa e se entra como tarefa-mãe, subtarefa ou na tarefa existente) é o que a PESSOA mandou: ou ela escolheu na Caixa de entrada (campo destino de listar_caixa_de_entrada), ou disse na conversa onde a tarefa deve ficar e como criar (então passe listaId, modo e tarefaId aqui, ou use definir_destino_video_caixa). Nunca escolha por conta própria: se o vídeo não tem destino e a pessoa não disse, pergunte. Depois, agende com agendar_post (data e hora de sugerir_horarios_publicacao). Legenda: use o tom e as hashtags da ficha_conteudo_cliente e o que você transcreveu do áudio (audio_do_video_caixa). descricao grava a descrição da tarefa do post (transcrição, hashtags e observações). formato: reels (vídeo vertical), feed, stories ou tiktok. dataPrevista é só a data planejada do post (AAAA-MM-DD).',
    escrita: true,
    entrada: {
      itemId: id('Item da caixa'),
      listaId: id('Lista de conteúdo, SÓ se a pessoa disse onde criar (senão vale o destino salvo)').optional(),
      modo: z.enum(['mae', 'subtarefa', 'existente']).optional().describe('Como entra, SÓ junto com listaId'),
      tarefaId: id('Tarefa do destino (subtarefa e existente), SÓ junto com listaId e modo').optional(),
      titulo: z.string().min(1).max(200).optional().describe('Título do post (obrigatório quando o destino é tarefa-mãe ou subtarefa nova; ignorado quando entra na tarefa que já existe)'),
      formato: z.enum(['feed', 'reels', 'stories', 'tiktok']),
      legenda: z.string().min(1).max(2200).describe('Legenda do post, SEM as hashtags fixas do cliente: a plataforma as acrescenta sozinha no fim da legenda, depois de uma linha em branco, conforme a plataforma do post (formato reels, feed e stories = Instagram; tiktok = TikTok). Escreva só hashtags específicas do post, se houver'),
      dataPrevista: data('Data planejada'),
      ideia: z.string().max(2000).optional(),
      objetivo: z.string().max(2000).optional(),
      descricao: z.string().max(50000).optional().describe('Descrição da tarefa do post: transcrição do vídeo, hashtags, observações e tudo que a equipe precisar saber'),
      semHashtags: z.boolean().optional().describe('true = NÃO acrescentar as hashtags do cliente (só se a pessoa pediu). Por padrão elas entram sozinhas'),
    },
    executar: async ({ sb }, a) => {
      if (a.listaId || a.modo) {
        if (!a.listaId || !a.modo) throw new Error('Para indicar o destino aqui, informe listaId e modo (e tarefaId em subtarefa ou existente).')
        await caixa.definirDestino(sb, a.itemId, { listaId: a.listaId, tarefaId: a.tarefaId ?? null, modo: a.modo })
      }
      const r = await caixa.criarPostDaCaixa(sb, a)
      return { tarefaId: r.tarefaId, hashtagsNaLegenda: r.hashtags, proximoPasso: 'Agende com agendar_post (use sugerir_horarios_publicacao para escolher dia e horário).' }
    },
  }),

  definir({
    nome: 'sugerir_horarios_publicacao',
    descricao: 'Melhores dias e horários para publicar no Instagram do cliente, calculados a partir dos posts que ele já publicou (alcance, visualizações e interações) e das datas que já estão agendadas (no máximo um post por dia, sem repetir dia ocupado). Devolve quantidade janelas {data, hora} (Belém) com o motivo de cada uma. Com pouco histórico usa horários padrão e avisa.',
    escrita: false,
    entrada: { clienteId: id('Cliente'), quantidade: z.number().int().min(1).max(30) },
    executar: async ({ sb }, a) => {
      const ip = await import('@/servicos/insights-post')
      const todos = (await conteudoSvc.listarAgendamentos(sb)).filter((p) => p.cliente?.id === a.clienteId)
      const publicados = todos.filter((p) => p.status === 'publicado' && p.igMediaId && p.publicadoEm)
      const m = publicados.length ? await ip.metricasDosPosts(publicados.map((p) => ({ igId: p.igMediaId!, formato: p.formato }))) : new Map()
      const historico = publicados.flatMap((p) => { const x = m.get(p.igMediaId!); return x ? [{ publicadoEm: p.publicadoEm!, alcance: x.alcance, visualizacoes: x.visualizacoes, interacoes: x.interacoes }] : [] })
      const ranking = ranquearHorarios(historico)
      const ocupados = todos.filter((p) => p.status === 'agendado' && p.em).map((p) => p.em!)
      return { baseadoEmDados: ranking.baseadoEmDados, postsAnalisados: ranking.totalPosts, melhoresHorarios: ranking.horarios.slice(0, 6), janelas: proximasJanelas(ranking, { agoraIso: new Date().toISOString(), quantidade: a.quantidade, ocupados }) }
    },
  }),

  definir({
    nome: 'listar_modelos_tarefa',
    descricao: 'Lista os modelos de tarefa da equipe (título e subtarefas prontos). Use o id em criar_tarefa_de_modelo.',
    escrita: false,
    entrada: {},
    executar: async (ctx) => ({ modelos: await modelosTarefa.listarModelos(ctx.sb) }),
  }),

  definir({
    nome: 'criar_tarefa_de_modelo',
    descricao: 'Cria uma tarefa na lista a partir de um modelo (com as subtarefas do modelo), tendo a pessoa dona do token como responsável.',
    escrita: true,
    entrada: { modeloId: id('Id do modelo (de listar_modelos_tarefa)'), listaId: id('Id da lista onde criar') },
    executar: async (ctx, a) => ({ tarefaId: await modelosTarefa.criarDoModelo(ctx.sb, a.modeloId, a.listaId, ctx.userId) }),
  }),

  definir({
    nome: 'salvar_modelo_tarefa',
    descricao: 'Cria um modelo de tarefa: nome, título da tarefa e até 30 subtarefas.',
    escrita: true,
    entrada: { nome: z.string().min(1).max(80), titulo: z.string().min(1).max(200), subtarefas: z.array(z.string().min(1).max(200)).max(30).optional() },
    executar: async (ctx, a) => {
      await modelosTarefa.salvarModelo(ctx.sb, { nome: a.nome.trim(), titulo: a.titulo.trim(), subtarefas: a.subtarefas ?? [] })
      return { ok: true }
    },
  }),

  definir({
    nome: 'criar_tarefas_em_lote',
    descricao:
      'Cria várias tarefas de uma vez, cada uma com subtarefas (listadas ou em série, como Post 1 a Post 30) e valores de campos personalizados. Ideal para importar roteiros, calendários e planejamentos. Máximo de 50 tarefas e 300 subtarefas por chamada, todas na mesma lista.',
    escrita: true,
    entrada: {
      listaId: id('Id da lista'),
      tarefas: z
        .array(
          z.object({
            titulo: z.string().min(1).max(200),
            descricao: z.string().max(50000).optional(),
            prazo: data('Vencimento (é ele que posiciona a tarefa no calendário)').optional(),
            horario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe('Horário do vencimento HH:MM (Belém), opcional; só vale junto com prazo').optional(),
            prioridade: z.enum(PRIORIDADES).optional(),
            clienteId: id('Tag de cliente da tarefa e das subtarefas (id de listar_clientes)').optional(),
            valoresCampos: z.record(z.string().uuid(), valorCampo).optional().describe('Objeto { idDoCampo: valor }'),
            subtarefas: z.array(z.object({ titulo: z.string().min(1).max(200), descricao: z.string().max(50000).optional() })).max(100).optional(),
            serieSubtarefas: z
              .object({ prefixo: z.string().min(1).max(100), de: z.number().int().min(0).max(1000), ate: z.number().int().min(0).max(1000) })
              .optional()
              .describe('Atalho para séries: { prefixo: "Post", de: 1, ate: 30 } cria as subtarefas "Post 1" … "Post 30" (além das de "subtarefas"). Use isto em vez de listar uma a uma.'),
          }),
        )
        .min(1)
        .max(50),
    },
    executar: async (ctx, a) => {
      const lista = (t: (typeof a.tarefas)[number]) => [
        ...(t.subtarefas ?? []),
        ...(t.serieSubtarefas ? Array.from({ length: Math.max(0, t.serieSubtarefas.ate - t.serieSubtarefas.de + 1) }, (_, i) => ({ titulo: `${t.serieSubtarefas!.prefixo} ${t.serieSubtarefas!.de + i}`, descricao: undefined as string | undefined })) : []),
      ]
      if (a.tarefas.reduce((n, t) => n + lista(t).length, 0) > 300) throw new Error('No máximo 300 subtarefas por chamada.')
      const criadas: { tarefaId: string; titulo: string; subtarefaIds: string[] }[] = []
      for (const t of a.tarefas) {
        const tarefaId = await criarUma(ctx, { listaId: a.listaId, titulo: t.titulo, descricao: t.descricao, prazo: t.prazo, horario: t.horario, prioridade: t.prioridade })
        for (const [campoId, valor] of Object.entries(t.valoresCampos ?? {})) await campos.salvarValorDoCampo(ctx.sb, tarefaId, campoId, valor as Json)
        const subtarefaIds: string[] = []
        for (const s of lista(t)) subtarefaIds.push(await criarUma(ctx, { listaId: a.listaId, titulo: s.titulo, descricao: s.descricao, paiId: tarefaId }))
        if (t.clienteId) await tarefas.definirTagCliente(ctx.sb, tarefaId, t.clienteId)
        criadas.push({ tarefaId, titulo: t.titulo, subtarefaIds })
      }
      return { criadas }
    },
  }),

  definir({
    nome: 'atualizar_tarefa',
    descricao: 'Altera título, descrição, status, prioridade, vencimento (prazo + horario opcional HH:MM, hora de Belém), responsáveis ou a tag de cliente de uma tarefa. Em posts de conteúdo o vencimento já é preenchido sozinho pelo agendamento (agendar_post), com o mesmo dia e horário. A tag de cliente vale para a tarefa-mãe e todas as subtarefas (clienteId null remove). Só envie o que muda.',
    escrita: true,
    entrada: {
      tarefaId: id('Id da tarefa'),
      titulo: z.string().min(1).max(200).optional(),
      descricao: z.string().max(50000).optional(),
      statusId: id('Id do status').optional(),
      prioridade: z.enum(PRIORIDADES).optional(),
      prazo: data('Vencimento (é ele que posiciona a tarefa no calendário)').nullable().optional(),
      horario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe('Horário do vencimento HH:MM (Belém), opcional; só vale junto com prazo').nullable().optional(),
      responsaveis: z.array(id('Id de uma pessoa')).min(1).max(10).optional(),
      clienteId: id('Tag de cliente (id de listar_clientes); null remove a tag').nullable().optional(),
    },
    executar: async ({ sb }, a) => {
      await tarefas.atualizarTarefa(sb, a.tarefaId, {
        titulo: a.titulo,
        descricao: a.descricao === undefined ? undefined : textoParaDescricao(a.descricao),
        statusId: a.statusId,
        prioridade: a.prioridade,
        prazo: a.prazo,
        horario: a.horario,
      })
      if (a.responsaveis) await tarefas.definirResponsaveis(sb, a.tarefaId, a.responsaveis)
      if (a.clienteId !== undefined) await tarefas.definirTagCliente(sb, a.tarefaId, a.clienteId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'etiquetas_tarefa',
    descricao: 'Lê as etiquetas de uma tarefa e as que a lista dela aceita (as do espaço). Etiqueta não é a tag de cliente (essa é o clienteId de atualizar_tarefa).',
    escrita: false,
    entrada: { tarefaId: id('Id da tarefa') },
    executar: async ({ sb }, a) => {
      const t = await tarefas.buscarTarefa(sb, a.tarefaId)
      if (!t) throw new Error('Tarefa não encontrada.')
      return { daTarefa: t.tags.map((e) => e.nome), disponiveis: (await listarTags(sb, t.lista.espacoId)).map((e) => ({ nome: e.nome, cor: e.cor })) }
    },
  }),

  definir({
    nome: 'definir_etiquetas_tarefa',
    descricao: 'Deixa a tarefa com exatamente estas etiquetas (substitui a lista: leia antes com etiquetas_tarefa). Nome que não existe no espaço é criado (só gestor ou admin cria). Lista sem espaço não aceita etiqueta.',
    escrita: true,
    entrada: { tarefaId: id('Id da tarefa'), nomes: z.array(z.string().min(1).max(40)).max(30) },
    executar: async ({ sb }, a) => {
      await etiquetas.definirPorNome(sb, a.tarefaId, a.nomes)
      return { ok: true }
    },
  }),

  definir({
    nome: 'mudar_etiqueta',
    descricao: 'Troca o nome e a cor de uma etiqueta do espaço onde a tarefa está; vale para todas as tarefas que usam a etiqueta. Só gestor ou admin.',
    escrita: true,
    entrada: { tarefaId: id('Id de uma tarefa do espaço da etiqueta'), nomeAtual: z.string().min(1).max(40), nome: z.string().min(1).max(40), cor: z.string().regex(/^#[0-9a-fA-F]{6}$/) },
    executar: async ({ sb }, a) => {
      const t = await tarefas.buscarTarefa(sb, a.tarefaId)
      if (!t?.lista.espacoId) throw new Error('Essa tarefa não está num espaço com etiquetas.')
      await etiquetas.mudar(sb, t.lista.espacoId, a.nomeAtual, a.nome, a.cor)
      return { ok: true }
    },
  }),

  definir({
    nome: 'personalizar_aparencia',
    descricao: 'Muda cor (#RRGGBB), efeito (solido, vidro ou degrade com cor2) e ícone de um espaço, pasta, lista, etiqueta, status, campo personalizado ou cliente, como o seletor de cor e ícone da plataforma. Ícone é o nome no lucide (ex.: rocket) ou "nenhum"; só espaço, pasta, lista e campo têm ícone. Só o que for informado muda.',
    escrita: true,
    entrada: {
      tipo: z.enum(['espaco', 'pasta', 'lista', 'etiqueta', 'status', 'campo', 'cliente']),
      id: id('Id do item'),
      cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      efeito: z.enum(['solido', 'vidro', 'degrade']).optional(),
      cor2: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Segunda cor do degradê'),
      icone: z.string().max(37).optional(),
    },
    executar: async ({ sb, userId }, a) => {
      await aparencia.personalizar(sb, userId, a)
      return { ok: true }
    },
  }),

  definir({
    nome: 'lancar_tempo',
    descricao: 'Lança tempo trabalhado numa tarefa, em nome da pessoa dona do token (igual ao lançamento manual na tarefa). Entra no foco de relatorio_projetos. Dia AAAA-MM-DD; minutos de 1 a 1440.',
    escrita: true,
    entrada: { tarefaId: id('Tarefa'), data: data('Dia trabalhado'), minutos: z.number().int().min(1).max(1440), nota: z.string().max(300).optional() },
    executar: async ({ sb }, a) => {
      await (await import('@/servicos/tempo')).lancarTempo(sb, a.tarefaId, a.data, a.minutos, a.nota?.trim() || null)
      return { ok: true, lancado: formatarDuracao(a.minutos * 60) }
    },
  }),

  definir({
    nome: 'desarquivar_tarefa',
    descricao: 'Desfaz o arquivamento de uma tarefa: ela volta para a lista com as subtarefas que foram arquivadas junto (as arquivadas antes continuam arquivadas).',
    escrita: true,
    entrada: { tarefaId: id('Tarefa arquivada') },
    executar: async ({ sb }, a) => ({ ok: true, tarefasDeVolta: await tarefas.desarquivarTarefa(sb, a.tarefaId) }),
  }),

  definir({
    nome: 'mover_tarefa',
    descricao: 'Move uma tarefa (com as subtarefas) para outra lista (id de listar_arvore). Se o status atual não existir na lista nova, ela vai para o primeiro status "a fazer" de lá. Subtarefa movida vira tarefa principal na lista nova.',
    escrita: true,
    entrada: { tarefaId: id('Tarefa'), listaId: id('Lista de destino') },
    executar: async ({ sb }, a) => {
      await tarefas.moverParaLista(sb, a.tarefaId, a.listaId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'arquivar_tarefa',
    descricao: 'Arquiva uma tarefa criada por engano (com as subtarefas): ela some das listas, mas continua guardada no banco, nada é apagado de verdade. Use só quando a pessoa pedir.',
    escrita: true,
    entrada: { tarefaId: id('Id da tarefa-mãe a arquivar') },
    executar: async ({ sb }, a) => {
      await tarefas.arquivarTarefas(sb, [a.tarefaId])
      return { ok: true }
    },
  }),

  definir({
    nome: 'definir_valor_campo',
    descricao: 'Grava o valor de um campo personalizado numa tarefa (null limpa). O campo precisa estar ligado à lista da tarefa.',
    escrita: true,
    entrada: { tarefaId: id('Id da tarefa'), campoId: id('Id do campo'), valor: valorCampo },
    executar: async ({ sb }, a) => {
      await campos.salvarValorDoCampo(sb, a.tarefaId, a.campoId, a.valor as Json)
      return { ok: true }
    },
  }),


  definir({
    nome: 'listar_documentos',
    descricao: 'Lista os documentos que você pode ver (título, dono, quem vê, cliente e listas em que estão). Com listaId, só os daquela lista.',
    escrita: false,
    entrada: { listaId: id('Id da lista (opcional)').optional() },
    executar: async ({ sb }, a) => {
      const docs = a.listaId ? await documentos.listarDocumentosDaLista(sb, a.listaId) : await documentos.listarDocumentos(sb)
      return docs.filter((d) => !d.arquivadoEm).map((d) => ({ id: d.id, titulo: d.titulo, dono: d.donoNome, quemVe: d.visibilidade, cliente: d.clienteNome, clienteVe: d.clienteVisivel, wiki: d.wiki, listas: d.listas, atualizadoEm: d.atualizadoEm }))
    },
  }),

  definir({
    nome: 'buscar_documento',
    descricao: 'Abre um documento: páginas (em árvore) e o texto de uma página (a primeira, ou paginaId). O texto sai simples, sem formatação.',
    escrita: false,
    entrada: { documentoId: id('Id do documento'), paginaId: id('Id da página (opcional)').optional() },
    executar: async ({ sb }, a) => {
      const doc = await documentos.buscarDocumento(sb, a.documentoId)
      if (!doc) throw new Error('Documento não encontrado ou sem acesso')
      const ordem = arvoreDePaginas(doc.paginas)
      const alvo = ordem.find((p) => p.id === a.paginaId) ?? ordem[0]
      const pagina = alvo ? await documentos.buscarPagina(sb, alvo.id) : null
      return {
        id: doc.resumo.id,
        titulo: doc.resumo.titulo,
        quemVe: doc.resumo.visibilidade,
        cliente: doc.resumo.clienteNome,
        clienteVe: doc.resumo.clienteVisivel,
        listas: doc.resumo.listas,
        paginas: ordem.map((p) => ({ id: p.id, titulo: p.titulo || '(sem título)', nivel: p.nivel })),
        pagina: pagina ? { id: pagina.id, titulo: pagina.titulo, texto: descricaoParaTexto(conteudoAtual(pagina)) } : null,
      }
    },
  }),

  definir({
    nome: 'criar_documento',
    descricao: 'Cria um documento (com texto inicial opcional). Com listaId ele já nasce vinculado à lista. quemVe: "team" (equipe toda, padrão) ou "private" (só quem tem o token). Para o cliente ver, informe clienteId e clienteVe=true.',
    escrita: true,
    entrada: {
      titulo: z.string().min(1).max(200),
      texto: z.string().max(100000).optional().describe('Texto da primeira página; quebras de linha viram parágrafos'),
      listaId: id('Lista onde o documento fica vinculado').optional(),
      quemVe: z.enum(['team', 'private']).optional(),
      clienteId: id('Cliente do documento').optional(),
      clienteVe: z.boolean().optional().describe('O cliente pode ver (somente leitura, no portal)'),
    },
    executar: async ({ sb, userId }, a) => {
      const novo = await documentos.criarDocumento(sb, userId, { titulo: a.titulo, texto: a.texto, listaId: a.listaId, visibilidade: a.quemVe, clienteId: a.clienteId ?? null, clienteVisivel: a.clienteVe })
      return { id: novo }
    },
  }),

  definir({
    nome: 'atualizar_documento',
    descricao: 'Muda título, arquivamento, quem vê (team/private), cliente e se ele vê; vincula ou desvincula de uma lista. Desvincular não apaga o documento.',
    escrita: true,
    entrada: {
      documentoId: id('Id do documento'),
      titulo: z.string().min(1).max(200).optional(),
      arquivado: z.boolean().optional(),
      quemVe: z.enum(['team', 'private']).optional(),
      clienteId: id('Cliente do documento').nullable().optional(),
      clienteVe: z.boolean().optional(),
      vincularListaId: id('Vincular a esta lista').optional(),
      desvincularListaId: id('Desvincular desta lista').optional(),
    },
    executar: async ({ sb }, a) => {
      await documentos.atualizarDocumento(sb, a.documentoId, { titulo: a.titulo, arquivado: a.arquivado, visibilidade: a.quemVe, clienteId: a.clienteId, clienteVisivel: a.clienteVe })
      if (a.vincularListaId) await documentos.vincularLista(sb, a.documentoId, a.vincularListaId)
      if (a.desvincularListaId) await documentos.desvincularLista(sb, a.documentoId, a.desvincularListaId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'criar_pagina_documento',
    descricao: 'Cria uma página (ou subpágina, com paiId) num documento, com texto inicial opcional.',
    escrita: true,
    entrada: { documentoId: id('Id do documento'), titulo: z.string().max(200), paiId: id('Página-mãe (opcional)').optional(), texto: z.string().max(100000).optional() },
    executar: async ({ sb, userId }, a) => {
      const pagina = await documentos.criarPagina(sb, a.documentoId, a.paiId ?? null, a.titulo)
      if (a.texto) await anexarTexto(sb, userId, pagina, a.texto)
      return { id: pagina }
    },
  }),

  definir({
    nome: 'atualizar_pagina_documento',
    descricao: 'Muda o título de uma página e/ou ACRESCENTA texto ao fim dela (não substitui o que já existe, para não apagar o que outras pessoas escreveram).',
    escrita: true,
    entrada: { paginaId: id('Id da página'), titulo: z.string().max(200).optional(), acrescentarTexto: z.string().max(100000).optional() },
    executar: async ({ sb, userId }, a) => {
      if (a.titulo !== undefined) await documentos.atualizarPagina(sb, a.paginaId, { titulo: a.titulo })
      if (a.acrescentarTexto) await anexarTexto(sb, userId, a.paginaId, a.acrescentarTexto)
      return { ok: true }
    },
  }),

  definir({
    nome: 'comentar',
    descricao: 'Comenta numa tarefa. Por padrão o comentário é interno (o cliente não vê).',
    escrita: true,
    entrada: { tarefaId: id('Id da tarefa'), texto: z.string().min(1).max(10000), interno: z.boolean().default(true) },
    executar: async ({ sb }, a) => {
      await criarComentario(sb, { tarefaId: a.tarefaId, texto: a.texto, interno: a.interno, mencoes: [], anexos: [] })
      return { ok: true }
    },
  }),
  definir({
    nome: 'checklist_tarefa',
    descricao: 'Itens do checklist de uma tarefa (texto e se está feito).',
    escrita: false,
    entrada: { tarefaId: id('Id da tarefa') },
    executar: async ({ sb }, a) => ({ itens: await lerChecklist(sb, a.tarefaId) }),
  }),
  definir({
    nome: 'definir_checklist',
    descricao: 'Grava o checklist de uma tarefa. Envie a lista COMPLETA: o que não vier sai. Leia antes com checklist_tarefa.',
    escrita: true,
    entrada: { tarefaId: id('Id da tarefa'), itens: z.array(z.object({ texto: z.string().min(1).max(300), feito: z.boolean().optional() })).max(100) },
    executar: async ({ sb, userId }, a) => {
      await definirChecklist(sb, userId, a.tarefaId, a.itens)
      return { ok: true }
    },
  }),
  definir({
    nome: 'listar_lembretes',
    descricao: 'Lembretes da pessoa dona do token: os que são para ela e os que ela criou para outras. Datas em ISO.',
    escrita: false,
    entrada: {},
    executar: async ({ sb, userId }) => atalhos.listarLembretes(sb, userId),
  }),
  definir({
    nome: 'criar_lembrete',
    descricao: 'Cria um lembrete com dia e hora (fuso de Belém), para quem está usando ou para outra pessoa da equipe (ids em listar_equipe).',
    escrita: true,
    entrada: {
      titulo: z.string().min(1).max(200),
      descricao: z.string().max(4000).optional(),
      dia: data('Dia do lembrete'),
      hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe('Hora (HH:MM)'),
      paraId: id('Quem recebe (padrão: a própria pessoa)').optional(),
      avisarAntesMinutos: z.union([z.literal(0), z.literal(10), z.literal(60), z.literal(1440)]).optional().describe(ANTECEDENCIAS.map(([m, n]) => `${m} = ${n}`).join(', ')),
    },
    executar: async ({ sb, userId }, a) => {
      const l = await atalhos.criarLembrete(sb, userId, { titulo: a.titulo, descricao: a.descricao, quando: instante(a.dia, a.hora).toISOString(), antes: a.avisarAntesMinutos, para: a.paraId })
      return { lembreteId: l.id }
    },
  }),
  definir({
    nome: 'concluir_lembrete',
    descricao: 'Marca um lembrete como concluído (não apaga).',
    escrita: true,
    entrada: { lembreteId: id('Id do lembrete (listar_lembretes)') },
    executar: async ({ sb, userId }, a) => {
      await atalhos.alterarLembrete(sb, userId, a.lembreteId, { feitoEm: new Date().toISOString() })
      return { ok: true }
    },
  }),
  definir({
    nome: 'listar_notas',
    descricao: 'Notas do bloco de notas pessoal de quem está usando.',
    escrita: false,
    entrada: {},
    executar: async ({ sb, userId }) => atalhos.lerMinhasNotas(sb, userId),
  }),
  definir({
    nome: 'criar_nota',
    descricao: 'Cria uma nota no bloco de notas pessoal de quem está usando.',
    escrita: true,
    entrada: { titulo: z.string().max(200), texto: z.string().max(20_000) },
    executar: async ({ sb, userId }, a) => {
      const nota = { id: crypto.randomUUID(), titulo: a.titulo, texto: a.texto, em: new Date().toISOString() }
      await atalhos.gravarMinhasNotas(sb, userId, [nota, ...(await atalhos.lerMinhasNotas(sb, userId))])
      return { notaId: nota.id }
    },
  }),
  definir({
    nome: 'ver_organograma',
    descricao: 'Equipe ativa com o cargo de cada pessoa e a quem responde.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      const { pessoas, organograma } = await atalhos.lerPerfis(sb)
      return pessoas.map((p) => ({ id: p.id, nome: p.nome, cargo: organograma[p.id]?.cargo ?? '', respondeA: organograma[p.id]?.chefe ?? null }))
    },
  }),
  definir({
    nome: 'automacoes_lista',
    descricao: 'Regras de automação de uma lista e se estão ligadas. Criar e mudar regras é só na tela (botão "Automatizar" da lista).',
    escrita: false,
    entrada: { listaId: id('Id da lista') },
    executar: async ({ sb }, a) => ({ regras: await lerAutomacoes(sb, a.listaId) }),
  }),

  definir({
    nome: 'ver_painel_local',
    descricao: 'Cartões da Visão geral de um espaço ou de uma pasta (ids de listar_arvore) e os modelos de cartão disponíveis. salvo=false: ninguém mexeu ainda e os cartões são os padrão.',
    escrita: false,
    entrada: { tipo: z.enum(['espaco', 'pasta']), localId: id('Id do espaço ou da pasta') },
    executar: async ({ sb }, a) => ({
      ...(await lerPainel(sb, { tipo: a.tipo, id: a.localId })),
      modelos: MODELOS.map((m) => ({ nome: m.nome, descricao: m.descricao, cartao: m.cartao })),
    }),
  }),
  definir({
    nome: 'salvar_cartao_painel',
    descricao: 'Cria um cartão no painel de um espaço ou pasta, ou ajusta um existente (informe o id de ver_painel_local; só o que você mandar muda). Gráfico: tipo "grafico" com forma, dimensao (status, prioridade, responsavel, cliente, etiqueta, lista, data ou campo:<id>), op e medida (tarefas, tempo, estimativa ou campo:<id>). No filtro, status usa os ids da tela (pendente, progresso, aprovacao, publicado), cliente o id e lista o nome. Não exclui cartões.',
    escrita: true,
    entrada: {
      tipo: z.enum(['espaco', 'pasta']),
      localId: id('Id do espaço ou da pasta'),
      cartao: z.object({
        id: z.string().max(40).optional().describe('Só para ajustar um cartão que já existe'),
        tipo: z.enum(TIPOS_CARTAO).optional().describe('Obrigatório num cartão novo'),
        titulo: z.string().max(120).optional(),
        w: z.union([z.literal(3), z.literal(4), z.literal(6), z.literal(8), z.literal(12)]).optional().describe('Largura em 12 colunas'),
        h: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional().describe('Altura: baixa, média, alta'),
        forma: z.enum(FORMAS).optional(),
        dimensao: z.string().max(80).optional(),
        dataCampo: z.enum(['due', 'start', 'criada']).optional(),
        intervalo: z.enum(['dia', 'semana', 'mes']).optional(),
        op: z.enum(OPERACOES).optional(),
        medida: z.string().max(80).optional(),
        ordem: z.enum(['prazo', 'prioridade', 'criacao']).optional(),
        texto: z.string().max(20000).optional().describe('Texto do cartão de notas'),
        servico: z.enum(SERVICOS).optional(),
        url: z.string().max(2000).optional().describe('Endereço https do cartão de inserção'),
        filtro: z.object({
          lista: z.string().optional(), cliente: z.string().optional(), status: z.string().optional(), prioridade: z.enum(PRIORIDADES).optional(),
          responsavel: z.string().optional(), etiqueta: z.string().optional(), periodo: z.enum(PERIODOS).optional(), concluidas: z.boolean().optional(), subtarefas: z.boolean().optional(),
        }).optional(),
      }),
    },
    executar: async ({ sb, userId }, a) => {
      if (a.cartao.url) {
        const r = urlDeInsercao(a.cartao.servico ?? 'url', a.cartao.url)
        if ('erro' in r) throw new Error(r.erro)
      }
      return { cartao: await salvarCartao(sb, userId, { tipo: a.tipo, id: a.localId }, a.cartao) }
    },
  }),

  definir({
    nome: 'listar_lancamentos',
    descricao: 'Lançamentos financeiros (entradas e despesas) de um mês, do mais recente ao mais antigo. Só o admin tem acesso. Valores em reais.',
    escrita: false,
    entrada: { mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe('Mês (AAAA-MM); padrão: o mês atual') },
    executar: async ({ sb }, a) => {
      const { de, ate } = limitesDoMes(lerMes(a.mes, dataDeHoje(new Date())))
      return (await financeiro.listarLancamentos(sb, de, ate)).map((l) => ({ id: l.id, tipo: l.tipo, categoria: l.categoria, descricao: l.descricao, valor: l.centavos / 100, data: l.data, pago: l.pago, cliente: l.clienteNome }))
    },
  }),

  definir({
    nome: 'resumo_banco_financeiro',
    descricao: 'O que o bot do Mercado Pago enviou, num mês: saldo disponível, reservas, Cofrinhos e cartão (última posição), receitas, despesas, resultado, guardado, despesas por categoria, gastos que se repetem e quando foi o último envio. Somente consulta. Só o dono do financeiro. Valores em reais; null = o bot não informou.',
    escrita: false,
    entrada: { mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe('Mês (AAAA-MM); padrão: o mês atual'), ver: z.enum(['todos', 'empresarial', 'pessoal']).default('todos') },
    executar: async ({ sb }, a) => {
      await soDonoDoFinanceiro(sb)
      const mes = lerMes(a.mes, dataDeHoje(new Date()))
      const todos = noContexto(await financeiroBanco.listarMovimentos(sb, `${ultimosMeses(mes, 7)[0]}-01`), a.ver)
      const doMes = todos.filter((m) => m.data.startsWith(mes))
      const foto = await financeiroBanco.ultimoRetrato(sb)
      const reais = (c: number | null | undefined) => (c === null || c === undefined ? null : c / 100)
      const r = resumoBanco(doMes)
      return {
        mes, ultimoEnvio: await financeiroBanco.ultimoEnvio(sb),
        posicao: foto && { momento: foto.momento, disponivel: reais(foto.disponivel), reservado: reais(foto.reservado), cofrinhos: foto.cofrinhos?.map((c) => ({ nome: c.nome, saldo: reais(c.saldoCentavos), meta: reais(c.metaCentavos) })) ?? null, faturaAtual: reais(foto.cartao?.faturaAtualCentavos), vencimentoDaFatura: foto.cartao?.vencimento ?? null },
        totais: doMes.length ? { receitas: reais(r.receitas), despesas: reais(r.despesas), resultado: reais(r.resultado), guardado: reais(r.guardado), retirado: reais(r.resgatado), transacoes: r.transacoes } : null,
        despesasPorCategoria: porCategoria(doMes, 'despesa').map((c) => ({ categoria: c.categoria, valor: c.centavos / 100, quantidade: c.n })),
        seRepetem: recorrentes(todos).slice(0, 15).map((x) => ({ nome: x.nome, valor: x.centavos / 100, dia: x.dia })),
      }
    },
  }),

  definir({
    nome: 'listar_movimentos_banco',
    descricao: 'Movimentações enviadas pelo bot do Mercado Pago, da mais recente para a mais antiga, com filtros. Somente consulta. Só o dono do financeiro. Valores em reais.',
    escrita: false,
    entrada: {
      de: data('Desde quando'), ate: data('Até quando').optional(),
      tipo: z.enum(['receita', 'despesa', 'transferencia', 'guardado', 'resgate', 'fatura']).optional(),
      busca: z.string().max(80).optional().describe('Trecho da descrição, estabelecimento ou categoria'),
      limite: z.number().int().min(1).max(500).default(100),
    },
    executar: async ({ sb }, a) => {
      await soDonoDoFinanceiro(sb)
      const q = a.busca?.toLowerCase()
      const lista = (await financeiroBanco.listarMovimentos(sb, a.de)).filter((m) => (!a.ate || m.data <= a.ate) && (!a.tipo || m.tipo === a.tipo) && (!q || `${m.descricao} ${m.estabelecimento} ${m.categoria}`.toLowerCase().includes(q)))
      return { total: lista.length, somaEmReais: lista.reduce((s, m) => s + m.centavos, 0) / 100, movimentos: lista.slice(0, a.limite).map((m) => ({ data: m.data, hora: m.hora, nome: m.estabelecimento || m.descricao, valor: m.centavos / 100, tipo: m.tipo, categoria: m.categoria || null, uso: m.escopo, situacao: m.situacao })) }
    },
  }),

  definir({
    nome: 'projecao_financeira',
    descricao: 'Projeção de faturamento dos próximos 6 meses (conservador, mantendo o ritmo e acelerando 10 pontos ao mês), a partir do faturamento dos meses fechados, do que está a receber e do CRM. É estimativa. Só o dono do financeiro. Valores em reais.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      await soDonoDoFinanceiro(sb)
      const atual = dataDeHoje(new Date()).slice(0, 7)
      const meses = ultimosMeses(atual, 7)
      const [movs, lancs, previsoes] = await Promise.all([financeiroBanco.listarMovimentos(sb, `${meses[0]}-01`), financeiroBanco.listarLancamentosComVinculo(sb, `${meses[0]}-01`), financeiroBanco.listarPrevisoes(sb)])
      const serie = faturamentoPorMes(movs, lancs, meses.slice(0, 6))
      const p = projetarCaixa(serie, atual, lancs, previsoes)
      const reais = (c: number) => c / 100
      return {
        historico: meses.slice(0, 6).map((mes, i) => ({ mes, faturamento: serie[i] === null ? null : reais(serie[i]!) })),
        ritmoAoMesPct: p.ritmo === null ? null : Math.round(p.ritmo * 1000) / 10, poucoHistorico: p.poucoHistorico,
        proximos: p.meses.map((m) => ({ mes: m.mes, jaPrevisto: reais(m.previsto), conservador: reais(m.conservador), mantendo: reais(m.manter), acelerando: reais(m.acelerar) })),
        baixasSugeridas: conciliar(lancs, movs).baixas.length,
      }
    },
  }),

  definir({
    nome: 'listar_previsoes_crm',
    descricao: 'Vendas previstas (CRM) do financeiro: valor por mês, chance de fechar, primeiro recebimento, meses e situação. Só o dono do financeiro.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      await soDonoDoFinanceiro(sb)
      return (await financeiroBanco.listarPrevisoes(sb)).map((p) => ({ id: p.id, nome: p.nome, cliente: p.clienteNome, valorPorMes: p.centavos / 100, chancePct: p.probabilidade, primeiroRecebimento: p.data, meses: p.meses, situacao: p.situacao }))
    },
  }),

  definir({
    nome: 'salvar_previsao_crm',
    descricao: 'Registra ou atualiza uma venda prevista no financeiro (só o dono). Com previsaoId atualiza. Não movimenta dinheiro. Não há exclusão por aqui.',
    escrita: true,
    entrada: {
      previsaoId: id('Previsão (de listar_previsoes_crm)').optional(),
      nome: z.string().trim().min(1).max(120),
      valorPorMes: z.number().positive().max(999999999),
      chancePct: z.number().int().min(0).max(100).default(50),
      primeiroRecebimento: data('Primeiro recebimento'),
      meses: z.number().int().min(1).max(36).default(1),
      situacao: z.enum(['aberta', 'ganha', 'perdida']).default('aberta'),
      clienteId: id('Cliente').optional(),
    },
    executar: async ({ sb }, a) => {
      await soDonoDoFinanceiro(sb)
      const linha = { name: a.nome, amount_cents: Math.round(a.valorPorMes * 100), probability: a.chancePct, expected_on: a.primeiroRecebimento, months: a.meses, status: a.situacao, ...(a.clienteId ? { client_id: a.clienteId } : {}) }
      const q = a.previsaoId ? sb.from('finance_pipeline').update(linha).eq('id', a.previsaoId) : sb.from('finance_pipeline').insert(linha)
      const { data: salvo, error } = await q.select('id').single()
      if (error) throw new Error(error.message)
      return { previsaoId: salvo.id }
    },
  }),

  definir({
    nome: 'resumir_financeiro',
    descricao: 'Resumo do mês: entradas e despesas PAGAS, saldo (só o que foi pago), a receber, a pagar, previsto (pago + pendente) e, por categoria, previsto, pago e pendente. Traz também a margem de lucro do mês (margemLiquidaPct e margemContribuicaoPct, em %; receita e despesas contam o que foi pago e o que ainda vai ser recebido/pago; a contribuição desconta só tráfego pago, freelancers e equipe) e a margem por cliente. Só o admin tem acesso. Valores em reais.',
    escrita: false,
    entrada: { mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe('Mês (AAAA-MM); padrão: o mês atual') },
    executar: async ({ sb }, a) => {
      const mes = lerMes(a.mes, dataDeHoje(new Date()))
      const { de, ate } = limitesDoMes(mes)
      const lancs = await financeiro.listarLancamentos(sb, de, ate)
      const r = resumir(lancs)
      const reais = (c: number) => c / 100
      const margemEmReais = (itens?: typeof lancs, pronta?: ReturnType<typeof calcularMargens>) => {
        const x = pronta ?? calcularMargens(itens ?? [])
        const arred = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10)
        return { receita: reais(x.receita), despesas: reais(x.despesas), lucro: reais(x.lucro), margemLiquidaPct: arred(x.margemLiquida), despesasDiretas: reais(x.diretas), contribuicao: reais(x.contribuicao), margemContribuicaoPct: arred(x.margemContribuicao) }
      }
      return { mes, entradas: reais(r.entradas), despesas: reais(r.despesas), saldo: reais(r.saldo), aReceber: reais(r.aReceber), aPagar: reais(r.aPagar), previsto: reais(r.previsto), margem: margemEmReais(lancs), margemPorCliente: margensPorCliente(lancs).map((c) => ({ cliente: c.clienteNome, ...margemEmReais(undefined, c.margens) })), porCategoria: r.porCategoria.map((c) => ({ tipo: c.tipo, categoria: c.categoria, previsto: reais(c.centavos), pago: reais(c.pagos), pendente: reais(c.pendentes) })) }
    },
  }),

  definir({
    nome: 'criar_lancamento',
    descricao: `Cria um lançamento financeiro (só o admin). tipo: entrada ou saida (despesa). Categorias sugeridas — entrada: ${CATEGORIAS.entrada.join(', ')}; saida: ${CATEGORIAS.saida.join(', ')}. Valor em reais (positivo). repetirMeses > 1 repete todo mês (os próximos ficam pendentes).`,
    escrita: true,
    entrada: {
      tipo: z.enum(TIPOS_LANCAMENTO),
      categoria: z.string().min(1).max(60),
      valor: z.number().positive().max(999999999),
      data: data('Data do lançamento'),
      descricao: z.string().max(200).optional(),
      pago: z.boolean().default(true).describe('Já recebido/pago'),
      clienteId: id('Cliente ligado ao lançamento').optional(),
      repetirMeses: z.number().int().min(1).max(36).default(1),
    },
    executar: async ({ sb }, a) => ({ criados: await financeiro.criarLancamentos(sb, { tipo: a.tipo, categoria: a.categoria, descricao: a.descricao ?? '', centavos: Math.round(a.valor * 100), data: a.data, pago: a.pago, clienteId: a.clienteId ?? null }, a.repetirMeses) }),
  }),

  definir({
    nome: 'atualizar_lancamento',
    descricao: 'Corrige um lançamento financeiro (só o admin): marcar como pago ou pendente, valor (reais), data, categoria, descrição, tipo ou cliente. Só os campos informados mudam. Id de listar_lancamentos. Não há exclusão por aqui.',
    escrita: true,
    entrada: {
      lancamentoId: id('Lançamento (id de listar_lancamentos)'),
      pago: z.boolean().optional(),
      valor: z.number().positive().max(999999999).optional().describe('Reais'),
      data: data('Nova data').optional(),
      categoria: z.string().min(1).max(60).optional(),
      descricao: z.string().max(200).optional(),
      tipo: z.enum(TIPOS_LANCAMENTO).optional(),
      clienteId: id('Cliente ligado (use null para tirar)').nullable().optional(),
    },
    executar: async ({ sb }, a) => {
      const { lancamentoId, valor, ...resto } = a
      if (valor === undefined && !Object.values(resto).some((v) => v !== undefined)) throw new Error('Nada para alterar.')
      await financeiro.atualizarLancamento(sb, lancamentoId, { ...resto, ...(valor !== undefined ? { centavos: Math.round(valor * 100) } : {}) })
      return { ok: true }
    },
  }),

  definir({
    nome: 'listar_funis',
    descricao: 'Funis visuais da equipe (nome, id e quando mudou).',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => (await telas.listarTelas(sb, 'funil')).map((f) => ({ id: f.id, nome: f.titulo, atualizadoEm: f.atualizadoEm })),
  }),

  definir({
    nome: 'calcular_funil',
    descricao: 'Etapas, ligações (taxa de conversão) e o resultado calculado de um funil: visitantes por etapa, leads (etapas Formulário e WhatsApp; a de WhatsApp depois de um formulário não conta de novo), vendas, receita, lucro, custo por lead (cpl) e por venda (cac), ROAS e conversão de entrada em venda (conversao em fração 0 a 1; conversaoPercentual em %). Sem investimento, cpl e cac vêm null. Valores em reais.',
    escrita: false,
    entrada: { funilId: id('Id do funil') },
    executar: async ({ sb }, a) => {
      const tela = await telas.buscarTela(sb, 'funil', a.funilId)
      if (!tela) throw new Error('Funil não encontrado.')
      const d = lerDadosFunil(tela.dados)
      const r = calcularFunil(d)
      return {
        nome: tela.titulo,
        etapas: d.nos.map((n) => ({ id: n.id, nome: n.nome, tipo: n.tipo, visitantes: r.nos[n.id].visitantes, investimento: n.custo, receita: r.nos[n.id].receita })),
        ligacoes: d.ligacoes.map((l) => ({ de: l.de, para: l.para, taxaPercentual: l.taxa, pessoas: r.fluxo[l.id] })),
        // conversao = fração (0 a 1), como na tela; conversaoPercentual = o mesmo em %.
        totais: { ...r.totais, conversaoPercentual: r.totais.conversao === null ? null : Math.round(r.totais.conversao * 10_000) / 100 },
      }
    },
  }),

  definir({
    nome: 'listar_quadros',
    descricao: 'Quadros brancos da equipe (nome, id e quando mudou). O desenho em si só existe na tela.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => (await telas.listarTelas(sb, 'quadro')).map((q) => ({ id: q.id, nome: q.titulo, atualizadoEm: q.atualizadoEm })),
  }),

  definir({
    nome: 'relatorio_projetos',
    descricao: 'Painel de foco dos projetos. Projetos é uma lista: cada tarefa principal é um projeto (normalmente um cliente) e as subtarefas são as entregas. Por projeto: tempo investido no período e no total, fatia do tempo, subtarefas concluídas (no total e no período), em andamento, pendentes, atrasadas, última atividade e situação (em foco / precisa de atenção = tarefas abertas sem tempo nem entrega em 7 dias). Com listaId, faz o mesmo painel para outra lista (uma linha por tarefa principal). Conta só tarefas sem subtarefas (a tarefa-mãe é agrupamento).',
    escrita: false,
    entrada: {
      dias: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional().describe('Período em dias; padrão 30'),
      quem: z.enum(['eu', 'equipe']).optional().describe('Tempo só da pessoa dona do token (padrão) ou da equipe toda'),
      listaId: id('Outra lista para o mesmo painel (padrão: a lista Projetos)').optional(),
    },
    executar: async ({ sb, userId }, a) => {
      const projetos = a.listaId ? null : await listaDeProjetos(sb)
      if (!a.listaId && !projetos) throw new Error('Os projetos ainda não foram configurados (aba Projetos, botão "Configurar Projetos").')
      const listaId = a.listaId ?? projetos!.id
      const p = await painelDoEscopo(sb, { listaId, cor: '' }, { dias: a.dias ?? 30, usuarioId: a.quem === 'equipe' ? null : userId, agora: new Date() })
      const horas = (s: number) => Math.round((s / 3600) * 10) / 10
      return {
        listaId,
        desde: p.inicioPeriodo,
        totais: { ...p.totais, horasPeriodo: horas(p.totais.segundosPeriodo), horasTotal: horas(p.totais.segundosTotal), tempoPeriodo: formatarDuracao(p.totais.segundosPeriodo) },
        linhas: p.linhas.map((l) => ({
          tarefaId: l.id, nome: l.nome, detalhe: l.detalhe, horasPeriodo: horas(l.segundosPeriodo), horasTotal: horas(l.segundosTotal), participacaoPercentual: Math.round(l.participacao * 100),
          total: l.total, concluidas: l.concluidas, concluidasPeriodo: l.concluidasPeriodo, emAndamento: l.emAndamento, pendentes: l.pendentes, atrasadas: l.atrasadas, ultimaAtividade: l.ultimaAtividade, situacao: l.saude,
        })),
        horasPorSemana: p.semanas.map((s) => ({ semana: s.inicio, horas: horas(s.segundos) })),
      }
    },
  }),

  definir({
    nome: 'atualizar_conteudo_post',
    descricao: 'Troca a LEGENDA (o texto que vai na publicação), a ideia e/ou o objetivo de um post de conteúdo que já existe (inclusive já agendado: a legenda é lida na hora de publicar, então a nova vale). Só envie o que muda. Não confunda com a descrição da tarefa (atualizar_tarefa), que é só anotação da equipe e NÃO é publicada. As hashtags fixas do cliente entram sozinhas ao publicar no Instagram (hashtags_cliente): escreva só as do post. Atenção: se o cliente já respondeu a aprovação (aprovado ou pedido de ajuste), a plataforma cria uma versão nova do post, que volta para "aguardando" aprovação; mostre isso à pessoa antes.',
    escrita: true,
    entrada: { tarefaId: id('Post (id da tarefa do post)'), legenda: z.string().min(1).max(2200).optional().describe('Nova legenda, SEM as hashtags fixas do cliente (entram sozinhas no fim, depois de uma linha em branco)'), ideia: z.string().max(2000).optional(), objetivo: z.string().max(2000).optional(), semHashtags: z.boolean().optional().describe('true = não acrescentar as hashtags do cliente') },
    executar: async ({ sb }, a) => {
      const post = await conteudoSvc.buscarConteudo(sb, a.tarefaId)
      if (!post) throw new Error('Essa tarefa não é um post de conteúdo.')
      const atual = post.versoes.find((v) => v.numero === post.versaoAtual)
      let legenda = a.legenda ?? atual?.legenda ?? ''
      let hashtags: string[] = []
      if (a.legenda && !a.semHashtags) {
        const { data: t } = await sb.from('tasks').select('client_id').eq('id', a.tarefaId).single()
        if (t?.client_id) ({ legenda, hashtags } = await legendaComHashtags(sb, t.client_id, plataformaDoFormato(post.formato), a.legenda))
      }
      const versao = await conteudoSvc.salvarTexto(sb, a.tarefaId, { ideia: a.ideia ?? atual?.ideia ?? '', objetivo: a.objetivo ?? atual?.objetivo ?? '', legenda })
      return { ok: true, versao, hashtagsNaLegenda: hashtags, aviso: versao !== post.versaoAtual ? 'O post já tinha resposta do cliente: foi criada a versão ' + versao + ' e ela volta para aprovação.' : undefined }
    },
  }),

  definir({
    nome: 'situacao_publicacao_post',
    descricao: 'Agendamento e publicação de um post de conteúdo (tarefa da lista de conteúdo) no Instagram/Facebook: aprovação do cliente, dia e hora, redes, situação (agendado, publicado, falhou e o motivo) e os links publicados.',
    escrita: false,
    entrada: { tarefaId: id('Post (id da tarefa da lista de conteúdo)') },
    executar: async ({ sb }, a) => {
      const [post, pub] = await Promise.all([conteudoSvc.buscarConteudo(sb, a.tarefaId), conteudoSvc.buscarPublicacao(sb, a.tarefaId)])
      if (!post || !pub) throw new Error('Post de conteúdo não encontrado (ou falta a migration de publicação).')
      return { formato: post.formato, aprovacao: post.aprovacao, versao: post.versaoAtual, publicarEm: pub.em, redes: pub.alvos, collab: pub.collabs, reelsDeTeste: pub.teste === 'MANUAL' ? 'manual' : pub.teste === 'SS_PERFORMANCE' ? 'automatico' : null, modo: pub.modo, status: pub.status, erro: pub.erro, instagram: pub.igLink, facebook: pub.fbLink, cliente: pub.cliente?.nome }
    },
  }),

  definir({
    nome: 'publicar_post_agora',
    descricao: 'PUBLICA JÁ um post de conteúdo (sem esperar o horário nem a aprovação do cliente). Ação irreversível e pública: use SÓ quando a pessoa pediu explicitamente para publicar agora, e confirme com ela o post, a legenda e a rede antes. reelsDeTeste (manual ou automatico) publica como Reels de teste do Instagram (só formato reels, só Instagram, sem collab). Se o vídeo ainda estiver processando no Instagram, a publicação termina sozinha em alguns minutos (status publicando). Para publicar num horário, use agendar_post.',
    escrita: true,
    entrada: {
      tarefaId: id('Post (id da tarefa da lista de conteúdo)'),
      redes: z.array(z.enum(['instagram', 'facebook', 'google'])).min(1).describe('Onde publicar'),
      reelsDeTeste: z.enum(['manual', 'automatico']).optional().describe('Publica como Reels de teste: manual = a pessoa libera aos seguidores pelo aplicativo; automatico = o Instagram libera sozinho se for bem'),
    },
    executar: async ({ sb }, a) => {
      const teste = a.reelsDeTeste ? ESTRATEGIA_POR_NOME[a.reelsDeTeste] : null
      const problema = await conteudoSvc.problemaParaPublicar(sb, a.tarefaId, a.redes, undefined, teste)
      if (problema) throw new Error(problema)
      await conteudoSvc.agendarPost(sb, a.tarefaId, { em: new Date().toISOString(), alvos: a.redes, modo: 'direto', enviarAoCliente: false, teste })
      const { publicarPost } = await import('@/servicos/publicacao-meta')
      const r = await publicarPost(a.tarefaId, { forcar: true })
      if (r.status === 'falhou') throw new Error(r.erro ?? 'Não foi possível publicar.')
      return { status: r.status, reelsDeTeste: a.reelsDeTeste ?? null, aviso: r.status === 'publicando' ? 'O vídeo ainda está processando no Instagram; a publicação termina sozinha em alguns minutos. Consulte situacao_publicacao_post.' : undefined }
    },
  }),

  definir({
    nome: 'cancelar_agendamento_post',
    descricao: 'Tira um post da fila de publicação (agendado ou que falhou): ele volta para "não agendado", com o texto e as mídias. Post já publicado não é afetado. Para reagendar, use agendar_post.',
    escrita: true,
    entrada: { tarefaId: id('Post (id da tarefa da lista de conteúdo)') },
    executar: async ({ sb }, a) => {
      await conteudoSvc.cancelarAgendamento(sb, a.tarefaId).catch((e: { code?: string }) => {
        throw new Error(e?.code === '42501' ? 'Este post não está agendado (ou já foi publicado), ou você não tem acesso a ele.' : 'Não foi possível cancelar o agendamento.')
      })
      return { ok: true, status: 'nao_agendado' }
    },
  }),

  definir({
    nome: 'agendar_post',
    descricao: 'Agenda um post de conteúdo para o Instagram e/ou Facebook (opcionalmente como Reels de teste do Instagram: reelsDeTeste). Para publicar na hora, use publicar_post_agora. modo "aprovacao": o post vai para o portal do cliente (se ainda é rascunho) e só publica no horário depois que ele aprovar; "direto": publica no horário sem aprovação. Data AAAA-MM-DD e hora HH:MM (Belém). O post precisa ter mídia e o cliente a Página do Facebook no cadastro. collab: até 3 @ do Instagram convidados como coautores (feed, Reels e carrossel; Stories não), cada um aceita o convite no app; omitir mantém os já salvos, [] tira. Não publica na hora (isso só pela tela). Para REAGENDAR, chame de novo com a nova data e hora; para tirar da fila, cancelar_agendamento_post.',
    escrita: true,
    entrada: {
      tarefaId: id('Post (id da tarefa da lista de conteúdo)'),
      data: data('Dia da publicação'),
      hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe('Hora HH:MM (Belém)'),
      redes: z.array(z.enum(['instagram', 'facebook', 'google'])).min(1).describe('Onde publicar (google = Google Meu Negócio: texto + primeira foto)'),
      modo: z.enum(['aprovacao', 'direto']).optional().describe('Padrão: aprovacao'),
      collab: z.array(z.string()).max(3).optional().describe('@ do Instagram convidados para a collab (até 3)'),
      reelsDeTeste: z.enum(['manual', 'automatico']).optional().describe('Publica como Reels de teste do Instagram (aparece primeiro só para quem não segue): manual = a pessoa libera para os seguidores pelo aplicativo; automatico = o Instagram libera sozinho se for bem. Só para formato reels, só no Instagram, sem collab. Só use se a pessoa pediu'),
    },
    executar: async ({ sb }, a) => {
      const collabs = a.collab === undefined ? undefined : lerCollabs(a.collab.join(' '))
      if (collabs && 'erro' in collabs) throw new Error(collabs.erro)
      const teste = a.reelsDeTeste ? ESTRATEGIA_POR_NOME[a.reelsDeTeste] : null
      const problema = await conteudoSvc.problemaParaPublicar(sb, a.tarefaId, a.redes, collabs, teste)
      if (problema) throw new Error(problema)
      const post = await conteudoSvc.buscarConteudo(sb, a.tarefaId)
      const modo = a.modo ?? 'aprovacao'
      if (modo === 'aprovacao' && post?.aprovacao === 'ajuste') throw new Error('O cliente pediu ajuste: edite o post (nasce a versão nova) antes de reenviar.')
      const enviarAoCliente = modo === 'aprovacao' && post?.aprovacao === 'rascunho'
      await conteudoSvc.agendarPost(sb, a.tarefaId, { em: instante(a.data, a.hora).toISOString(), alvos: a.redes, modo, enviarAoCliente, collabs, teste })
      return { ok: true, enviadoAoCliente: enviarAoCliente, reelsDeTeste: a.reelsDeTeste ?? null }
    },
  }),

  definir({
    nome: 'ver_time',
    descricao: 'Quadro do Time: cada pessoa da equipe com situação (ativo, ocioso, offline), há quanto tempo está inativa, o status escolhido (com detalhe e prazo) e o tempo ativo hoje.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => {
      const agora = new Date()
      const quadro = await time.quadroDoTime(sb, dataDeHoje(agora))
      if (!quadro) throw new Error('Falta a migration do Time.')
      return quadro.map((m) => {
        const inativo = minutosDesde(m.ativoEm ?? m.vistoEm, agora)
        return { nome: m.nome, situacao: situacao(m, agora), inativoHa: situacao(m, agora) === 'ativo' || inativo === null ? null : duracao(inativo), status: ROTULO_STATUS_TIME[m.status], detalhe: m.statusTexto || null, ate: m.statusAte, ativoHoje: duracao(m.minutosHoje) }
      })
    },
  }),

  definir({
    nome: 'definir_meu_status',
    descricao: 'Muda o status da pessoa dona do token no Time (disponivel, reuniao, intervalo, foco, gravando, externo, ausente), com detalhe opcional e, se quiser, por quantos minutos (depois volta sozinho a disponível).',
    escrita: true,
    entrada: {
      status: z.enum(STATUS_TIME).describe('Novo status'),
      detalhe: z.string().max(80).optional().describe('Ex.: almoço, gravação no cliente'),
      minutos: z.number().int().min(1).max(24 * 60).optional().describe('Por quanto tempo (sem = até mudar)'),
    },
    executar: async ({ sb }, a) => {
      await time.definirStatus(sb, a.status, a.detalhe ?? '', a.minutos && a.status !== 'disponivel' ? new Date(Date.now() + a.minutos * 60_000).toISOString() : null)
      return { ok: true }
    },
  }),

  definir({
    nome: 'relatorio_time',
    descricao: 'Minutos ativos na plataforma por pessoa nos últimos N dias (padrão 7): total, dias ativos, média por dia ativo e o detalhe por dia. Admin e gestor veem a equipe toda; os demais só os próprios.',
    escrita: false,
    entrada: { dias: z.number().int().min(1).max(90).optional().describe('Padrão 7') },
    executar: async ({ sb }, a) => {
      const hoje = dataDeHoje(new Date())
      const atividade = await time.atividadeDesde(sb, somarDias(hoje, -((a.dias ?? 7) - 1)))
      const equipe = new Map((await listarEquipe(sb)).map((p) => [p.id, p.nome]))
      const porPessoa = new Map<string, { dia: string; minutos: number }[]>()
      for (const x of atividade) porPessoa.set(x.usuarioId, [...(porPessoa.get(x.usuarioId) ?? []), { dia: x.dia, minutos: x.minutos }])
      return [...porPessoa].map(([id, dias]) => {
        const total = dias.reduce((s, d) => s + d.minutos, 0)
        return { nome: equipe.get(id) ?? id, total: duracao(total), totalMinutos: total, diasAtivos: dias.length, mediaPorDia: duracao(total / dias.length), porDia: dias }
      }).sort((x, y) => y.totalMinutos - x.totalMinutos)
    },
  }),

  definir({
    nome: 'listar_canais_chat',
    descricao: 'Canais do chat da equipe que a pessoa dona do token vê (públicos e privados em que está), com mensagens não lidas.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => (await chat.listarCanais(sb)).map((c) => ({ canal: c.nome, descricao: c.descricao, privado: c.privado, naoLidas: c.naoLidas })),
  }),

  definir({
    nome: 'ler_canal_chat',
    descricao: 'Últimas mensagens de um canal do chat (mais antigas primeiro), com autor, hora, anexos e quantas respostas em tópico cada uma tem. Com mensagemId, lê o tópico (a mensagem e as respostas). Menções aparecem como @Nome.',
    escrita: false,
    entrada: { canal: z.string().min(1).max(40).describe('Nome do canal (ex.: geral)'), limite: z.number().int().min(1).max(150).optional().describe('Padrão 50'), mensagemId: id('Mensagem principal para ler o tópico').optional() },
    executar: async ({ sb }, a) => {
      const canal = (await chat.listarCanais(sb)).find((c) => c.nome === a.canal.replace(/^#/, ''))
      if (!canal) throw new Error('Canal não encontrado (ou sem acesso).')
      const resumo = (m: chat.Mensagem) => ({
        id: m.id, autor: m.autorNome, em: m.criadoEm, editada: !!m.editadoEm,
        texto: segmentarTexto(m.texto).map((x) => (x.tipo === 'mencao' ? `@${x.nome}` : x.valor)).join(''),
        anexos: m.anexos.map((x) => x.nome), respostas: m.respostas.total || undefined,
      })
      if (a.mensagemId) {
        const fio = await chat.fioDaMensagem(sb, a.mensagemId)
        if (!fio) throw new Error('Mensagem não encontrada.')
        return { canal: canal.nome, mensagem: resumo(fio.principal), respostas: fio.respostas.map(resumo) }
      }
      return { canal: canal.nome, mensagens: (await chat.mensagensDoCanal(sb, canal.id, a.limite ?? 50)).map(resumo) }
    },
  }),

  definir({
    nome: 'enviar_mensagem_chat',
    descricao: 'Envia uma mensagem num canal do chat da equipe (em nome da pessoa dona do token). Para responder em tópico, informe respostaDe (id de uma mensagem principal). Para mencionar alguém (avisa no sino), escreva @[Nome](id) com o id de listar_equipe. Links de tarefas e documentos da plataforma aparecem com o título.',
    escrita: true,
    entrada: { canal: z.string().min(1).max(40).describe('Nome do canal (ex.: geral) ou o id dele (de listar_canais_chat), que não muda se o canal for renomeado'), texto: z.string().min(1).max(8000), respostaDe: id('Mensagem principal (tópico)').optional() },
    executar: async ({ sb }, a) => {
      const canal = (await chat.listarCanais(sb)).find((c) => c.id === a.canal || c.nome === a.canal.replace(/^#/, ''))
      if (!canal) throw new Error('Canal não encontrado (ou sem acesso).')
      const mensagemId = await chat.enviarMensagem(sb, { canalId: canal.id, paiId: a.respostaDe ?? null, texto: a.texto.trim(), mencoes: extrairMencoes(a.texto), anexos: [] })
      return { mensagemId }
    },
  }),

  definir({
    nome: 'listar_tags_agenda',
    descricao: 'Tags da agenda (da equipe toda), com id, nome e cor. Use os ids em tags de criar_compromisso / atualizar_compromisso.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => agenda.listarEtiquetas(sb, 'tag'),
  }),

  definir({
    nome: 'criar_tag_agenda',
    descricao: 'Cria uma tag da agenda (vale para a equipe toda). Nomes não se repetem. cor em #rrggbb (opcional).',
    escrita: true,
    entrada: { nome: z.string().trim().min(1).max(40).describe('Nome da tag'), cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Cor #rrggbb') },
    executar: async ({ sb }, a) => agenda.criarEtiqueta(sb, 'tag', a.nome, a.cor ?? '#64748b'),
  }),

  definir({
    nome: 'listar_categorias_agenda',
    descricao: 'Categorias da agenda (como as agendas do Google: cada compromisso tem no máximo uma, e a cor dela pinta o compromisso). Use o id em categoriaId de criar_compromisso / atualizar_compromisso.',
    escrita: false,
    entrada: {},
    executar: async ({ sb }) => agenda.listarEtiquetas(sb, 'categoria'),
  }),

  definir({
    nome: 'criar_categoria_agenda',
    descricao: 'Cria uma categoria da agenda (vale para a equipe toda), por exemplo Reuniões, Gravações, Pessoal. Nomes não se repetem. cor em #rrggbb (opcional).',
    escrita: true,
    entrada: { nome: z.string().trim().min(1).max(40).describe('Nome da categoria'), cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Cor #rrggbb') },
    executar: async ({ sb }, a) => agenda.criarEtiqueta(sb, 'categoria', a.nome, a.cor ?? '#3b82f6'),
  }),

  definir({
    nome: 'listar_agenda',
    descricao: 'Agenda da pessoa dona do token entre duas datas (padrão: a semana atual, de segunda a domingo; no máximo 62 dias). Traz os compromissos da plataforma (cada repetição de um fixo aparece no seu dia) e os eventos do Google Agenda dela, se conectado (origem: google, só leitura).',
    escrita: false,
    entrada: { de: data('Primeiro dia').optional(), ate: data('Último dia').optional() },
    executar: async ({ sb, userId }, a) => {
      const semana = semanaDe(dataDeHoje(new Date()))
      const de = a.de ?? semana[0]
      const ate = a.ate ?? (a.de ? somarDias(a.de, 6) : semana[6])
      if (ate < de || ate > somarDias(de, 61)) throw new Error('Período inválido: ate precisa ser depois de de, com no máximo 62 dias.')
      const [compromissos, doGoogle, equipe, clientes, tags, categorias] = await Promise.all([
        agenda.listarCompromissos(sb, de, ate),
        googleAgenda().then((g) => g.eventosDoGoogle(userId, de, ate)),
        listarEquipe(sb),
        listarClientes(sb),
        agenda.listarEtiquetas(sb, 'tag'),
        agenda.listarEtiquetas(sb, 'categoria'),
      ])
      const nome = new Map(equipe.map((p) => [p.id, p.nome]))
      const cliente = new Map(clientes.map((c) => [c.id, c.nome]))
      const tag = new Map(tags.map((t) => [t.id, t.nome]))
      const categoria = new Map(categorias.map((c) => [c.id, c.nome]))
      return [...ocorrencias(compromissos, de, ate), ...doGoogle]
        .sort((x, y) => x.inicio.localeCompare(y.inicio))
        .map((o) => ({
          origem: o.compromisso ? 'plataforma' : 'google',
          compromissoId: o.compromisso?.id,
          titulo: o.titulo,
          data: dataLocal(o.inicio),
          inicio: o.diaInteiro ? null : horaLocal(o.inicio),
          fim: o.diaInteiro ? null : horaLocal(o.fim),
          diaInteiro: o.diaInteiro,
          ...(o.compromisso && {
            descricao: o.compromisso.descricao,
            visibilidade: o.compromisso.visibilidade,
            pessoas: o.compromisso.pessoas.map((p) => nome.get(p) ?? p),
            repetir: o.compromisso.repetir,
            repetirAte: o.compromisso.repetirAte,
            criadoPor: nome.get(o.compromisso.criadoPor) ?? o.compromisso.criadoPor,
            cliente: o.compromisso.clienteId ? { id: o.compromisso.clienteId, nome: cliente.get(o.compromisso.clienteId) } : null,
            categoria: o.compromisso.categoriaId ? { id: o.compromisso.categoriaId, nome: categoria.get(o.compromisso.categoriaId) } : null,
            tags: o.compromisso.tags.flatMap((t) => (tag.has(t) ? [{ id: t, nome: tag.get(t) }] : [])),
          }),
        }))
    },
  }),

  definir({
    nome: 'criar_compromisso',
    descricao: 'Cria um compromisso na agenda (e no Google Agenda de quem vê, se conectado). Sem horaInicio/horaFim, use diaInteiro: true.',
    escrita: true,
    entrada: entradaCompromisso,
    executar: async (ctx, a) => {
      const v = lerCompromisso(a, ctx.papel === 'admin' || ctx.papel === 'gestor')
      if ('erro' in v) throw new Error(v.erro)
      const compromissoId = await agenda.criarCompromisso(ctx.sb, v.campos)
      await (await googleAgenda()).sincronizarCompromisso(compromissoId)
      return { compromissoId }
    },
  }),

  definir({
    nome: 'cancelar_ocorrencia_compromisso',
    descricao: 'Cancela só UM dia de um compromisso fixo (ex.: a reunião semanal não acontece nesta terça): esse dia some da agenda e do Google Agenda; as outras repetições continuam. Só quem criou, ou o admin.',
    escrita: true,
    entrada: { compromissoId: id('Compromisso (compromissoId de listar_agenda)'), data: data('Dia a cancelar') },
    executar: async (ctx, a) => {
      await agenda.cancelarOcorrencia(ctx.sb, a.compromissoId, a.data)
      await (await googleAgenda()).sincronizarCompromisso(a.compromissoId)
      return { ok: true }
    },
  }),

  definir({
    nome: 'atualizar_compromisso',
    descricao: 'Altera um compromisso (só quem criou, ou o admin). Informe só o que muda; o resto continua igual. Vale para todas as repetições de um fixo. Para CANCELAR as próximas ocorrências de um fixo, defina repetirAte com o último dia que ainda acontece (sincroniza com o Google Agenda). Para cancelar UM dia só de um fixo, use cancelar_ocorrencia_compromisso. Apagar o compromisso é pela tela da Agenda.',
    escrita: true,
    entrada: { compromissoId: id('Compromisso (compromissoId de listar_agenda)'), ...z.object(entradaCompromisso).partial().shape },
    executar: async (ctx, { compromissoId, ...a }) => {
      const atual = await agenda.buscarCompromisso(ctx.sb, compromissoId)
      if (!atual) throw new Error('Compromisso não encontrado.')
      const definidos = Object.fromEntries(Object.entries(a).filter(([, x]) => x !== undefined)) as Partial<EntradaCompromisso>
      const v = lerCompromisso({ ...paraEntrada(atual), ...definidos }, ctx.papel === 'admin' || ctx.papel === 'gestor')
      if ('erro' in v) throw new Error(v.erro)
      await agenda.atualizarCompromisso(ctx.sb, compromissoId, v.campos)
      await (await googleAgenda()).sincronizarCompromisso(compromissoId)
      return { ok: true }
    },
  }),
]

async function criarUma(
  ctx: Contexto,
  a: { listaId: string; titulo: string; descricao?: string; paiId?: string; statusId?: string; prioridade?: (typeof PRIORIDADES)[number]; prazo?: string; horario?: string; responsaveis?: string[] },
): Promise<string> {
  const tarefaId = await tarefas.criarTarefa(ctx.sb, { listaId: a.listaId, titulo: a.titulo.trim(), responsaveis: a.responsaveis?.length ? a.responsaveis : [ctx.userId], paiId: a.paiId, statusId: a.statusId })
  const extras = { descricao: a.descricao ? textoParaDescricao(a.descricao) : undefined, prioridade: a.prioridade, prazo: a.prazo, horario: a.prazo ? a.horario : undefined }
  if (Object.values(extras).some((v) => v !== undefined)) await tarefas.atualizarTarefa(ctx.sb, tarefaId, extras)
  return tarefaId
}
