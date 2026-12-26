/**
 * Endereços da plataforma antiga → telas da interface nova. Usado nos redirecionamentos do next.config.ts,
 * para favoritos, avisos e e-mails antigos continuarem abrindo a tela certa.
 */
export const ENDERECOS_ANTIGOS: Record<string, string> = {
  '/login': '/entrar',
  '/login/nova-senha': '/nova-senha',
  '/home': '/',
  '/inicio': '/minhas-tarefas',
  '/clientes/relatorio': '/clientes-trabalhados',
  '/redes': '/redes-sociais',
  '/gmn': '/google-meu-negocio',
  '/quadros': '/quadros-brancos',
  '/editor-blog': '/blog',
  '/caixa-de-entrada/configuracoes': '/configuracoes-da-caixa',
  '/config': '/usuarios',
  '/config/usuarios': '/usuarios',
  '/config/espacos': '/espacos',
  '/config/campos': '/campos-personalizados',
  '/config/campos-clientes': '/campos-de-cliente',
  '/config/formularios': '/formularios',
  '/config/integracoes': '/integracoes',
  '/config/armazenamento': '/armazenamento',
  '/config/custos': '/custos-e-usos',
  '/config/personalizacao': '/personalizacao',
  '/config/design': '/design',
}

/** Endereços antigos com identificador. A tela troca o identificador do banco pelo número ou nome dela (paramDaTela). */
export const ANTIGOS_COM_CODIGO: [string, string][] = [
  ['/tarefas/:id', '/tarefa~:id'],
  ['/listas/:id', '/lista~:id'],
  ['/listas/:id/canal', '/lista~:id'],
  ['/espacos/:id', '/espaco~:id'],
  ['/clientes/:id', '/pagina-do-cliente~:id'],
  ['/chat/:canal', '/chat'],
  ['/documentos/:id', '/documentos'],
  ['/quadros/:id', '/quadros-brancos'],
  ['/funis/:id', '/funis'],
  ['/redes/:rede', '/rede~:rede'],
]

/** Endereço que o cliente recebe (/cliente/<link>...) → tela do portal. */
export function doPortal(path: string): { slug: string; tela: string } | null {
  const m = path.match(/^cliente\/([^/~]+)(?:\/(posts|documentos)(?:\/([^/~]+))?)?$/)
  if (!m) return null
  const [, slug, area, id] = m
  if (area === 'documentos') return { slug, tela: id ? `portal-documentos~${id}` : 'portal-documentos' }
  return { slug, tela: area && id ? `portal-post~${id}` : 'portal' }
}

/** Dentro do link do cliente, as telas do portal continuam no endereço dele. */
export function noEnderecoDoCliente(slug: string | undefined, tela: string): string | null {
  if (!slug) return null
  const [id, param] = tela.split('~')
  if (id === 'portal') return `/cliente/${slug}`
  if (id === 'portal-post') return `/cliente/${slug}/posts${param ? `/${param}` : ''}`
  if (id === 'portal-documentos') return `/cliente/${slug}/documentos${param ? `/${param}` : ''}`
  return null
}

/** Páginas abertas por link público (bio, formulário, blog e autorização do Claude), com o que o servidor precisa para carregar. */
export type LinkPublico =
  | { tipo: 'bio'; slug: string }
  | { tipo: 'formulario'; token: string; slug?: string }
  | { tipo: 'blog'; tela: 'inicio' | 'artigo' | 'autor' | 'categoria' | 'busca'; valor: string }
  | { tipo: 'relatorio'; token: string }
  | { tipo: 'autorizar' }

export function doLinkPublico(path: string): LinkPublico | null {
  let m = path.match(/^l\/([^/~]+)$/)
  if (m) return { tipo: 'bio', slug: m[1] }
  m = path.match(/^(?:l\/([^/~]+)\/)?f\/([^/~]+)$/)
  if (m) return { tipo: 'formulario', token: m[2], slug: m[1] }
  m = path.match(/^r\/([^/~]+)$/)
  if (m) return { tipo: 'relatorio', token: m[1] }
  if (path === 'oauth/autorizar') return { tipo: 'autorizar' }
  if (path === 'blog/busca') return { tipo: 'blog', tela: 'busca', valor: '' }
  m = path.match(/^blog\/(autor|categoria)\/([^/~]+)$/)
  if (m) return { tipo: 'blog', tela: m[1] as 'autor' | 'categoria', valor: m[2] }
  m = path.match(/^blog\/([^/~]+)$/)
  if (m) return { tipo: 'blog', tela: 'artigo', valor: m[1] }
  m = path.match(/^blog-publico(?:-(artigo|autor|categoria|busca))?(?:~(.*))?$/)
  return m ? { tipo: 'blog', tela: (m[1] ?? 'inicio') as 'inicio', valor: m[2] ?? '' } : null
}

/** O blog mora no site; no aplicativo, /blog é a tela da equipe. */
export const SITE_PUBLICO = 'www.gruposrv.com.br'
