import { cookies } from 'next/headers'
import { Casca } from '@/componentes/app/Casca'
import { SCRIPT_TEMA } from '@/componentes/app/tema-cliente'
import { papelPodeUsarIA } from '@/ia/acesso'
import { Presenca } from '@/componentes/time/Presenca'
import { Toaster } from '@/componentes/ui/sonner'
import { COOKIE_COR_BARRA, cssBarra, lerCorBarra } from '@/dominio/barra'
import { cssTema } from '@/dominio/tema'
import '@/componentes/app/casca.css'
import { COOKIE_FIXADOS, COOKIE_LARGURA_LATERAL, COOKIE_MODO_LATERAL, COOKIE_NAV_FECHADOS, COOKIE_ORDEM_MODULOS, COOKIE_TEMA, lerFechados, lerFixados, lerLarguraLateral, lerModoLateral, lerModoTema, lerOrdem, temaVisivel } from '@/dominio/tema-lateral'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarArvore } from '@/servicos/espacos'
import { contarNaoLidos, listarAvisos } from '@/servicos/avisos'
import { listarCanais, totalNaoLidas } from '@/servicos/chat'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { temaAtual } from '@/servicos/tema'
import { cronometroAtivo } from '@/servicos/tempo'
import { listasFavoritas } from '@/servicos/visoes'

// Casca da área interna. Não protege as páginas (cada página chama exigirEquipe); só monta a navegação.
export default async function LayoutApp({ children, painel: painelTarefa }: { children: React.ReactNode; painel: React.ReactNode }) {
  const eu = await exigirEquipe()
  const jar = await cookies()
  const sb = await criarClienteServidor()
  const [navegacao, cronometro, avisos, naoLidos, tema, chatNaoLidas, favoritas, canaisChat, clientes] = await Promise.all([listarArvore(sb), cronometroAtivo(sb, eu.id), listarAvisos(sb), contarNaoLidos(sb), temaAtual(sb), totalNaoLidas(sb), listasFavoritas(sb).catch(() => []), listarCanais(sb).catch(() => []), listarClientes(sb).catch(() => [])])
  const modoTema = lerModoTema(jar.get(COOKIE_TEMA)?.value)
  return (
    // O tema visível pode mudar antes da hidratação ("igual ao aparelho"), por isso o suppressHydrationWarning.
    <div className="app-ui" data-modo={modoTema} data-tema={temaVisivel(modoTema, false)} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      {/* Cores escolhidas pelo admin em Configurações → Personalização (valores já validados como #rrggbb). */}
      <style>{cssTema(tema)}</style>
      {/* Cor da faixa de ícones escolhida pela pessoa (Configurações → Personalização; fica no cookie). */}
      <style>{cssBarra(lerCorBarra(jar.get(COOKIE_COR_BARRA)?.value))}</style>
      {/* Fonte dos ícones ainda usada nas telas que não passaram para o design novo. */}
      {/* eslint-disable-next-line @next/next/google-font-display, @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20,300..500,0..1,0&display=block" />
      <Casca
        navegacao={navegacao}
        canais={canaisChat.filter((c) => !c.nome.startsWith('dm-')).map((c) => ({ id: c.id, nome: c.nome, naoLidas: c.naoLidas, privado: c.privado }))}
        favoritas={favoritas}
        clientes={clientes.filter((c) => c.status !== 'encerrado').map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }))}
        chatNaoLidas={chatNaoLidas}
        cronometro={cronometro}
        avisos={avisos}
        naoLidos={naoLidos}
        euId={eu.id}
        nome={eu.nome}
        papel={eu.papel}
        tema={modoTema}
        fechados={lerFechados(jar.get(COOKIE_NAV_FECHADOS)?.value)}
        ordem={lerOrdem(jar.get(COOKIE_ORDEM_MODULOS)?.value)}
        fixadosIniciais={lerFixados(jar.get(COOKIE_FIXADOS)?.value)}
        modoInicial={lerModoLateral(jar.get(COOKIE_MODO_LATERAL)?.value)}
        larguraInicial={lerLarguraLateral(jar.get(COOKIE_LARGURA_LATERAL)?.value)}
        usaEmma={papelPodeUsarIA(eu.papel)}
      >
        {children}
      </Casca>
      {painelTarefa}
      <Presenca />
      <Toaster position="bottom-right" />
    </div>
  )
}
