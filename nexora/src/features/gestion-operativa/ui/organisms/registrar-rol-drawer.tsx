import { memo, useMemo, useState, type FormEvent } from 'react'
import { faShieldHalved } from '@fortawesome/free-solid-svg-icons'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import type { StatusCodeValidationResult } from '../../../../shared/lib/status-code-validator'
import { Drawer } from '../../../../shared/ui/Drawer'
import { Input } from '../../../../shared/ui/Input'
import { Textarea } from '../../../../shared/ui/Textarea'
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  validateRoleInput,
  type RoleInput,
  type RoleValidationErrors,
} from '../../../roles/domain/role'
import type { ApiRole } from '../../../roles/domain/role-router'
import { GestionRocketFeedback } from '../molecules/gestion-rocket-feedback'

export interface RegistrarRolDrawerProps {
  isOpen: boolean
  roles: ApiRole[]
  onClose: () => void
  onRegisterRole: (
    input: RoleInput,
  ) => Promise<{ ok: boolean; validation: StatusCodeValidationResult }>
}

export const RegistrarRolDrawer = memo(function RegistrarRolDrawer({
  isOpen,
  roles,
  onClose,
  onRegisterRole,
}: RegistrarRolDrawerProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<RoleValidationErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [alertResult, setAlertResult] = useState<StatusCodeValidationResult | null>(null)
  const [createdName, setCreatedName] = useState<string | null>(null)

  const takenNames = useMemo(
    () => roles.map((role) => role.name.trim().toLowerCase()),
    [roles],
  )

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAlertResult(null)
    setCreatedName(null)

    const values: RoleInput = { name, description }
    const nextErrors = validateRoleInput(values)
    if (takenNames.includes(values.name.trim().toLowerCase())) {
      nextErrors.name = 'Ya existe un rol registrado con ese nombre.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    const result = await onRegisterRole(values)
    setSubmitting(false)

    if (result.ok) {
      setCreatedName(values.name.trim())
      setName('')
      setDescription('')
      setErrors({})
      setAlertResult(result.validation)
    } else {
      setAlertResult(result.validation)
    }
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      expandable
      className="sm:max-w-md md:w-[35vw] md:max-w-[35vw]"
      icon={faShieldHalved}
      title="Registrar rol"
      description="Define nuevos perfiles operativos o administrativos para el control de acceso."
    >
      {submitting ? (
        <GestionRocketFeedback
          title="Registrando rol en el sistema…"
          subtitle="Validando disponibilidad y guardando perfil en el servidor."
        />
      ) : (
        <div className="space-y-6">
          {createdName && (
            <PlanetAlert
              variant="success"
              planet="earth"
              title="Rol registrado"
              message={`El rol "${createdName}" fue registrado correctamente.`}
              dismissible
              onClose={() => setCreatedName(null)}
            />
          )}

          {!createdName && alertResult?.alertProps && (
            <PlanetAlert
              {...alertResult.alertProps}
              dismissible
              onClose={() => setAlertResult(null)}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Nombre del rol"
              placeholder="Ej. supervisor_limpieza"
              required
              maxLength={NAME_MAX}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
              }}
              error={errors.name}
              hint={`${name.length}/${NAME_MAX} caracteres`}
            />

            <Textarea
              label="Descripción y responsabilidades"
              placeholder="Describe qué módulos o procesos puede gestionar este rol…"
              rows={3}
              maxLength={DESCRIPTION_MAX}
              showCount
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }))
                }
              }}
              error={errors.description}
            />

            <div className="border-line flex items-center justify-end gap-3 border-t pt-4">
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
                Registrar rol
              </button>
            </div>
          </form>

          <section aria-label="Roles actuales" className="border-line space-y-2.5 border-t pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-ink text-xs font-bold tracking-wider uppercase">
                Roles existentes ({roles.length})
              </h3>
            </div>
            <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {roles.slice(0, 12).map((role) => (
                <li
                  key={role.id}
                  className="border-line/70 bg-canvas/60 rounded-xl border px-3 py-2"
                >
                  <p className="text-ink text-xs font-bold">{role.name}</p>
                  {role.description && (
                    <p className="text-ink-muted mt-0.5 text-[11px]">{role.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Drawer>
  )
})
