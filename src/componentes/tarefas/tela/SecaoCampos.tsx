'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Cartao } from '@/componentes/ui/blocos'
import { separarCamposVazios, type DefinicaoCampo } from '@/dominio/personalizacao'
import type { Pessoa } from '@/dominio/tarefas'
import { CamposPersonalizados } from '../CamposPersonalizados'

const CHAVE = 'tarefa:ocultarVazios'

function lerPreferencia(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

export function SecaoCampos({ tarefaId, campos, equipe }: { tarefaId: string; campos: DefinicaoCampo[]; equipe: Pessoa[] }) {
  const [aberta, setAberta] = useState(true)
  const [ocultar, setOcultar] = useState(false)
  // A preferência só existe no navegador: lê depois da hidratação para não divergir do HTML do servidor.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOcultar(lerPreferencia())
  }, [])
  if (campos.length === 0) return null
  const { preenchidos, vazios } = separarCamposVazios(campos)
  const visiveis = ocultar ? preenchidos : campos

  function alternar() {
    const novo = !ocultar
    setOcultar(novo)
    try {
      localStorage.setItem(CHAVE, novo ? '1' : '0')
    } catch {
      // sem armazenamento: a escolha vale só nesta tela
    }
  }

  return (
    <Cartao
      titulo="Campos personalizados"
      acao={
        <span className="flex items-center gap-1">
          {aberta && vazios.length > 0 && <button type="button" onClick={alternar} className="botao botao-fantasma botao-mini">{ocultar ? `Mostrar ${vazios.length} vazios` : `Ocultar ${vazios.length} vazios`}</button>}
          <button type="button" onClick={() => setAberta(!aberta)} className="botao botao-fantasma botao-mini botao-icone" aria-expanded={aberta} aria-label={aberta ? 'Recolher campos' : 'Mostrar campos'}>{aberta ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
        </span>
      }
    >
      {!aberta ? <p className="text-xs text-muted">{campos.length} {campos.length === 1 ? 'campo' : 'campos'}, {preenchidos.length} {preenchidos.length === 1 ? 'preenchido' : 'preenchidos'}.</p>
        : visiveis.length ? <CamposPersonalizados tarefaId={tarefaId} campos={visiveis} equipe={equipe} />
        : <p className="text-xs text-muted">Nenhum campo preenchido.</p>}
    </Cartao>
  )
}
