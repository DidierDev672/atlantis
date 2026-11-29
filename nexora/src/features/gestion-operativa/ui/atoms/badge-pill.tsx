import { memo } from 'react'

export interface BadgePillProps {
  label: string
  active: boolean
  onClick: () => void
}

export const BadgePill = memo(function BadgePill({
  label,
  active,
  onClick,
}: BadgePillProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-9 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
        active
          ? 'border-primary bg-primary text-cream shadow-xs'
          : 'border-line bg-canvas text-ink-muted hover:border-primary/40 hover:text-ink'
      }`}
    >
      {label}
    </button>
  )
})
