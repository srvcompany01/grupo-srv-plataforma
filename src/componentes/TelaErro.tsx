'use client'

import { Erro } from './ui/blocos'

/** Conteúdo padrão das páginas de erro: mensagem humana, código para suporte e botão de tentar de novo. */
export function TelaErro({ digest, retry }: { digest?: string; retry: () => void }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center">
      <Erro titulo="Algo deu errado" texto="Não foi possível carregar esta página. Tente de novo; se continuar, avise a equipe informando o código abaixo." aoTentar={retry} />
      {digest && <code className="rounded bg-subtle px-2 py-1 text-xs text-muted">código {digest}</code>}
    </div>
  )
}
