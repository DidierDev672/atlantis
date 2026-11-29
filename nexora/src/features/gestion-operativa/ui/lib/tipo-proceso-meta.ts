import {
  faBroom,
  faHouseCrack,
  faScrewdriverWrench,
  faShirt,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons'
import type { TipoProceso } from '../../domain/proceso-operativo'

export const TIPO_BADGE_META: Record<
  TipoProceso,
  { icon: typeof faBroom; activeClass: string; idleClass: string }
> = {
  limpieza: {
    icon: faBroom,
    activeClass: 'border-sky-600 bg-sky-600 text-white shadow-xs',
    idleClass:
      'border-sky-500/30 bg-sky-500/8 text-sky-700 hover:bg-sky-500/15 dark:text-sky-300',
  },
  lavanderia: {
    icon: faShirt,
    activeClass: 'border-indigo-600 bg-indigo-600 text-white shadow-xs',
    idleClass:
      'border-indigo-500/30 bg-indigo-500/8 text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300',
  },
  mantenimiento: {
    icon: faScrewdriverWrench,
    activeClass: 'border-amber-600 bg-amber-600 text-white shadow-xs',
    idleClass:
      'border-amber-500/30 bg-amber-500/10 text-amber-800 hover:bg-amber-500/18 dark:text-amber-300',
  },
  dano_habitaciones: {
    icon: faHouseCrack,
    activeClass: 'border-danger bg-danger text-white shadow-xs',
    idleClass: 'border-danger/30 bg-danger/8 text-danger hover:bg-danger/15',
  },
  dano_lavanderia: {
    icon: faTriangleExclamation,
    activeClass: 'border-rose-600 bg-rose-600 text-white shadow-xs',
    idleClass:
      'border-rose-500/30 bg-rose-500/8 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300',
  },
}
