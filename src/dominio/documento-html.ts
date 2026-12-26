/** Texto do documento (JSON do editor) em HTML. As etiquetas são as mesmas que o editor lê de volta; nada do texto vira código. */
type No = { type?: string; text?: string; attrs?: Record<string, unknown> | null; marks?: { type: string; attrs?: Record<string, unknown> | null }[]; content?: No[] }

export const escapar = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const numero = (v: unknown, padrao: number) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 1000 ? (v as number) : padrao)
const linkSeguro = (v: unknown) => { const s = String(v ?? '').trim(); return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s) ? s : '' }
const imagemSegura = (v: unknown) => { const s = String(v ?? '').trim(); return /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(s) ? s : '' }

const MARCA: Record<string, string> = { bold: 'strong', italic: 'em', strike: 's', underline: 'u', code: 'code', highlight: 'mark' }
const BLOCO: Record<string, string> = { paragraph: 'p', bulletList: 'ul', listItem: 'li', blockquote: 'blockquote', tableRow: 'tr' }

function texto(no: No): string {
  return (no.marks ?? []).reduce((html, m) => {
    if (m.type === 'link') { const href = linkSeguro(m.attrs?.href); return href ? `<a href="${escapar(href)}" target="_blank" rel="noopener noreferrer nofollow">${html}</a>` : html }
    const tag = MARCA[m.type]
    return tag ? `<${tag}>${html}</${tag}>` : html
  }, escapar(no.text))
}

function celula(tag: string, no: No, dentro: string): string {
  const c = numero(no.attrs?.colspan, 1), r = numero(no.attrs?.rowspan, 1)
  return `<${tag}${c > 1 ? ` colspan="${c}"` : ''}${r > 1 ? ` rowspan="${r}"` : ''}>${dentro}</${tag}>`
}

function desenhar(no: No, nivel: number): string {
  if (nivel > 60) return ''
  if (no.type === 'text') return texto(no)
  const dentro = (no.content ?? []).map((x) => desenhar(x, nivel + 1)).join('')
  const a = no.attrs ?? {}
  switch (no.type) {
    case 'heading': { const n = Math.min(numero(a.level, 2), 6); return `<h${n}>${dentro}</h${n}>` }
    case 'orderedList': { const i = numero(a.start, 1); return `<ol${i > 1 ? ` start="${i}"` : ''}>${dentro}</ol>` }
    case 'codeBlock': return `<pre><code>${dentro}</code></pre>`
    case 'horizontalRule': return '<hr>'
    case 'hardBreak': return '<br>'
    case 'taskList': return `<ul data-type="taskList">${dentro}</ul>`
    case 'taskItem': return `<li data-type="taskItem" data-checked="${a.checked === true}"><label contenteditable="false"><input type="checkbox" disabled${a.checked === true ? ' checked' : ''}></label><div>${dentro}</div></li>`
    case 'table': return `<table><tbody>${dentro}</tbody></table>`
    case 'tableHeader': return celula('th', no, dentro)
    case 'tableCell': return celula('td', no, dentro)
    case 'image': { const src = imagemSegura(a.src); return src ? `<img src="${escapar(src)}" alt="${escapar(a.alt)}"${a.title ? ` title="${escapar(a.title)}"` : ''} style="max-width:100%">` : '' }
    case 'mention': return `<span data-type="mention" data-id="${escapar(a.id)}" data-label="${escapar(a.label)}">@${escapar(a.label ?? a.id)}</span>`
  }
  const tag = BLOCO[no.type ?? '']
  return tag ? `<${tag}>${dentro}</${tag}>` : dentro
}

export function documentoParaHtml(conteudo: unknown): string {
  return conteudo && typeof conteudo === 'object' ? desenhar(conteudo as No, 0) : ''
}
