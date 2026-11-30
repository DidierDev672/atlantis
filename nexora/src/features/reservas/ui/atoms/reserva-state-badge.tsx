import { memo } from 'react';
import { motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCircleCheck,
  faCircleDot,
  faClock,
  faBan,
  faTriangleExclamation,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { popIn } from '../../../../design-tokens/motion';
import type { ReservaTone } from '../../domain/reserva-list-types';

export type ReservaNormalizedState =
  | 'completed'
  | 'scheduled'
  | 'in_progress'
  | 'warning'
  | 'urgent'
  | 'canceled'
  | 'default';

export interface ReservaStateBadgeProps {
  label: string;
  tone?: ReservaTone;
  status?: string;
  size?: 'sm' | 'md';
  className?: string;
}

interface StateStyleConfig {
  hex: string;
  bg: string;
  border: string;
  textClass: string;
  icon: IconDefinition;
}

const STATE_THEMES: Record<ReservaNormalizedState, StateStyleConfig> = {
  completed: {
    hex: '#9ABC05',
    bg: 'rgba(154, 188, 5, 0.14)',
    border: 'rgba(154, 188, 5, 0.38)',
    textClass: 'text-[#586b03] dark:text-[#c4ea15]',
    icon: faCircleCheck,
  },
  scheduled: {
    hex: '#10b981',
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.35)',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    icon: faCircleCheck,
  },
  in_progress: {
    hex: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.14)',
    border: 'rgba(59, 130, 246, 0.35)',
    textClass: 'text-blue-800 dark:text-blue-300',
    icon: faCircleDot,
  },
  warning: {
    hex: '#d97706',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.42)',
    textClass: 'text-amber-800 dark:text-amber-300',
    icon: faClock,
  },
  urgent: {
    hex: '#9c3b31',
    bg: 'rgba(156, 59, 49, 0.14)',
    border: 'rgba(156, 59, 49, 0.4)',
    textClass: 'text-danger',
    icon: faTriangleExclamation,
  },
  canceled: {
    hex: '#f96015',
    bg: 'rgba(249, 96, 21, 0.14)',
    border: 'rgba(249, 96, 21, 0.38)',
    textClass: 'text-[#ab3803] dark:text-[#ff8342]',
    icon: faBan,
  },
  default: {
    hex: '#6d6e76',
    bg: 'rgba(109, 110, 118, 0.14)',
    border: 'rgba(109, 110, 118, 0.35)',
    textClass: 'text-neutral',
    icon: faTriangleExclamation,
  },
};

function normalizeReservaState(
  status?: string,
  label?: string,
  tone?: ReservaTone
): ReservaNormalizedState {
  const norm = `${status || ''} ${label || ''} ${tone || ''}`.toLowerCase();

  if (
    norm.includes('cancelada') ||
    norm.includes('canceled') ||
    norm.includes('cancelled')
  ) {
    return 'canceled';
  }

  if (
    norm.includes('finalizada') ||
    norm.includes('completed') ||
    norm.includes('completada') ||
    tone === 'purple'
  ) {
    return 'completed';
  }

  if (
    norm.includes('entrega hoy') ||
    norm.includes('límite vencido') ||
    norm.includes('vencid') ||
    tone === 'red'
  ) {
    return 'urgent';
  }

  if (
    norm.includes('próxima a entrega') ||
    norm.includes('proxima a entrega') ||
    norm.includes('pendiente') ||
    norm.includes('pending') ||
    tone === 'amber'
  ) {
    return 'warning';
  }

  if (
    norm.includes('programada') ||
    norm.includes('confirmada') ||
    norm.includes('confirmed') ||
    tone === 'emerald'
  ) {
    return 'scheduled';
  }

  if (
    norm.includes('en curso') ||
    norm.includes('progreso') ||
    norm.includes('progress') ||
    tone === 'blue'
  ) {
    return 'in_progress';
  }

  return 'default';
}

export const ReservaStateBadge = memo(function ReservaStateBadge({
  label,
  tone,
  status,
  size = 'sm',
  className = '',
}: ReservaStateBadgeProps) {
  const stateKey = normalizeReservaState(status, label, tone);
  const config = STATE_THEMES[stateKey];
  const sizeClass =
    size === 'sm' ? 'px-2.5 py-0.5 text-xs gap-1.5' : 'px-3 py-1 text-xs gap-2';

  return (
    <motion.span
      variants={popIn}
      initial="hidden"
      animate="visible"
      style={{
        backgroundColor: config.bg,
        borderColor: config.border,
      }}
      className={`inline-flex items-center rounded-full border font-semibold shadow-2xs select-none ${sizeClass} ${config.textClass} ${className}`}
    >
      <FontAwesomeIcon
        icon={config.icon}
        className="size-3 shrink-0"
        style={{ color: config.hex }}
        aria-hidden="true"
      />
      <span className="leading-none">{label}</span>
    </motion.span>
  );
});
