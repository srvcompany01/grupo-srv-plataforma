/** Módulos da plataforma: cada tela mora em um deles. Os endereços são os de sempre; aqui só muda onde o link aparece. */
export type IdModulo = 'dia' | 'clientes' | 'marketing' | 'gestao' | 'config'
export type Tela = { id: string; rotulo: string; href: string; /** Só o administrador vê o link (a página confere a permissão de novo no servidor). */ soAdmin?: boolean }
export type Modulo = { id: IdModulo; nome: string; /** Nome curto da barra de baixo do celular. */ curto: string; telas: Tela[]; /** Outros endereços que pertencem ao módulo. */ tambem?: string[]; soAdmin?: boolean }

export const MODULOS: Modulo[] = [
  {
    id: 'dia', nome: 'Dia a dia', curto: 'Dia a dia', tambem: ['/espacos', '/listas', '/tarefas', '/conteudo', '/telas'],
    telas: [
      { id: 'home', rotulo: 'Home', href: '/home' },
      { id: 'tarefas', rotulo: 'Minhas tarefas', href: '/inicio' },
      { id: 'chat', rotulo: 'Chat', href: '/chat' },
      { id: 'agenda', rotulo: 'Agenda', href: '/agenda' },
      { id: 'reunioes', rotulo: 'Reuniões', href: '/reunioes' },
      { id: 'time', rotulo: 'Time', href: '/time' },
    ],
  },
  {
    id: 'clientes', nome: 'Clientes e conteúdo', curto: 'Clientes',
    telas: [
      { id: 'clientes', rotulo: 'Clientes', href: '/clientes' },
      { id: 'clientes-trabalhados', rotulo: 'Clientes trabalhados', href: '/clientes/relatorio' },
      { id: 'estrategia', rotulo: 'Estratégia', href: '/estrategia' },
      { id: 'agendamentos', rotulo: 'Agendamentos', href: '/agendamentos' },
      { id: 'caixa-de-entrada', rotulo: 'Caixa de entrada de vídeos', href: '/caixa-de-entrada' },
      { id: 'caixa-config', rotulo: 'Configurações da caixa de entrada', href: '/caixa-de-entrada/configuracoes' },
      { id: 'redes', rotulo: 'Redes sociais', href: '/redes' },
    ],
  },
  {
    id: 'marketing', nome: 'Marketing e resultados', curto: 'Marketing',
    telas: [
      { id: 'anuncios', rotulo: 'Anúncios', href: '/anuncios' },
      { id: 'performance', rotulo: 'Performance', href: '/performance' },
      { id: 'insights', rotulo: 'Insights', href: '/insights' },
      { id: 'gmn', rotulo: 'Google Meu Negócio', href: '/gmn' },
      { id: 'biolytics', rotulo: 'Biolytics', href: '/biolytics' },
      { id: 'funis', rotulo: 'Funis', href: '/funis' },
    ],
  },
  {
    id: 'gestao', nome: 'Gestão e criação', curto: 'Gestão',
    telas: [
      { id: 'painel-de-gestao', rotulo: 'Painel de Gestão', href: '/painel-de-gestao' },
      { id: 'projetos', rotulo: 'Projetos', href: '/projetos' },
      { id: 'financeiro', rotulo: 'Financeiro', href: '/financeiro', soAdmin: true },
      { id: 'documentos', rotulo: 'Documentos', href: '/documentos' },
      { id: 'quadros', rotulo: 'Quadros brancos', href: '/quadros' },
      { id: 'blog', rotulo: 'Blog', href: '/editor-blog' },
    ],
  },
  {
    id: 'config', nome: 'Configurações', curto: 'Config.', soAdmin: true,
    telas: [
      { id: 'usuarios', rotulo: 'Usuários', href: '/config/usuarios' },
      { id: 'espacos', rotulo: 'Espaços', href: '/config/espacos' },
      { id: 'campos', rotulo: 'Campos personalizados', href: '/config/campos' },
      { id: 'formularios', rotulo: 'Formulários', href: '/config/formularios' },
      { id: 'campos-clientes', rotulo: 'Campos de cliente', href: '/config/campos-clientes' },
      { id: 'integracoes', rotulo: 'Integrações', href: '/config/integracoes' },
      { id: 'armazenamento', rotulo: 'Armazenamento', href: '/config/armazenamento' },
      { id: 'custos', rotulo: 'Custos e usos', href: '/config/custos' },
      { id: 'personalizacao', rotulo: 'Personalização', href: '/config/personalizacao' },
      { id: 'design', rotulo: 'Design', href: '/config/design' },
    ],
  },
]

const dentro = (caminho: string, href: string) => caminho === href || caminho.startsWith(`${href}/`)

/** Módulos e telas que o papel pode abrir. */
export const modulosDoPapel = (papel: string): Modulo[] =>
  MODULOS.filter((m) => papel === 'admin' || !m.soAdmin).map((m) => ({ ...m, telas: m.telas.filter((t) => papel === 'admin' || !t.soAdmin) }))

/** Tela do endereço: vale o link mais específico (/clientes/relatorio ganha de /clientes). */
export function telaDoCaminho(caminho: string): Tela | null {
  return MODULOS.flatMap((m) => m.telas).filter((t) => dentro(caminho, t.href)).sort((a, b) => b.href.length - a.href.length)[0] ?? null
}

export function moduloDoCaminho(caminho: string): IdModulo {
  const tela = telaDoCaminho(caminho)
  const modulo = MODULOS.find((m) => (tela ? m.telas.includes(tela) : m.tambem?.some((p) => dentro(caminho, p)) || (m.id === 'config' && dentro(caminho, '/config'))))
  return modulo?.id ?? 'dia'
}

/** Telas que filtram por `?cliente=`: o seletor do topo troca o cliente nelas mesmas. */
const COM_FILTRO = ['anuncios', 'performance', 'insights', 'gmn', 'biolytics', 'estrategia', 'agendamentos']

export const filtraPorCliente = (caminho: string): boolean => COM_FILTRO.includes(telaDoCaminho(caminho)?.id ?? '')

/** Link de uma tela levando junto o cliente escolhido, quando ela sabe filtrar por ele. */
export const linkComCliente = (href: string, cliente: string | null): string => (cliente && filtraPorCliente(href) ? `${href}?cliente=${encodeURIComponent(cliente)}` : href)
