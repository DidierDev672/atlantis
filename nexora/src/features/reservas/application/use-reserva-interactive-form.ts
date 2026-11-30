import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { parseISODate, toISODate } from '../../../shared/date-picker';
import { calculateNights, type PersonApiResponse } from '../domain/reserva';
import {
  ESTADO_DROPDOWN_OPTIONS,
  ESTADOS_RESERVA,
  buildPersonDropdownOptions,
  getTodayString,
  getTomorrowString,
  resolveCompanionById,
} from '../domain/reserva-form-config';
import { useHuespedesRegistradosStore } from './use-huespedes-registrados-store';
import { useReservaCatalogs } from './use-reserva-catalogs';
import { useReservaSubmit } from './use-reserva-submit';
import { invalidateSharedPersonsCatalog } from '../infrastructure/reservas-shared-catalog';

export function useReservaInteractiveForm() {
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const handleInitialRoom = useCallback((firstRoomId: string) => {
    setSelectedRoomId((prev) => prev || firstRoomId);
  }, []);

  const {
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
  } = useReservaCatalogs(handleInitialRoom);

  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [checkInDate, setCheckInDate] = useState(getTodayString);
  const [checkOutDate, setCheckOutDate] = useState(getTomorrowString);
  const [numberOfGuests, setNumberOfGuests] = useState<number>(1);
  const [guestDirection, setGuestDirection] = useState<number>(1);
  const [stateValue, setStateValue] = useState<string>('pending');
  const [customTotalPrice, setCustomTotalPrice] = useState<number | null>(null);

  const syncSelectedHuespedes = useHuespedesRegistradosStore(
    (s) => s.syncSelectedHuespedes
  );
  const addHuespedId = useHuespedesRegistradosStore((s) => s.addHuespedId);
  const clearHuespedes = useHuespedesRegistradosStore((s) => s.clearHuespedes);

  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [isAcompanantesModalOpen, setIsAcompanantesModalOpen] = useState(false);
  const [companions, setCompanions] = useState<PersonApiResponse[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const {
    submitting,
    submitStatusCode,
    submitFeedback,
    setSubmitFeedback,
    successReservation,
    submitReservation,
    resetSubmitState,
  } = useReservaSubmit();

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId),
    [rooms, selectedRoomId]
  );

  const selectedPerson = useMemo(
    () => persons.find((p) => p.id === selectedPersonId),
    [persons, selectedPersonId]
  );

  const selectedCompanions = useMemo<PersonApiResponse[]>(() => {
    if (selectedPersonIds.length <= 1) return [];
    const storeHuespedes = useHuespedesRegistradosStore.getState().huespedes;
    return selectedPersonIds.slice(1).map(
      (id) =>
        resolveCompanionById(id, persons, companions, storeHuespedes) || {
          id,
          name: 'Acompañante registrado',
          document_number: '',
          document_type: 'national_id',
          phone_number: '',
          email: '',
        }
    );
  }, [selectedPersonIds, persons, companions]);

  const personDropdownOptions = useMemo(
    () => buildPersonDropdownOptions(persons),
    [persons]
  );

  const nights = useMemo(
    () => calculateNights(checkInDate, checkOutDate),
    [checkInDate, checkOutDate]
  );

  const parsedCheckIn = useMemo(
    () => (checkInDate ? parseISODate(checkInDate) : null),
    [checkInDate]
  );
  const parsedCheckOut = useMemo(
    () => (checkOutDate ? parseISODate(checkOutDate) : null),
    [checkOutDate]
  );
  const todayMinDate = useMemo(
    () => parseISODate(getTodayString()) ?? undefined,
    []
  );

  const suggestedPrice = useMemo(() => {
    const roomPrice = selectedRoom ? selectedRoom.price : 160000;
    return Math.max(nights, 1) * roomPrice;
  }, [nights, selectedRoom]);

  const effectiveTotalPrice =
    customTotalPrice !== null ? customTotalPrice : suggestedPrice;

  const selectedStateObj = useMemo(
    () => ESTADOS_RESERVA.find((item) => item.value === stateValue),
    [stateValue]
  );

  const handleNumberOfGuestsChange = useCallback(
    (newVal: number) => {
      const max = selectedRoom ? selectedRoom.capacity : 10;
      const sanitized = Math.max(1, Math.min(max, newVal));
      if (sanitized !== numberOfGuests) {
        setGuestDirection(sanitized > numberOfGuests ? 1 : -1);
      }
      setNumberOfGuests(sanitized);
      setErrors((p) => (p.numberOfGuests ? { ...p, numberOfGuests: '' } : p));

      if (selectedPersonIds.length > sanitized) {
        const trimmedIds = selectedPersonIds.slice(0, sanitized);
        setSelectedPersonIds(trimmedIds);
        setSelectedPersonId(trimmedIds[0] || '');
        syncSelectedHuespedes(trimmedIds, persons);
      }
      if (companions.length > sanitized - 1) {
        setCompanions((prev) => prev.slice(0, Math.max(0, sanitized - 1)));
      }
      if (sanitized > 1 && companions.length < sanitized - 1) {
        setIsAcompanantesModalOpen(true);
      }
    },
    [
      selectedRoom,
      numberOfGuests,
      selectedPersonIds,
      persons,
      companions.length,
      syncSelectedHuespedes,
    ]
  );

  const handleHuespedesMultiChange = useCallback(
    (newIds: string[]) => {
      const maxCapacity = selectedRoom ? selectedRoom.capacity : 10;
      let nextIds = newIds;

      if (selectedRoom && nextIds.length > selectedRoom.capacity) {
        setErrors((p) => ({
          ...p,
          numberOfGuests: `La habitación ${selectedRoom.number} admite un máximo de ${selectedRoom.capacity} personas.`,
        }));
        nextIds = nextIds.slice(0, selectedRoom.capacity);
      } else {
        setErrors((p) => (p.numberOfGuests ? { ...p, numberOfGuests: '' } : p));
      }

      setSelectedPersonIds(nextIds);
      setSelectedPersonId(nextIds[0] || '');
      setErrors((p) => (p.personId ? { ...p, personId: '' } : p));

      const nextGuestCount = Math.max(1, Math.min(maxCapacity, nextIds.length || 1));
      if (nextGuestCount !== numberOfGuests) {
        setGuestDirection(nextGuestCount > numberOfGuests ? 1 : -1);
      }
      setNumberOfGuests(nextGuestCount);

      const storeHuespedes = useHuespedesRegistradosStore.getState().huespedes;
      setCompanions(
        nextIds
          .slice(1)
          .map((id) =>
            resolveCompanionById(id, persons, companions, storeHuespedes)
          )
          .filter((c): c is PersonApiResponse => c !== null)
      );
      syncSelectedHuespedes(nextIds, persons);
    },
    [selectedRoom, numberOfGuests, persons, companions, syncSelectedHuespedes]
  );

  const handleSaveCompanion = useCallback(
    (newCompanion: PersonApiResponse, slotIndex: number) => {
      setCompanions((prev) => {
        const copy = [...prev];
        copy[slotIndex] = newCompanion;
        return copy;
      });
      invalidateSharedPersonsCatalog();
      setPersons((prev) => [
        newCompanion,
        ...prev.filter((p) => p.id !== newCompanion.id),
      ]);
      addHuespedId(newCompanion.id, {
        name: newCompanion.name,
        document_number: newCompanion.document_number,
        document_type: newCompanion.document_type,
        email: newCompanion.email,
        phone_number: newCompanion.phone_number,
        isTitular: false,
      });
      setSelectedPersonIds((prev) =>
        prev.includes(newCompanion.id) ? prev : [...prev, newCompanion.id]
      );
    },
    [addHuespedId, setPersons]
  );

  const handleCheckInChange = useCallback(
    (newCheckIn: string) => {
      setCheckInDate(newCheckIn);
      setErrors((p) => (p.checkInDate ? { ...p, checkInDate: '' } : p));

      if (checkOutDate && newCheckIn && newCheckIn >= checkOutDate) {
        const parsedIn = parseISODate(newCheckIn);
        if (parsedIn) {
          const nextDay = new Date(
            parsedIn.getFullYear(),
            parsedIn.getMonth(),
            parsedIn.getDate() + 1
          );
          setCheckOutDate(toISODate(nextDay));
        }
      }
    },
    [checkOutDate]
  );

  const handleCheckOutChange = useCallback((newCheckOut: string) => {
    setCheckOutDate(newCheckOut);
    setErrors((p) => (p.checkOutDate ? { ...p, checkOutDate: '' } : p));
  }, []);

  const handleGuestCreated = useCallback(
    (newPerson: PersonApiResponse) => {
      invalidateSharedPersonsCatalog();
      setPersons((prev) => [
        newPerson,
        ...prev.filter((p) => p.id !== newPerson.id),
      ]);
      setSelectedPersonId(newPerson.id);
      setSelectedPersonIds((prev) => Array.from(new Set([newPerson.id, ...prev])));
      addHuespedId(newPerson.id, {
        name: newPerson.name,
        document_number: newPerson.document_number,
        document_type: newPerson.document_type,
        email: newPerson.email,
        phone_number: newPerson.phone_number,
        isTitular: true,
      });
      setErrors((p) => (p.personId ? { ...p, personId: '' } : p));
    },
    [addHuespedId, setPersons]
  );

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      await submitReservation({
        selectedPersonId,
        selectedPersonIds,
        companions,
        checkInDate,
        checkOutDate,
        numberOfGuests,
        selectedRoom,
        selectedPerson,
        nights,
        effectiveTotalPrice,
        stateValue,
        stateLabel: selectedStateObj?.label || stateValue,
        onValidationErrors: setErrors,
      });
    },
    [
      submitReservation,
      selectedPersonId,
      selectedPersonIds,
      companions,
      checkInDate,
      checkOutDate,
      numberOfGuests,
      selectedRoom,
      selectedPerson,
      nights,
      effectiveTotalPrice,
      stateValue,
      selectedStateObj,
    ]
  );

  const handleResetForm = useCallback(() => {
    setSelectedRoomId('');
    setSelectedPersonId('');
    setSelectedPersonIds([]);
    clearHuespedes();
    setCheckInDate(getTodayString());
    setCheckOutDate(getTomorrowString());
    setNumberOfGuests(1);
    setGuestDirection(1);
    setCompanions([]);
    setIsAcompanantesModalOpen(false);
    setStateValue('pending');
    setCustomTotalPrice(null);
    setErrors({});
    setPersonError(null);
    resetSubmitState();
  }, [clearHuespedes, setPersonError, resetSubmitState]);

  const handleClearTotalPriceError = useCallback(() => {
    setErrors((p) => (p.totalPrice ? { ...p, totalPrice: '' } : p));
  }, []);

  return {
    loadingRooms,
    roomError,
    persons,
    loadingPersons,
    personError,
    handleRetryRooms,
    handleRetryPersons,
    selectedRoom,
    selectedPerson,
    selectedPersonId,
    selectedPersonIds,
    selectedCompanions,
    personDropdownOptions,
    estadoDropdownOptions: ESTADO_DROPDOWN_OPTIONS,
    checkInDate,
    checkOutDate,
    parsedCheckIn,
    parsedCheckOut,
    todayMinDate,
    nights,
    suggestedPrice,
    effectiveTotalPrice,
    customTotalPrice,
    setCustomTotalPrice,
    handleClearTotalPriceError,
    numberOfGuests,
    guestDirection,
    stateValue,
    setStateValue,
    selectedStateObj,
    companions,
    isGuestModalOpen,
    setIsGuestModalOpen,
    isAcompanantesModalOpen,
    setIsAcompanantesModalOpen,
    errors,
    submitting,
    submitStatusCode,
    submitFeedback,
    setSubmitFeedback,
    successReservation,
    handleNumberOfGuestsChange,
    handleHuespedesMultiChange,
    handleSaveCompanion,
    handleCheckInChange,
    handleCheckOutChange,
    handleGuestCreated,
    handleSubmit,
    handleResetForm,
  };
}
