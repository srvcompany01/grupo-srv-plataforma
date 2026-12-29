import { ConfirmarProvider } from '@/componentes/ConfirmarProvider'
import { Toaster } from '@/componentes/ui/sonner'

// Páginas do servidor que aparecem dentro da interface nova. Cada página confere o acesso (exigirEquipe/exigirAdmin).
export default function LayoutDasPaginas({ children }: { children: React.ReactNode }) {
  return (
    <ConfirmarProvider>
      {/* Ícones usados nos relatórios de redes sociais. */}
      {/* eslint-disable-next-line @next/next/google-font-display, @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20,300..500,0..1,0&display=block" />
      {children}
      <Toaster position="bottom-right" />
    </ConfirmarProvider>
  )
}
