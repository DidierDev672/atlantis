import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useState,
  type ComponentType,
  type FormEvent,
} from 'react'
import { faRocket, faTags } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import type { PlanetAlertProps } from '../../../../shared/lib/status-code-validator'
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile'
import type { RocketProps } from '../../../../shared/rocket/types'
import { Input } from '../../../../shared/ui/Input'
import { Modal } from '../../../edificios/ui/atoms/modal'
import type { ItemCategory } from '../../domain/inventario'
import { createItemCategoryBalanced } from '../../infrastructure/item-api'
import {
  THEME_GRADIENT_BUTTON_CLASS,
  THEME_GRADIENT_BUTTON_STYLE,
} from '../lib/inventario-theme'

const LazyRocket = lazy<ComponentType<RocketProps>>(async () => {
  try {
    const mod = await import('../../../../shared/rocket/organisms/Rocket')
    return { default: mod.Rocket }
  } catch (err) {
    console.error('Error cargando Rocket:', err)
    const Fallback: ComponentType<RocketProps> = () => null
    return { default: Fallback }
  }
})

export interface CrearCategoriaModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: (category?: ItemCategory) => void
}

/**
 * Molécula: Modal para crear categorías de inventario (`POST /api/v1/item-categories`)
 * reutilizando `Modal`, `Input` y `PlanetAlert`.
 */
export const CrearCategoriaModal = memo(function CrearCategoriaModal({
  isOpen,
  onClose,
  onCreated,
}: CrearCategoriaModalProps) {
  const { policy } = useDeviceResourceProfile()
  const useLightMode = !policy.enableAnimations || policy.tier === 'ultra-light'

  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [alertState, setAlertState] = useState<PlanetAlertProps | null>(null)

  const handleClose = useCallback(() => {
    setAlertState(null)
    onClose()
  }, [onClose])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setAlertState(null)

    if (!name.trim()) {
      setAlertState({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Nombre requerido',
        message: 'Escribe el nombre de la categoría antes de guardar.',
      })
      return
    }

    setSubmitting(true)
    const result = await createItemCategoryBalanced({
      name: name.trim(),
      parent_id: null,
    })
    setSubmitting(false)

    setAlertState(result.alertProps)
    if (result.ok) {
      setName('')
      onCreated?.(result.category)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Crear categoría"
      icon={faTags}
      className="w-full max-w-none md:w-1/2"
    >
      {submitting ? (
        <div
          role="status"
          aria-live="polite"
          className="border-line bg-canvas/70 flex flex-col items-center gap-3 rounded-2xl border px-5 py-8 text-center"
        >
          {useLightMode ? (
            <span className="bg-primary/10 text-primary grid size-14 place-items-center rounded-2xl">
              <FontAwesomeIcon icon={faRocket} className="size-6" aria-hidden="true" />
            </span>
          ) : (
            <Suspense fallback={<div className="bg-line/40 size-28 rounded-2xl" />}>
              <LazyRocket
                loop
                size="md"
                interactive={false}
                className="border-line/60 bg-panel border shadow-inner"
              />
            </Suspense>
          )}
          <div className="space-y-1">
            <p className="text-ink text-sm font-bold">Registrando categoría…</p>
            <p className="text-ink-muted text-xs">
              Actualizando el catálogo de categorías de inventario.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {alertState && (
            <PlanetAlert
              {...alertState}
              dismissible
              onClose={() => setAlertState(null)}
            />
          )}

          <Input
            label="Nombre"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Amenities"
          />

          <div className="border-line flex flex-wrap justify-end gap-2.5 border-t pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="border-line text-ink hover:bg-canvas min-h-10 cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={THEME_GRADIENT_BUTTON_STYLE}
              className={`min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${THEME_GRADIENT_BUTTON_CLASS}`}
            >
              Crear categoría
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
})
