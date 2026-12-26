import { SLUGS_DAS_LANDINGS } from './landings'

export type PapelUsuario = 'admin' | 'gestor' | 'membro' | 'cliente'

const PREFIXOS_PUBLICOS = ['/login', '/entrar', '/nova-senha', '/r', '/.well-known', '/oauth', '/api/oauth', '/l', '/sobre', '/privacidade', '/exclusao-de-dados', '/blog', '/api/blog', '/sitemap.xml', '/auth', '/admin', '/c', '/cliente', '/f', '/api/cron', '/api/mcp', '/api/dev-arquivos', '/api/caixa/audio', '/api/caixa/transcricao', '/api/leads', '/lp', ...SLUGS_DAS_LANDINGS.map((slug) => `/${slug}`)]

const comecaCom = (caminho: string, prefixo: string) => caminho === prefixo || caminho.startsWith(`${prefixo}/`)

/** Rotas que não exigem sessão do Supabase (login e o app antigo, que tem a própria proteção). */
export function rotaPublica(caminho: string): boolean {
  // "/blog" sozinho é a tela da equipe que cuida dos artigos; os endereços do blog público vêm depois da barra.
  if (caminho === '/blog') return false
  if (/^\/blog-publico(-[a-z]+)?$/.test(caminho.split('~')[0])) return true
  return caminho === '/robots.txt' || PREFIXOS_PUBLICOS.some((p) => comecaCom(caminho, p))
}

/** Para onde mandar o usuário; null = pode seguir. A conta de cliente só abre o portal; a equipe também pode vê-lo. */
export function destinoPorPapel(caminho: string, papel: PapelUsuario | null, ativo: boolean): string | null {
  if (rotaPublica(caminho)) return null
  if (!papel || !ativo) return '/login'
  const cliente = papel === 'cliente'
  const noPortal = ['/portal', '/portal-post', '/portal-documentos'].some((p) => comecaCom(caminho.split('~')[0], p))
  if (cliente && !noPortal) return '/portal'
  return null
}
