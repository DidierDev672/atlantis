import { memo, useMemo, useState, type FormEvent } from 'react'
import { faUserPlus } from '@fortawesome/free-solid-svg-icons'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import { DatePicker } from '../../../../shared/date-picker'
import type {
  PlanetAlertProps,
  StatusCodeValidationResult,
} from '../../../../shared/lib/status-code-validator'
import { Drawer } from '../../../../shared/ui/Drawer'
import { Input } from '../../../../shared/ui/Input'
import {
  DEFAULT_NACIONALIDAD,
  GENDER_OPTIONS,
  TIPOS_DOCUMENTO_OPTIONS,
  calculateAge,
  formatAgeText,
  validatePersonaInput,
  type PersonaInput,
  type PersonaValidationErrors,
} from '../../../personas/domain/persona'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import type { ApiRole } from '../../../roles/domain/role-router'
import { GestionRocketFeedback } from '../molecules/gestion-rocket-feedback'

export interface RegistrarPersonaDrawerProps {
  isOpen: boolean
  nonGuestRoles: ApiRole[]
  onClose: () => void
  onRegisterPersona: (
    input: PersonaInput,
  ) => Promise<{ ok: boolean; updated?: boolean; validation: StatusCodeValidationResult }>
}

export const RegistrarPersonaDrawer = memo(function RegistrarPersonaDrawer({
  isOpen,
  nonGuestRoles,
  onClose,
  onRegisterPersona,
}: RegistrarPersonaDrawerProps) {
  const [tipoDocumento, setTipoDocumento] = useState('')
  const [numeroDocumento, setNumeroDocumento] = useState('')
  const [nombre, setNombre] = useState('')
  const [fechaNacimiento, setFechaNacimiento] = useState<Date | null>(null)
  const [genero, setGenero] = useState('')
  const [nacionalidad, setNacionalidad] = useState(DEFAULT_NACIONALIDAD)
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [telefono, setTelefono] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<PersonaValidationErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [feedbackAlert, setFeedbackAlert] = useState<PlanetAlertProps | null>(null)

  const roleOptions: DropdownOption[] = useMemo(
    () =>
      nonGuestRoles.map((role) => ({
        value: role.id,
        label: role.description ? `${role.name} · ${role.description}` : role.name,
      })),
    [nonGuestRoles],
  )

  const calculatedAge = calculateAge(fechaNacimiento)

  const resetForm = () => {
    setTipoDocumento('')
    setNumeroDocumento('')
    setNombre('')
    setFechaNacimiento(null)
    setGenero('')
    setNacionalidad(DEFAULT_NACIONALIDAD)
    setSelectedRoles([])
    setTelefono('')
    setEmail('')
    setErrors({})
  }

  const clearError = (field: keyof PersonaValidationErrors) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFeedbackAlert(null)

    const values: PersonaInput = {
      tipoDocumento,
      numeroDocumento,
      nombre,
      name: nombre,
      fechaNacimiento: fechaNacimiento
        ? `${fechaNacimiento.getFullYear()}-${String(fechaNacimiento.getMonth() + 1).padStart(2, '0')}-${String(fechaNacimiento.getDate()).padStart(2, '0')}`
        : undefined,
      genero: genero || undefined,
      gender: genero || undefined,
      nacionalidad: nacionalidad.trim() || undefined,
      nationality: nacionalidad.trim() || undefined,
      roles: selectedRoles,
      telefono,
      email,
    }

    const nextErrors = validatePersonaInput(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    const result = await onRegisterPersona(values)
    setSubmitting(false)

    if (result.ok) {
      const savedName = nombre.trim()
      setFeedbackAlert({
        variant: 'success',
        planet: 'earth',
        title: result.updated ? 'Persona actualizada' : 'Persona registrada',
        message: result.updated
          ? `La información de ${savedName} se actualizó correctamente en el directorio.`
          : `${savedName} quedó registrado correctamente en el directorio.`,
      })
      resetForm()
    } else {
      setFeedbackAlert(
        result.validation.alertProps ?? {
          variant: result.validation.variant,
          planet: result.validation.planet,
          title: result.validation.title ?? 'No pudimos completar el registro',
          message:
            result.validation.message ??
            'Tus datos siguen seguros. Verifica la información e inténtalo nuevamente.',
        },
      )
    }
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      expandable
      className="sm:max-w-lg md:w-[45vw] md:max-w-[45vw]"
      icon={faUserPlus}
      title="Registrar persona (equipo y contactos)"
      description="Incorpora colaboradores de limpieza, mantenimiento, administración o contactos operativos."
    >
      {submitting ? (
        <GestionRocketFeedback
          title="Registrando persona en el directorio…"
          subtitle="Guardando ficha personal y asignando roles operativos."
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {feedbackAlert && (
            <PlanetAlert
              {...feedbackAlert}
              dismissible
              onClose={() => setFeedbackAlert(null)}
            />
          )}

          <RecursosDropdown
            label="Tipo de documento"
            placeholder="Selecciona el tipo…"
            options={TIPOS_DOCUMENTO_OPTIONS}
            value={tipoDocumento}
            onChange={(val) => {
              setTipoDocumento(val)
              clearError('tipoDocumento')
            }}
            error={errors.tipoDocumento}
            required
          />

          <Input
            label="Número de documento"
            placeholder="Ej. 1023456789"
            autoComplete="off"
            required
            value={numeroDocumento}
            onChange={(e) => {
              setNumeroDocumento(e.target.value)
              clearError('numeroDocumento')
            }}
            error={errors.numeroDocumento}
          />

          <Input
            label="Nombre completo"
            placeholder="Ej. Lucía Morales Gómez"
            autoComplete="name"
            required
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value)
              clearError('nombre')
            }}
            error={errors.nombre}
          />

          <RecursosDropdown
            label="Roles asignados"
            placeholder="Selecciona uno o más roles del equipo…"
            options={roleOptions}
            multiple
            selectedValues={selectedRoles}
            onMultiChange={(values) => {
              setSelectedRoles(values)
              clearError('roles')
            }}
            error={errors.roles}
            required
          />

          <DatePicker
            label={
              <span className="flex w-full items-center justify-between gap-2">
                <span>Fecha de nacimiento</span>
                {calculatedAge !== null && (
                  <span className="bg-primary/10 text-primary rounded-md px-2 py-0.5 text-xs font-semibold">
                    {formatAgeText(calculatedAge)}
                  </span>
                )}
              </span>
            }
            placeholder="Selecciona fecha…"
            value={fechaNacimiento}
            onChange={(date) => {
              setFechaNacimiento(date)
              clearError('fechaNacimiento')
            }}
            minYear={1920}
            maxDate={new Date()}
            error={errors.fechaNacimiento}
            clearable
          />

          <RecursosDropdown
            label="Género"
            placeholder="Selecciona el género…"
            options={GENDER_OPTIONS}
            value={genero}
            onChange={(val) => {
              setGenero(val)
              clearError('genero')
            }}
            error={errors.genero}
            searchable={false}
          />

          <div className="flex flex-col gap-4">
            <Input
              label="Nacionalidad"
              placeholder="Ej. Colombiana"
              value={nacionalidad}
              onChange={(e) => {
                setNacionalidad(e.target.value)
                clearError('nacionalidad')
              }}
              error={errors.nacionalidad}
            />

            <Input
              label="Teléfono"
              type="tel"
              placeholder="Ej. +57 300 123 4567"
              required
              value={telefono}
              onChange={(e) => {
                setTelefono(e.target.value)
                clearError('telefono')
              }}
              error={errors.telefono}
            />

            <Input
              label="Correo electrónico"
              type="email"
              placeholder="nombre@empresa.com"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearError('email')
              }}
              error={errors.email}
            />
          </div>

          <div className="border-line flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              className="border-line text-ink hover:bg-canvas min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold transition"
            >
              Cerrar
            </button>
            <button
              type="submit"
              className="bg-primary text-cream hover:bg-primary/90 min-h-10 cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold shadow-xs transition"
            >
              Registrar persona
            </button>
          </div>
        </form>
      )}
    </Drawer>
  )
})
