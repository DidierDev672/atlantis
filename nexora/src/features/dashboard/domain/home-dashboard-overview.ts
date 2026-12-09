import type { ReservaViewItem } from '../../reservas/domain/reserva-list-types';
import type { NavId } from '../ui/navigation';

export type CanonicalRoomState =
  | 'occupied'
  | 'maintenance'
  | 'cleaning'
  | 'available';

export interface HomeCarouselCardItem {
  id: NavId;
  title: string;
  badgeText: string;
  ctaLabel: string;
  iconKey: 'habitacion' | 'personas' | 'reservas' | 'servicios';
  accentClass: string;
}

export const HOME_CAROUSEL_CARDS: readonly HomeCarouselCardItem[] = [
  {
    id: 'habitacion',
    title: 'Habitaciones',
    badgeText: 'Tiempo real',
    ctaLabel: 'Abrir habitaciones',
    iconKey: 'habitacion',
    accentClass: 'bg-primary/12 text-primary border-primary/25',
  },
  {
    id: 'personas',
    title: 'Registros',
    badgeText: 'Control diario',
    ctaLabel: 'Abrir registros',
    iconKey: 'personas',
    accentClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  },
  {
    id: 'reservas',
    title: 'Reservas',
    badgeText: 'Agenda activa',
    ctaLabel: 'Abrir reservas',
    iconKey: 'reservas',
    accentClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
  },
  {
    id: 'servicios',
    title: 'Servicio de habitaciones',
    badgeText: 'Room service',
    ctaLabel: 'Abrir servicios',
    iconKey: 'servicios',
    accentClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
  },
] as const;

export interface DashboardRoomItem {
  id: string;
  number: string;
  floorKey: string;
  floorLabel: string;
  canonicalState: CanonicalRoomState;
  stateLabel: string;
  buildingName?: string;
  price?: number | null;
}

export interface RoomStateSlice {
  key: CanonicalRoomState;
  label: string;
  count: number;
  percentage: number;
  strokeHex: string;
  dotClass: string;
  badgeClass: string;
}

export interface DashboardFloorGroup {
  floorKey: string;
  floorLabel: string;
  rooms: DashboardRoomItem[];
  counts: Record<CanonicalRoomState, number>;
}

export type TodayReservaBadgeKind = 'llega_hoy' | 'sale_hoy' | 'en_estancia';

export interface TodayReservaCardItem {
  reserva: ReservaViewItem;
  kind: TodayReservaBadgeKind;
  kindLabel: string;
  timeFormatted: string;
}

export function classifyCanonicalRoomState(
  rawStatus?: string | null
): CanonicalRoomState {
  const norm = (rawStatus || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  if (
    norm === 'occupied' ||
    norm === 'busy' ||
    norm.includes('ocup') ||
    norm.includes('busy')
  ) {
    return 'occupied';
  }
  if (
    norm === 'maintenance' ||
    norm.includes('manten') ||
    norm.includes('out_of_service') ||
    norm.includes('fuera')
  ) {
    return 'maintenance';
  }
  if (
    norm === 'cleaning' ||
    norm.includes('limp') ||
    norm.includes('aseo') ||
    norm.includes('dirty')
  ) {
    return 'cleaning';
  }
  return 'available';
}

export const ROOM_STATE_LABELS: Record<CanonicalRoomState, string> = {
  occupied: 'Ocupada',
  maintenance: 'Mantenimiento',
  cleaning: 'Limpieza',
  available: 'Disponible',
};

export function buildRoomStateSlices(
  rooms: ReadonlyArray<DashboardRoomItem>
): RoomStateSlice[] {
  const counts: Record<CanonicalRoomState, number> = {
    occupied: 0,
    maintenance: 0,
    cleaning: 0,
    available: 0,
  };

  for (const room of rooms) {
    counts[room.canonicalState] += 1;
  }

  const total = rooms.length;
  const pct = (val: number) =>
    total > 0 ? Math.round((val / total) * 100) : 0;

  return [
    {
      key: 'occupied',
      label: 'Ocupada',
      count: counts.occupied,
      percentage: pct(counts.occupied),
      strokeHex: '#EF4444',
      dotClass: 'bg-red-500',
      badgeClass:
        'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
    },
    {
      key: 'maintenance',
      label: 'Mantenimiento',
      count: counts.maintenance,
      percentage: pct(counts.maintenance),
      strokeHex: '#F59E0B',
      dotClass: 'bg-amber-500',
      badgeClass:
        'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    {
      key: 'cleaning',
      label: 'Limpieza',
      count: counts.cleaning,
      percentage: pct(counts.cleaning),
      strokeHex: '#2F5BFF',
      dotClass: 'bg-primary',
      badgeClass: 'border-primary/30 bg-primary/10 text-primary',
    },
    {
      key: 'available',
      label: 'Disponible',
      count: counts.available,
      percentage: pct(counts.available),
      strokeHex: '#10B981',
      dotClass: 'bg-emerald-500',
      badgeClass:
        'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
  ];
}

function toBogotaDayKey(dateInput: Date | string): string | null {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

function formatBogotaHour(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '--:--';
  return parsed.toLocaleTimeString('es-CO', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Filtra estrictamente las reservas correspondientes al día actual en zona `America/Bogota`.
 */
export function filterTodayReservasStrict(
  items: ReadonlyArray<ReservaViewItem>,
  now = new Date()
): TodayReservaCardItem[] {
  const todayKey = toBogotaDayKey(now);
  if (!todayKey) return [];

  const result: TodayReservaCardItem[] = [];

  for (const item of items) {
    const normState = (item.state || '').trim().toLowerCase();
    if (normState === 'canceled' || normState === 'cancelled' || normState === 'cancelada') {
      continue;
    }

    const inKey = toBogotaDayKey(item.checkInDate);
    const outKey = toBogotaDayKey(item.checkOutDate);

    if (inKey === todayKey) {
      result.push({
        reserva: item,
        kind: 'llega_hoy',
        kindLabel: 'Entrada hoy',
        timeFormatted: formatBogotaHour(item.checkInDate),
      });
    } else if (outKey === todayKey) {
      result.push({
        reserva: item,
        kind: 'sale_hoy',
        kindLabel: 'Salida hoy',
        timeFormatted: formatBogotaHour(item.checkOutDate),
      });
    } else if (inKey && outKey && inKey < todayKey && outKey > todayKey) {
      result.push({
        reserva: item,
        kind: 'en_estancia',
        kindLabel: 'En estancia hoy',
        timeFormatted: formatBogotaHour(item.checkOutDate),
      });
    }
  }

  return result;
}
