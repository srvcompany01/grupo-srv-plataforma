import { COOKIE_TEMA, lerModoTema, temaVisivel, type ModoTema } from '@/dominio/tema-lateral'

export const EVENTO_TEMA = 'srv:tema'

const aparelho = () => window.matchMedia('(prefers-color-scheme: dark)')

/** Pinta a área logada com o tema do modo escolhido. `data-tema` é sempre claro ou escuro; o modo fica em `data-modo`. */
export function aplicarTema(modo: ModoTema) {
  const visivel = temaVisivel(modo, aparelho().matches)
  const raiz = document.querySelector('.app-ui')
  raiz?.setAttribute('data-modo', modo)
  raiz?.setAttribute('data-tema', visivel)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', visivel === 'escuro' ? '#101115' : '#ffffff')
}

/** Troca o tema na hora, lembra em cookie e avisa quem mostra o estado (menu do perfil). */
export function definirTema(modo: ModoTema) {
  aplicarTema(modo)
  document.cookie = `${COOKIE_TEMA}=${modo}; path=/; max-age=31536000; samesite=lax`
  window.dispatchEvent(new CustomEvent(EVENTO_TEMA, { detail: modo }))
}

/** Alterna entre claro e escuro a partir do que está na tela (atalho e busca rápida). */
export const alternarTemaGlobal = () => definirTema(document.querySelector('.app-ui')?.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro')

/** Em "igual ao aparelho", acompanha a troca feita no sistema enquanto a tela está aberta. */
export function seguirAparelho(): () => void {
  const consulta = aparelho()
  const mudou = () => {
    if (lerModoTema(document.querySelector('.app-ui')?.getAttribute('data-modo') ?? undefined) === 'sistema') aplicarTema('sistema')
  }
  consulta.addEventListener('change', mudou)
  return () => consulta.removeEventListener('change', mudou)
}

/** Roda antes da primeira pintura, para a tela não piscar clara em aparelho escuro. */
export const SCRIPT_TEMA = `(function(){var r=document.currentScript.parentElement;if(r&&r.dataset.modo==='sistema')r.dataset.tema=matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro'})()`
