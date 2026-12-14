import { useEffect, useRef } from 'react'
import { Blueprint } from './Blueprint'

export function Equipment() {
  const holder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = holder.current!
    const desktop = matchMedia('(min-width: 821px)')
    let release: (() => void) | undefined
    let revision = 0
    const update = async () => {
      const current = ++revision
      release?.()
      release = undefined
      if (!desktop.matches) return
      try {
        const { mount } = await import('./equipmentScene')
        if (current === revision) release = mount(host)
      } catch {
        // The static illustration remains available without WebGL or the optional chunk.
      }
    }
    void update()
    desktop.addEventListener('change', update)
    return () => {
      revision++
      desktop.removeEventListener('change', update)
      release?.()
    }
  }, [])
  return <div ref={holder} className="equipment" aria-hidden="true"><Blueprint /></div>
}
