import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../../lib/api';
import { getActiveHeadquarterId } from '../../../shared/auth-storage';
import { BoundedTtlCache } from '../../../shared/lib/bounded-ttl-cache';
import {
  validateStatusCode,
  type StatusCodeValidationResult,
} from '../../../shared/lib/status-code-validator';
import { fetchReservasFromApi } from '../../reservas/infrastructure/api-reserva-list-repository';
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer';
import {
  ROOM_STATE_LABELS,
  buildRoomStateSlices,
  classifyCanonicalRoomState,
  filterTodayReservasStrict,
  type CanonicalRoomState,
  type DashboardFloorGroup,
  type DashboardRoomItem,
  type TodayReservaCardItem,
} from '../domain/home-dashboard-overview';

interface RawRoomDto {
  id: string | number;
  number?: string | number;
  floor?: string | number;
  status?: string;
  building_id?: string;
  headquarters_id?: string;
  price_override?: number | string | null;
  price?: number | string | null;
}

interface RawBuildingDto {
  id: string;
  name?: string;
  headquarters_id?: string;
}

interface RoomsFetchSnapshot {
  rooms: DashboardRoomItem[];
  validation: StatusCodeValidationResult;
}

const roomsOverviewCache = new BoundedTtlCache<string, RoomsFetchSnapshot>(
  8,
  60 * 1000
);

function parseFloorSortValue(floorKey: string): number {
  const num = Number.parseInt(floorKey, 10);
  return Number.isNaN(num) ? 9999 : num;
}

function compareRoomNumberAsc(a: string, b: string): number {
  return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
}

export function buildDashboardFloorGroups(
  rooms: ReadonlyArray<DashboardRoomItem>
): DashboardFloorGroup[] {
  const byFloor = new Map<string, DashboardRoomItem[]>();

  for (const room of rooms) {
    const current = byFloor.get(room.floorKey);
    if (current) {
      current.push(room);
    } else {
      byFloor.set(room.floorKey, [room]);
    }
  }

  return Array.from(byFloor.entries())
    .sort(([a], [b]) => parseFloorSortValue(a) - parseFloorSortValue(b))
    .map(([floorKey, floorRooms]) => {
      const sorted = [...floorRooms].sort((x, y) =>
        compareRoomNumberAsc(x.number, y.number)
      );
      const counts: Record<CanonicalRoomState, number> = {
        occupied: 0,
        maintenance: 0,
        cleaning: 0,
        available: 0,
      };
      for (const r of sorted) {
        counts[r.canonicalState] += 1;
      }

      return {
        floorKey,
        floorLabel: sorted[0]?.floorLabel ?? `Piso ${floorKey}`,
        rooms: sorted,
        counts,
      };
    });
}

async function fetchDashboardRoomsSnapshot(
  forceRefresh = false
): Promise<RoomsFetchSnapshot> {
  const activeHqId = getActiveHeadquarterId() || 'global';
  const cacheKey = `rooms:${activeHqId}`;

  if (!forceRefresh) {
    const cached = roomsOverviewCache.get(cacheKey);
    if (cached) return cached;
  }

  const [roomsRes, buildingsRes] = await Promise.allSettled([
    executeBalancedRequest(() =>
      api.get<unknown>('/room', { validateStatus: () => true })
    ),
    executeBalancedRequest(() =>
      api.get<unknown>('/building', { validateStatus: () => true })
    ),
  ]);

  if (roomsRes.status !== 'fulfilled') {
    return {
      rooms: [],
      validation: validateStatusCode(0),
    };
  }

  const validation = validateStatusCode(roomsRes.value.status);
  if (!validation.isValid) {
    return { rooms: [], validation };
  }

  const rawRooms: RawRoomDto[] = Array.isArray(roomsRes.value.data)
    ? (roomsRes.value.data as RawRoomDto[])
    : roomsRes.value.data &&
        typeof roomsRes.value.data === 'object' &&
        Array.isArray((roomsRes.value.data as { data?: unknown[] }).data)
      ? ((roomsRes.value.data as { data: RawRoomDto[] }).data)
      : [];

  const buildingMap = new Map<string, RawBuildingDto>();
  if (buildingsRes.status === 'fulfilled' && buildingsRes.value.status < 300) {
    const rawBuildings: RawBuildingDto[] = Array.isArray(buildingsRes.value.data)
      ? (buildingsRes.value.data as RawBuildingDto[])
      : buildingsRes.value.data &&
          typeof buildingsRes.value.data === 'object' &&
          Array.isArray((buildingsRes.value.data as { data?: unknown[] }).data)
        ? ((buildingsRes.value.data as { data: RawBuildingDto[] }).data)
        : [];
    for (const b of rawBuildings) {
      if (b?.id) buildingMap.set(String(b.id), b);
    }
  }

  const filteredRaw =
    activeHqId !== 'global' && buildingMap.size > 0
      ? rawRooms.filter((r) => {
          if (r.headquarters_id) return r.headquarters_id === activeHqId;
          if (r.building_id && buildingMap.has(String(r.building_id))) {
            return buildingMap.get(String(r.building_id))?.headquarters_id === activeHqId;
          }
          return true;
        })
      : rawRooms;

  const effectiveRooms = filteredRaw.length > 0 ? filteredRaw : rawRooms;

  const mapped: DashboardRoomItem[] = effectiveRooms.map((raw) => {
    const id = String(raw.id);
    const number = raw.number != null ? String(raw.number).trim() : id.slice(-4);
    const floorRaw = raw.floor != null && String(raw.floor).trim() !== '' ? String(raw.floor).trim() : '1';
    const canonicalState = classifyCanonicalRoomState(raw.status);
    const building = raw.building_id ? buildingMap.get(String(raw.building_id)) : undefined;
    const rawPrice = raw.price_override ?? raw.price;
    const parsedPrice =
      rawPrice != null && rawPrice !== '' ? Number(rawPrice) : null;

    return {
      id,
      number,
      floorKey: floorRaw,
      floorLabel: `Piso ${floorRaw}`,
      canonicalState,
      stateLabel: ROOM_STATE_LABELS[canonicalState],
      buildingName: building?.name,
      price: parsedPrice != null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
    };
  });

  const snapshot: RoomsFetchSnapshot = { rooms: mapped, validation };
  roomsOverviewCache.set(cacheKey, snapshot);
  return snapshot;
}

export function useDashboardHomeData() {
  const [todayReservas, setTodayReservas] = useState<TodayReservaCardItem[]>([]);
  const [rooms, setRooms] = useState<DashboardRoomItem[]>([]);
  const [loadingReservas, setLoadingReservas] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [reservasError, setReservasError] =
    useState<StatusCodeValidationResult | null>(null);
  const [roomsError, setRoomsError] =
    useState<StatusCodeValidationResult | null>(null);
  const mountedRef = useRef(true);

  const loadAll = useCallback(async (forceRefresh = false) => {
    setLoadingReservas(true);
    setLoadingRooms(true);
    setReservasError(null);
    setRoomsError(null);

    const [reservasTask, roomsTask] = await Promise.allSettled([
      fetchReservasFromApi({ forceRefresh }),
      fetchDashboardRoomsSnapshot(forceRefresh),
    ]);

    if (!mountedRef.current) return;

    if (reservasTask.status === 'fulfilled') {
      const res = reservasTask.value;
      if (!res.validation.isValid) {
        setReservasError(res.validation);
      }
      setTodayReservas(filterTodayReservasStrict(res.items, new Date()));
    } else {
      setReservasError(validateStatusCode(0));
    }
    setLoadingReservas(false);

    if (roomsTask.status === 'fulfilled') {
      const snap = roomsTask.value;
      if (!snap.validation.isValid) {
        setRoomsError(snap.validation);
      }
      setRooms(snap.rooms);
    } else {
      setRoomsError(validateStatusCode(0));
    }
    setLoadingRooms(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void Promise.resolve().then(() => {
      if (mountedRef.current) {
        void loadAll(false);
      }
    });

    const handleRefresh = () => {
      void loadAll(true);
    };
    window.addEventListener('nexora:reservas-updated', handleRefresh);
    window.addEventListener('nexora:headquarter-change', handleRefresh);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('nexora:reservas-updated', handleRefresh);
      window.removeEventListener('nexora:headquarter-change', handleRefresh);
    };
  }, [loadAll]);

  const stateSlices = useMemo(() => buildRoomStateSlices(rooms), [rooms]);
  const floorGroups = useMemo(() => buildDashboardFloorGroups(rooms), [rooms]);

  const reload = useCallback(() => {
    void loadAll(true);
  }, [loadAll]);

  return {
    todayReservas,
    rooms,
    stateSlices,
    floorGroups,
    loadingReservas,
    loadingRooms,
    reservasError,
    roomsError,
    reload,
  };
}
