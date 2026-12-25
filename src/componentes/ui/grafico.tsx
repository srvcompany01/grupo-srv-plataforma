'use client'

import { useId, useState, type KeyboardEvent } from 'react'

/** `textos` são os valores já escritos (R$, %, x): a página do servidor não consegue mandar uma função de formato para cá. */
export type SerieGrafico = { nome: string; valores: number[]; textos?: string[] }
const CORES = ['var(--serie-1)', 'var(--serie-2)', 'var(--serie-3)']
const inteiro = (n: number) => Math.round(n).toLocaleString('pt-BR')

/**
 * Gráfico de linha ou barras (até 3 séries da mesma unidade), com dica ao passar o mouse ou usar as setas, e a tabela dos mesmos números.
 * `tracejadoDe` marca a partir de qual ponto os valores são projeção.
 */
export function Grafico({ titulo, mostrarTitulo, rotulos, series, tipo = 'linha', altura = 200, textoMaior, tracejadoDe }: {
  titulo: string; mostrarTitulo?: boolean; rotulos: string[]; series: SerieGrafico[]; tipo?: 'linha' | 'barras'; altura?: number; textoMaior?: string; tracejadoDe?: number
}) {
  const [em, setEm] = useState<number | null>(null)
  const [tabela, setTabela] = useState(false)
  const id = useId()
  const n = rotulos.length
  if (!n) return <p className="py-6 text-center text-muted">Sem dados por dia no período.</p>

  const maior = Math.max(1, ...series.flatMap((s) => s.valores))
  const teto = maior * 1.08
  const L = 600, A = altura, M = 4
  const passo = (L - M * 2) / n
  const x = (i: number) => (tipo === 'barras' ? M + passo * (i + 0.5) : M + ((L - M * 2) * i) / Math.max(1, n - 1))
  const y = (v: number) => A - M - (Math.max(0, v) / teto) * (A - M - 8)
  const barra = Math.max(2, Math.min(24, passo / series.length - 3))
  const texto = (s: SerieGrafico, i: number) => s.textos?.[i] ?? inteiro(s.valores[i])
  const ponto = em === null ? null : Math.min(em, n - 1)
  const aoTeclar = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    setEm((a) => Math.min(n - 1, Math.max(0, (a ?? (d > 0 ? -1 : n)) + d)))
  }

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span id={id} className={mostrarTitulo ? 'font-medium' : 'sr-only'}>{titulo}</span>
        {series.length > 1
          ? series.map((s, i) => <span key={s.nome} className="flex items-center gap-1.5 text-xs text-muted"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: CORES[i] }} />{s.nome}</span>)
          : !mostrarTitulo && <span className="text-xs text-muted">{series[0]?.nome}</span>}
        <button type="button" onClick={() => setTabela((v) => !v)} className="ml-auto min-h-6 text-xs text-link hover:underline print:hidden">{tabela ? 'Ver gráfico' : 'Ver tabela'}</button>
      </figcaption>
      {tabela ? (
        <div className="max-h-56 overflow-auto rounded-lg border border-line">
          <table className="w-full text-xs tabular-nums">
            <thead><tr className="bg-subtle text-left"><th className="px-2 py-1 font-medium">Período</th>{series.map((s) => <th key={s.nome} className="px-2 py-1 text-right font-medium">{s.nome}</th>)}</tr></thead>
            <tbody>{rotulos.map((r, i) => <tr key={i} className="border-t border-line"><td className="px-2 py-1">{r}</td>{series.map((s) => <td key={s.nome} className="px-2 py-1 text-right">{texto(s, i)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <div className="pointer-events-none absolute left-0 top-0 text-xs tabular-nums text-faint">{textoMaior ?? inteiro(maior)}</div>
          <svg
            viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" role="img" aria-labelledby={id} tabIndex={0} onKeyDown={aoTeclar} onBlur={() => setEm(null)}
            onPointerLeave={() => setEm(null)}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const p = (e.clientX - r.left) / r.width
              setEm(Math.min(n - 1, Math.max(0, tipo === 'barras' ? Math.floor(p * n) : Math.round(p * (n - 1)))))
            }}
            className="block w-full touch-pan-y" style={{ height: altura }}
          >
            {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={0} x2={L} y1={y(maior * g)} y2={y(maior * g)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />)}
            <line x1={0} x2={L} y1={A - M} y2={A - M} stroke="var(--border-strong)" vectorEffect="non-scaling-stroke" />
            {ponto !== null && (tipo === 'barras'
              ? <rect x={x(ponto) - passo / 2} y={0} width={passo} height={A - M} fill="var(--bg-hover)" />
              : <line x1={x(ponto)} x2={x(ponto)} y1={0} y2={A - M} stroke="var(--border-strong)" vectorEffect="non-scaling-stroke" />)}
            {series.map((s, k) => tipo === 'barras' ? (
              <g key={s.nome} fill={CORES[k]}>{s.valores.map((v, i) => {
                const bx = x(i) - (series.length * (barra + 2)) / 2 + k * (barra + 2), topo = y(v), r = Math.min(4, barra / 2, A - M - topo)
                return v > 0 && <path key={i} d={`M${bx} ${A - M}V${topo + r}q0 ${-r} ${r} ${-r}H${bx + barra - r}q${r} 0 ${r} ${r}V${A - M}z`} />
              })}</g>
            ) : (
              <g key={s.nome} fill="none" stroke={CORES[k]} strokeWidth={2} strokeLinejoin="round">
                <polyline points={s.valores.slice(0, tracejadoDe ?? n).map((v, i) => `${x(i)},${y(v)}`).join(' ')} vectorEffect="non-scaling-stroke" />
                {tracejadoDe !== undefined && <polyline strokeDasharray="5 5" points={s.valores.slice(tracejadoDe - 1).map((v, i) => `${x(i + tracejadoDe - 1)},${y(v)}`).join(' ')} vectorEffect="non-scaling-stroke" />}
              </g>
            ))}
          </svg>
          {ponto !== null && (
            <div role="status" className="pointer-events-none absolute top-1 z-10 min-w-32 rounded-lg border border-line bg-raised px-2 py-1.5 text-xs shadow-pop" style={x(ponto) > L / 2 ? { right: `${100 - (x(ponto) / L) * 100 + 2}%` } : { left: `${(x(ponto) / L) * 100 + 2}%` }}>
              <p className="font-semibold">{rotulos[ponto]}{tracejadoDe !== undefined && ponto >= tracejadoDe ? ' (projeção)' : ''}</p>
              {series.map((s, i) => <p key={s.nome} className="flex items-center gap-1.5 tabular-nums"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: CORES[i] }} /><span className="text-muted">{s.nome}</span><span className="ml-auto pl-2 font-medium">{texto(s, ponto)}</span></p>)}
            </div>
          )}
          <div aria-hidden="true" className="mt-1 flex justify-between text-xs text-faint">{[0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => <span key={i}>{rotulos[i]}</span>)}</div>
        </div>
      )}
    </figure>
  )
}

/** Barras deitadas com o valor escrito. */
export function BarrasDeitadas({ linhas }: { linhas: { rotulo: string; valor: number; texto?: string; nota?: string; cor?: string }[] }) {
  const maior = Math.max(1, ...linhas.map((l) => l.valor))
  return (
    <ul className="flex flex-col gap-2">
      {linhas.map((l) => (
        <li key={l.rotulo}>
          <div className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate">{l.rotulo}</span>{l.nota && <span className="text-xs text-faint">{l.nota}</span>}<span className="font-medium tabular-nums">{l.texto ?? inteiro(l.valor)}</span></div>
          <div aria-hidden="true" className="mt-0.5 h-2 rounded-full bg-subtle"><div className="h-full rounded-full" style={{ width: `${(l.valor / maior) * 100}%`, background: l.cor ?? CORES[0] }} /></div>
        </li>
      ))}
    </ul>
  )
}
