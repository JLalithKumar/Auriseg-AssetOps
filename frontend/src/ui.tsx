import { AlertCircle, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

export function Brand() {
  return <div className="brand"><img width="36" height="36" src="/mark.svg" alt="" />AssetOps</div>
}

export function Loading() {
  return <div className="state" role="status"><LoaderCircle className="animate-spin" />Loading…</div>
}

export function Failure({ error, retry }: { error: Error; retry?: () => void }) {
  return <div role="alert" className="failure"><AlertCircle size={18} />
    <span>{error.message}</span>{retry && <button type="button" onClick={retry}>Retry</button>}
  </div>
}

export function Field({ label, error, children, hint, id }: {
  label: string; error?: string; children: ReactNode; hint?: string; id: string
}) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
    {error ? <p role="alert" id={id + '-error'}>{error}</p> : hint && <small>{hint}</small>}
  </div>
}
