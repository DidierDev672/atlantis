import { memo } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBed } from '@fortawesome/free-solid-svg-icons'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import type {
  RecepcionInput,
  RecepcionValidationErrors,
} from '../../domain/recepcion'

export interface RecepcionUpdateAssignedFieldsProps {
  assignedRoomLabel: string
  formValues: RecepcionInput
  errors: RecepcionValidationErrors
  estadoOptions: DropdownOption[]
  loadingDependencies: boolean
  isCheckInExpired5Days?: boolean
  onFieldChange: (
    field: keyof RecepcionInput,
    value: string | number | string[]
  ) => void
}

export const RecepcionUpdateAssignedFields = memo(
  function RecepcionUpdateAssignedFields({
    assignedRoomLabel,
    formValues,
    errors,
    estadoOptions,
    loadingDependencies,
    isCheckInExpired5Days = false,
    onFieldChange,
  }: RecepcionUpdateAssignedFieldsProps) {
    return (
      <div className="sm:col-span-2 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/40 bg-[#FFFDF6] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/15 text-[#9B7A14]">
              <FontAwesomeIcon icon={faBed} className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B6F14]">
                Habitación asignada
              </p>
              <p className="text-sm font-bold text-[#1F2429]">
                {assignedRoomLabel || 'Habitación asignada'}
              </p>
            </div>
          </div>
          {isCheckInExpired5Days ? (
            <span className="rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
              Límite vencido (+5 días)
            </span>
          ) : (
            <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#8B6F14]">
              Estadía activa
            </span>
          )}
        </div>

        <RecursosDropdown
          id="recepcion-estado"
          label="Estado de la recepción"
          value={formValues.estado}
          options={estadoOptions}
          onChange={(val) => onFieldChange('estado', val)}
          placeholder="Selecciona el nuevo estado"
          disabled={loadingDependencies || isCheckInExpired5Days}
          error={errors.estado}
          required
        />

        <div>
          <label
            htmlFor="recepcion-remarks"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#2D3134]"
          >
            Observaciones
          </label>
          <textarea
            id="recepcion-remarks"
            rows={4}
            value={formValues.observaciones || ''}
            onChange={(e) => onFieldChange('observaciones', e.target.value)}
            disabled={loadingDependencies}
            placeholder="Ej. Cancelado por solicitud del huésped o novedades de check-out…"
            className="w-full rounded-xl border border-[#E2E4E8] bg-white px-3.5 py-2.5 text-sm text-[#1F2429] placeholder:text-[#9CA3AF] transition focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25 disabled:bg-gray-50 disabled:text-gray-400"
          />
          {errors.observaciones ? (
            <p className="mt-1 text-xs font-medium text-red-600">
              {errors.observaciones}
            </p>
          ) : null}
        </div>
      </div>
    )
  }
)

export default RecepcionUpdateAssignedFields
