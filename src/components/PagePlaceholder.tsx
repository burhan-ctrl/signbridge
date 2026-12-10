import type { ReactNode } from 'react'

type Props = {
  title: string
  phase: string
  children: ReactNode
}

/** Temporary page body until the feature is built in its phase. */
export function PagePlaceholder({ title, phase, children }: Props) {
  return (
    <section aria-labelledby="page-title" className="max-w-2xl space-y-4">
      <h1 id="page-title" className="text-3xl font-bold tracking-tight">
        {title}
      </h1>
      <div className="space-y-3 text-lg leading-relaxed text-slate-200">{children}</div>
      <p className="inline-block rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">
        Arrives in {phase}
      </p>
    </section>
  )
}
