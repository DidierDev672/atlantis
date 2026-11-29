import { memo } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faBroom,
  faCircleCheck,
  faClock,
  faHouseCrack,
  faScrewdriverWrench,
  faShirt,
  faSpinner,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons'
import type {
  EstadoProceso,
  PrioridadProceso,
  TipoProceso,
} from '../../domain/proceso-operativo'

const TIPO_STYLES: Record<
  TipoProceso,
  { label: string; icon: typeof faBroom; className: string }
> = {
  limpieza: {
    label: 'Limpieza',
    icon: faBroom,
    className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  lavanderia: {
    label: 'Lavandería',
    icon: faShirt,
    className: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
  mantenimiento: {
    label: 'Mantenimiento',
    icon: faScrewdriverWrench,
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  dano_habitaciones: {
    label: 'Daño en habitaciones',
    icon: faHouseCrack,
    className: 'border-danger/30 bg-danger/10 text-danger',
  },
  dano_lavanderia: {
    label: 'Daño en lavandería',
    icon: faTriangleExclamation,
    className: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
}

const PRIORIDAD_STYLES: Record<PrioridadProceso, { label: string; className: string }> = {
  baja: {
    label: 'Prioridad baja',
    className: 'border-line bg-canvas text-ink-muted',
  },
  media: {
    label: 'Prioridad media',
    className: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  alta: {
    label: 'Prioridad alta',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  urgente: {
    label: 'Urgente',
    className: 'border-danger/35 bg-danger/12 text-danger',
  },
}

const ESTADO_STYLES: Record<
  EstadoProceso,
  { label: string; icon: typeof faClock; className: string }
> = {
  pendiente: {
    label: 'Pendiente',
    icon: faClock,
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  en_proceso: {
    label: 'En proceso',
    icon: faSpinner,
    className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  completado: {
    label: 'Completado',
    icon: faCircleCheck,
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
}

export const ProcesoTipoBadge = memo(function ProcesoTipoBadge({
  tipo,
}: {
  tipo: TipoProceso
}) {
  const meta = TIPO_STYLES[tipo]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
    >
      <FontAwesomeIcon icon={meta.icon} className="size-3" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
})

export const ProcesoPrioridadBadge = memo(function ProcesoPrioridadBadge({
  prioridad,
}: {
  prioridad: PrioridadProceso
}) {
  const meta = PRIORIDAD_STYLES[prioridad]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.className}`}
    >
      {meta.label}
    </span>
  )
})

export const ProcesoEstadoBadge = memo(function ProcesoEstadoBadge({
  estado,
}: {
  estado: EstadoProceso
}) {
  const meta = ESTADO_STYLES[estado]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
    >
      <FontAwesomeIcon icon={meta.icon} className="size-3" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
})
