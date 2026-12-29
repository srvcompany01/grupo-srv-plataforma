import { CabecalhoPagina } from '@/componentes/CabecalhoPagina'
import { AbasConfig } from './AbasConfig'
import s from './config.module.css'

export default function LayoutConfig({ children }: LayoutProps<'/config'>) {
  return (
    <div className={s.pagina}>
      <CabecalhoPagina assunto="Administração" titulo="Configurações" />
      <AbasConfig />
      <div className={s.conteudo}>{children}</div>
    </div>
  )
}
