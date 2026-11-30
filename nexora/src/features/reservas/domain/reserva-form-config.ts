import {
  readAuthTokenEmail,
  readTokenEmail,
} from '../../../shared/auth-storage';
import type { DropdownOption } from '../../recursos/ui/molecules/recursos-dropdown';
import type {
  SharedPersonDto,
  SharedRoomDto,
} from '../infrastructure/reservas-shared-catalog';
import type { PersonApiResponse } from './reserva';
import type { HuespedRegistradoItem } from '../application/use-huespedes-registrados-store';

export interface RoomApiResponseItem {
  id: string;
  number: string;
  floor: number | string;
  room_types_id?: string;
  building_id?: string;
  price_override?: number | null;
  status?: string;
  has_reception?: boolean;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface RoomOption {
  id: string;
  number: string;
  floor: number | string;
  building_id?: string;
  price_override?: number | null;
  price: number;
  capacity: number;
  status: string;
}

export interface PersonApiResponseItem {
  id: string;
  document_type?: string;
  document_number?: string;
  name: string;
  phone_number?: string;
  email?: string;
  date_of_birth?: string;
  gender?: string;
  nationality?: string;
  roles?: string[];
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SubmitFeedbackState {
  type: 'success' | 'error' | 'warning';
  title: string;
  message: string;
  statusCode?: number;
}

export interface SuccessReservationSummary {
  roomNumber: string;
  roomFloor: number | string;
  personName: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  numberOfGuests: number;
  stateLabel: string;
  totalPrice: number;
}

export const ESTADOS_RESERVA = [
  {
    value: 'pending',
    label: 'Pendiente',
    dotColor: 'bg-amber-500',
    badgeClass:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  },
  {
    value: 'confirmed',
    label: 'Confirmada',
    dotColor: 'bg-teal-500',
    badgeClass:
      'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20',
  },
  {
    value: 'in progress',
    label: 'Progreso',
    dotColor: 'bg-blue-500',
    badgeClass:
      'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  },
  {
    value: 'completed',
    label: 'Completada',
    dotColor: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  },
  {
    value: 'canceled',
    label: 'Cancelada',
    dotColor: 'bg-rose-500',
    badgeClass:
      'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
  },
] as const;

export const ESTADO_DROPDOWN_OPTIONS: DropdownOption[] = ESTADOS_RESERVA.map(
  (est) => ({
    value: est.value,
    label: est.label,
  })
);

export function getTodayString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTomorrowString(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Obtiene el correo del recepcionista desde el objeto 'auth_user' de localStorage (propiedad email).
 */
export function getCreatedByEmail(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('auth_user');
      if (raw) {
        const parsed = JSON.parse(raw) as {
          email?: string;
          user?: { email?: string };
        };
        const email = parsed?.email || parsed?.user?.email;
        if (typeof email === 'string' && email.trim().length > 0) {
          return email.trim();
        }
      }
    }
  } catch {
    // Si localStorage no está disponible o el JSON es inválido
  }
  return readAuthTokenEmail() || readTokenEmail() || 'recepcionista@nexora.com';
}

export function mapSharedRoomsToOptions(
  rawList: ReadonlyArray<SharedRoomDto>
): RoomOption[] {
  const mappedRooms: RoomOption[] = rawList.map((r) => ({
    id: String(r.id),
    number: String(r.number ?? ''),
    floor: r.floor ?? 1,
    building_id: r.building_id ? String(r.building_id) : undefined,
    price_override: r.price_override != null ? Number(r.price_override) : null,
    price:
      r.price_override != null && Number(r.price_override) > 0
        ? Number(r.price_override)
        : 160000,
    capacity: 2,
    status: String(r.status || 'available'),
  }));

  mappedRooms.sort((a, b) =>
    a.number.localeCompare(b.number, undefined, { numeric: true })
  );
  return mappedRooms;
}

export function mapSharedPersonsToOptions(
  rawList: ReadonlyArray<SharedPersonDto>
): PersonApiResponse[] {
  const mappedPersons: PersonApiResponse[] = rawList.map((p) => ({
    id: String(p.id),
    document_type: String(p.document_type || 'id_card'),
    document_number: String(p.document_number || ''),
    name: String(p.name || 'Huésped'),
    phone_number: String(p.phone_number || ''),
    email: String(p.email || ''),
  }));

  mappedPersons.sort((a, b) => a.name.localeCompare(b.name));
  return mappedPersons;
}

export function buildPersonDropdownOptions(
  persons: ReadonlyArray<PersonApiResponse>
): DropdownOption[] {
  return persons.map((person) => {
    const docType = person.document_type?.trim();
    const isNationalId = !docType || docType.toLowerCase() === 'national_id';

    // Elimina la palabra 'national_id' de la experiencia de usuario
    const docLabel = isNationalId
      ? ''
      : docType.toLowerCase() === 'id_card'
        ? 'Tarjeta de identidad'
        : docType.toLowerCase() === 'foreign_id'
          ? 'Tarjeta de extranjería'
          : docType.toLowerCase() === 'passport'
            ? 'Pasaporte'
            : docType.replace(/_/g, ' ');

    const parts = [
      person.name?.trim(),
      docLabel,
      person.document_number?.trim(),
    ].filter(Boolean);

    return {
      value: person.id,
      label: parts.length > 0 ? parts.join(' - ') : person.name,
      id: person.id,
      rawName: person.name,
    };
  });
}

export function resolveCompanionById(
  id: string,
  persons: ReadonlyArray<PersonApiResponse>,
  companions: ReadonlyArray<PersonApiResponse>,
  storeHuespedes: ReadonlyArray<HuespedRegistradoItem>
): PersonApiResponse | null {
  const fromPersons = persons.find((p) => p.id === id);
  if (fromPersons) return fromPersons;

  const fromCompanions = companions.find((c) => c.id === id);
  if (fromCompanions) return fromCompanions;

  const fromStore = storeHuespedes.find((h) => h.id === id);
  if (fromStore) {
    return {
      id: fromStore.id,
      name: fromStore.name,
      document_number: fromStore.document_number || '',
      document_type: fromStore.document_type || 'national_id',
      email: fromStore.email || '',
      phone_number: fromStore.phone_number || '',
    };
  }

  return null;
}

export function mapSubmitErrorFeedback(
  status: number,
  validation: { title?: string | null; message?: string | null }
): SubmitFeedbackState {
  let friendlyTitle = validation.title || 'No pudimos registrar la reserva';
  let friendlyMessage = validation.message || '';

  if (status === 409) {
    friendlyTitle = 'Conflicto en las fechas de la reserva';
    friendlyMessage =
      '¡Tranquilo(a)! Tus datos siguen intactos en el formulario. Ya existe una reserva para esas fechas o huésped. Puedes ajustar el periodo e intentar nuevamente.';
  } else if (status === 400) {
    friendlyTitle = 'Revisemos algunos datos de la reserva';
    friendlyMessage =
      friendlyMessage ||
      'Tus datos están completamente a salvo. Por favor verifica que las fechas y los huéspedes estén correctamente seleccionados e inténtalo nuevamente.';
  } else if (status >= 500) {
    friendlyTitle = 'El servidor tuvo una pausa momentánea';
    friendlyMessage =
      '¡Respira con calma! No es tu culpa: tus datos siguen aquí intactos en pantalla. Espera un momento y vuelve a presionar "Confirmar y asegurar reserva".';
  }

  return {
    type: status === 409 ? 'warning' : 'error',
    title: friendlyTitle,
    message:
      friendlyMessage ||
      'Tus datos están intactos en pantalla. Intenta nuevamente en un momento.',
    statusCode: status,
  };
}

export function validateReservaFields(params: {
  selectedPersonId: string;
  checkInDate: string;
  checkOutDate: string;
  numberOfGuests: number;
  selectedRoom?: RoomOption;
  effectiveTotalPrice: number;
}): Record<string, string> {
  const errs: Record<string, string> = {};

  if (!params.selectedPersonId) {
    errs.personId =
      'Por favor selecciona el huésped titular o registra uno nuevo.';
  }
  if (!params.checkInDate) {
    errs.checkInDate = 'La fecha de entrada es obligatoria.';
  }
  if (!params.checkOutDate) {
    errs.checkOutDate = 'La fecha de salida es obligatoria.';
  } else if (params.checkInDate && params.checkOutDate <= params.checkInDate) {
    errs.checkOutDate =
      'La fecha de salida debe ser posterior a la fecha de entrada.';
  }

  if (!params.numberOfGuests || params.numberOfGuests < 1) {
    errs.numberOfGuests = 'El número de huéspedes debe ser al menos 1.';
  } else if (
    params.selectedRoom &&
    params.numberOfGuests > params.selectedRoom.capacity
  ) {
    errs.numberOfGuests = `Esta habitación admite un máximo de ${params.selectedRoom.capacity} huéspedes.`;
  }

  if (
    params.effectiveTotalPrice < 0 ||
    Number.isNaN(params.effectiveTotalPrice)
  ) {
    errs.totalPrice = 'Ingresa un precio total válido (mayor o igual a 0).';
  }

  return errs;
}

export function buildReservePayload(params: {
  selectedPersonId: string;
  selectedPersonIds: string[];
  companions: PersonApiResponse[];
  checkInDate: string;
  checkOutDate: string;
  numberOfGuests: number;
  stateValue: string;
  effectiveTotalPrice: number;
}) {
  const checkInIso = params.checkInDate.includes('T')
    ? params.checkInDate
    : `${params.checkInDate}T15:00:00Z`;
  const checkOutIso = params.checkOutDate.includes('T')
    ? params.checkOutDate
    : `${params.checkOutDate}T12:00:00Z`;

  const activePersonIds = [
    params.selectedPersonId,
    ...params.selectedPersonIds.filter((id) => id !== params.selectedPersonId),
    ...params.companions
      .map((c) => c.id)
      .filter((id) => id !== params.selectedPersonId),
  ].filter((id): id is string => Boolean(id && id.trim()));

  const finalPersonIds =
    activePersonIds.length > 0
      ? Array.from(new Set(activePersonIds))
      : params.selectedPersonId
        ? [params.selectedPersonId]
        : [];

  return {
    person_ids: finalPersonIds,
    check_in_date: checkInIso,
    check_out_date: checkOutIso,
    number_of_guests: params.numberOfGuests || finalPersonIds.length || 1,
    state: params.stateValue || 'pending',
    total_price: Number(params.effectiveTotalPrice),
    created_by: getCreatedByEmail() || 'recepcionista@nexora.com',
  };
}
