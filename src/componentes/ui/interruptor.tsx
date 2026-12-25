'use client'

/** Interruptor da plataforma: o desenho (36×20, bolinha de 16px) fica em `[role='switch']`, em base.css. */
export function Interruptor({ marcado, aoMudar, desabilitado, rotulo, className }: { marcado: boolean; aoMudar: (valor: boolean) => void; desabilitado?: boolean; rotulo: string; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={marcado}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={() => aoMudar(!marcado)}
      className={className}
    >
      <span aria-hidden />
    </button>
  )
}
