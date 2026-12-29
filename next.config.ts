import type { NextConfig } from 'next'
import { ANTIGOS_COM_CODIGO, APELIDOS_DAS_PAGINAS, ENDERECOS_ANTIGOS } from './src/dominio/enderecos'
import { SLUGS_DAS_LANDINGS } from './src/dominio/landings'

const nextConfig: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite', 'ffmpeg-static'],
  // O binário do ffmpeg (extrai o áudio dos vídeos da caixa) precisa ir junto com as funções que o usam.
  outputFileTracingIncludes: { '/\\[\\[\\.\\.\\.slug\\]\\]': ['./node_modules/ffmpeg-static/ffmpeg'], '/api/mcp': ['./node_modules/ffmpeg-static/ffmpeg'] },
  // O artigo do blog chega como arquivo (.docx/.md, até 3 MB) numa ação do servidor; o padrão é 1 MB.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  // Cada landing é um arquivo estático em public/lp/<slug>/index.html servido em /<slug>.
  async rewrites() {
    return SLUGS_DAS_LANDINGS.map((slug) => ({ source: `/${slug}`, destination: `/lp/${slug}/index.html` }))
  },
  // www.gruposrv.com.br é do site público: enquanto não houver uma página inicial, a raiz mostra a calculadora (como antes de o app assumir o domínio).
  // O app (app.gruposrv.com.br) não é afetado. Troque o destino quando existir a página inicial.
  // Cabeçalhos de segurança em todas as respostas: nada de abrir o app dentro de iframe de outro site,
  // nem de o navegador adivinhar o tipo de um arquivo.
  async headers() {
    return [{
      source: '/:caminho((?!f/|[a-z0-9-]+/f/|l/[a-z0-9-]+/f/).*)',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }, ...['/f/:token', '/:slug/f/:token', '/l/:slug/f/:token'].map((source) => ({ source, headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self' https:" },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ] }))]
  },
  async redirects() {
    return [
      ...Object.entries(ENDERECOS_ANTIGOS).map(([source, destination]) => ({ source, destination, permanent: false })),
      ...ANTIGOS_COM_CODIGO.map(([source, destination]) => ({ source, destination, permanent: false })),
      ...APELIDOS_DAS_PAGINAS.map(([source, destination]) => ({ source, destination, permanent: false })),
      { source: '/', has: [{ type: 'host', value: 'www.gruposrv.com.br' }], destination: '/calculadora', permanent: false },
      // O blog mora só no www (um endereço por artigo, para o Google não ver conteúdo duplicado).
      // No app, "/blog" sozinho é a tela da equipe.
      { source: '/blog/:caminho+', has: [{ type: 'host', value: 'app.gruposrv.com.br' }], destination: 'https://www.gruposrv.com.br/blog/:caminho+', permanent: true },
      ...['gruposrv.com.br', 'conteudo.gruposrv.com.br'].map((host) => ({ source: '/blog/:caminho*', has: [{ type: 'host' as const, value: host }], destination: 'https://www.gruposrv.com.br/blog/:caminho*', permanent: true })),
    ]
  },
}

export default nextConfig
