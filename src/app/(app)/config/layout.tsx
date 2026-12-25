import s from './config.module.css'
import { TituloConfig } from './TituloConfig'

export default function LayoutConfig({ children }: LayoutProps<'/config'>) {
  return (
    <div className={s.pagina}>
      <TituloConfig />
      <div className={s.conteudo}>{children}</div>
    </div>
  )
}
