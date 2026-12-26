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
