import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Source } from './model'

export function ConnectionMenu({ x, y, trigger, label, sources, onRemove, onClose }: {
  x: number
  y: number
  trigger: HTMLElement
  label: string
  sources: Source[]
  onRemove: (source: Source) => void
  onClose: () => void
}) {
  const menu = useRef<HTMLDivElement>(null)
  // Keep listeners stable while live synth values rerender the controls.
  const close = useRef(onClose)
  close.current = onClose
  useLayoutEffect(() => {
    const element = menu.current!
    const rect = element.getBoundingClientRect()
    element.style.left = `${Math.max(8, Math.min(x, window.innerWidth - rect.width - 8))}px`
    element.style.top = `${Math.max(8, Math.min(y, window.innerHeight - rect.height - 8))}px`
    element.querySelector('button')?.focus({ preventScroll: true })
  }, [x, y])
  useEffect(() => {
    const dismiss = () => close.current()
    const outside = (event: globalThis.PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) dismiss()
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('blur', dismiss)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('blur', dismiss)
    }
  }, [])
  return createPortal(
    <div
      ref={menu}
      className="sy-connection-menu"
      role="menu"
      aria-label={`Connections to ${label}`}
      style={{ left: x, top: y }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onClose()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') {
          e.preventDefault()
          onClose()
          trigger.focus()
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault()
          const items = Array.from(e.currentTarget.querySelectorAll('button'))
          const current = items.indexOf(document.activeElement as HTMLButtonElement)
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
            : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
          items[next]?.focus()
        }
      }}
    >
      {sources.map((source) => (
        <button
          key={source}
          type="button"
          role="menuitem"
          onClick={() => {
            onRemove(source)
            onClose()
            trigger.focus()
          }}
        >
          Remove {source === 'lfo' ? 'LFO' : 'ENV 2'}
        </button>
      ))}
    </div>,
    document.body,
  )
}
