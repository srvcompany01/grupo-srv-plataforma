import { Grafico } from '@/componentes/ui/grafico'

const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Gráfico por dia ou por mês das telas de resultado: escreve os valores com o formato da tela e desenha com o gráfico comum. */
export function GraficoDiario({ titulo, dias, series, formato, tipo = 'linha', rotulo = diaCurto, altura = 180, semTitulo }: { titulo: string; dias: string[]; series: { nome: string; valores: number[] }[]; formato: (n: number) => string; tipo?: 'linha' | 'barras'; /** Rótulo do eixo (padrão dd/mm; para meses, passe outro). */ rotulo?: (d: string) => string; altura?: number; /** O cartão em volta já mostra o título. */ semTitulo?: boolean }) {
  return (
    <Grafico
      titulo={titulo} mostrarTitulo={!semTitulo} tipo={tipo} altura={altura} rotulos={dias.map((d) => rotulo(d))}
      series={series.map((s) => ({ ...s, textos: s.valores.map((v) => formato(v)) }))}
      textoMaior={formato(Math.max(1, ...series.flatMap((s) => s.valores)))}
    />
  )
}
