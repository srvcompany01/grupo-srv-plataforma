import { LoadingRows } from '@/components/ui/states'

export default function Carregando() {
  return <div className="max-w-4xl rounded-xl border border-line bg-surface"><LoadingRows rows={8} /></div>
}
