import { useCallback, useEffect, useState } from 'react';
import type { PersonApiResponse } from '../domain/reserva';
import {
  mapSharedPersonsToOptions,
  mapSharedRoomsToOptions,
  type RoomOption,
} from '../domain/reserva-form-config';
import {
  fetchSharedPersons,
  fetchSharedRooms,
} from '../infrastructure/reservas-shared-catalog';

export function useReservaCatalogs(
  onInitialRoomResolved: (firstRoomId: string) => void
) {
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [persons, setPersons] = useState<PersonApiResponse[]>([]);
  const [loadingPersons, setLoadingPersons] = useState(true);
  const [personError, setPersonError] = useState<string | null>(null);

  // Carga paralela y compartida de habitaciones (/room) y personas (/persons)
  useEffect(() => {
    let isMounted = true;

    Promise.all([
      fetchSharedRooms().finally(() => {
        if (isMounted) setLoadingRooms(false);
      }),
      fetchSharedPersons().finally(() => {
        if (isMounted) setLoadingPersons(false);
      }),
    ]).then(([roomsRes, personsRes]) => {
      if (!isMounted) return;

      if (roomsRes.ok) {
        const mappedRooms = mapSharedRoomsToOptions(roomsRes.items);
        setRooms(mappedRooms);
        if (mappedRooms.length > 0) {
          onInitialRoomResolved(mappedRooms[0].id);
        }
      } else {
        setRoomError(
          roomsRes.validation.message ||
            'No pudimos consultar las habitaciones en este momento. Por favor verifica tu conexión o reintenta.'
        );
      }

      if (personsRes.ok) {
        setPersons(mapSharedPersonsToOptions(personsRes.items));
      } else {
        setPersonError(
          personsRes.validation.message ||
            'No pudimos consultar la lista de huéspedes en este momento. Por favor verifica tu conexión o reintenta.'
        );
      }
    });

    return () => {
      isMounted = false;
    };
  }, [onInitialRoomResolved]);

  const handleRetryRooms = useCallback(async () => {
    setLoadingRooms(true);
    setRoomError(null);
    const res = await fetchSharedRooms({ forceRefresh: true });
    if (res.ok) {
      setRooms(mapSharedRoomsToOptions(res.items));
    } else {
      setRoomError(
        res.validation.message || 'No se pudo obtener la lista de habitaciones.'
      );
    }
    setLoadingRooms(false);
  }, []);

  const handleRetryPersons = useCallback(async () => {
    setLoadingPersons(true);
    setPersonError(null);
    const res = await fetchSharedPersons({ forceRefresh: true });
    if (res.ok) {
      setPersons(mapSharedPersonsToOptions(res.items));
    } else {
      setPersonError(
        res.validation.message || 'No se pudo obtener la lista de huéspedes.'
      );
    }
    setLoadingPersons(false);
  }, []);

  return {
    rooms,
    loadingRooms,
    roomError,
    persons,
    setPersons,
    loadingPersons,
    personError,
    setPersonError,
    handleRetryRooms,
    handleRetryPersons,
  };
}
