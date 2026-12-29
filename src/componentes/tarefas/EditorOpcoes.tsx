'use client'

import { Plus, X } from 'lucide-react'
import { corDaOpcao, type ConfigCampo } from '@/dominio/personalizacao'
import { campo } from '@/lib/ui'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { SeletorDeCor } from '@/components/ui/seletor-cor'
import { estiloPreenchido, type Aparencia } from '@/dominio/aparencia'

/** Uma linha por opção: bolinha de cor (abre o seletor), nome e remover. */
export function EditorOpcoes({ config, onChange }: { config: ConfigCampo; onChange: (config: ConfigCampo) => void }) {
  const opcoes = config.options ?? []
  const trocar = (indice: number, texto: string) => {
    const antigo = opcoes[indice]
    const cores = { ...config.optionColors }
    if (antigo in cores) {
      cores[texto] = cores[antigo]
      delete cores[antigo]
    }
    const efeitos = { ...config.optionEffects }
    if (antigo in efeitos) {
      efeitos[texto] = efeitos[antigo]
      delete efeitos[antigo]
    }
    onChange({ ...config, options: opcoes.map((o, i) => (i === indice ? texto : o)), optionColors: cores, optionEffects: efeitos })
  }
  const corar = (opcao: string, cor: string, efeito: Aparencia | null) => {
    const efeitos = { ...config.optionEffects }
    if (efeito) efeitos[opcao] = efeito
    else delete efeitos[opcao]
    onChange({ ...config, optionColors: { ...config.optionColors, [opcao]: cor }, optionEffects: efeitos })
  }
  const remover = (indice: number) => {
    const cores = { ...config.optionColors }
    delete cores[opcoes[indice]]
    const efeitos = { ...config.optionEffects }
    delete efeitos[opcoes[indice]]
    onChange({ ...config, options: opcoes.filter((_, i) => i !== indice), optionColors: cores, optionEffects: efeitos })
  }
  const adicionar = () => onChange({ ...config, options: [...opcoes, ''] })

  return (
    <div className="space-y-2">
      {opcoes.map((opcao, indice) => {
        const cor = corDaOpcao(config, opcao)
        return (
          <div key={indice} className="flex items-center gap-2 rounded-[9px] border border-borda bg-white px-2 focus-within:border-marca focus-within:ring-3 focus-within:ring-marca/15">
            <Popover>
              <PopoverTrigger type="button" aria-label={`Cor da opção ${opcao || indice + 1}`} className="h-5 w-5 shrink-0 rounded-full ring-1 ring-borda transition hover:scale-110" style={{ background: estiloPreenchido(cor, config.optionEffects?.[opcao], false).background }} />
              <PopoverContent align="start" className="z-[60] rounded-xl border border-line bg-raised p-1.5 text-ink shadow-pop"><SeletorDeCor cor={cor} aparencia={config.optionEffects?.[opcao]} aoMudar={(nova, efeito) => corar(opcao, nova, efeito)} /></PopoverContent>
            </Popover>
            <input value={opcao} onChange={(e) => trocar(indice, e.target.value)} maxLength={60} placeholder={`Opção ${indice + 1}`} aria-label={`Nome da opção ${indice + 1}`} className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-texto-3" />
            <button type="button" aria-label={`Remover opção ${opcao || indice + 1}`} onClick={() => remover(indice)} className="botao botao-fantasma botao-icone botao-mini botao-excluir"><X className="h-4 w-4" /></button>
          </div>
        )
      })}
      <button type="button" onClick={adicionar} className={`${campo} flex items-center gap-2 text-left text-texto-3`}><Plus className="h-4 w-4" /> Adicionar opção</button>
    </div>
  )
}
