import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
} from 'react'
import { faLocationDot, faRocket } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import type { PlanetAlertProps } from '../../../../shared/lib/status-code-validator'
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile'
import type { RocketProps } from '../../../../shared/rocket/types'
import { Input } from '../../../../shared/ui/Input'
import { Modal } from '../../../edificios/ui/atoms/modal'
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown'
import {
  createStorageLocationBalanced,
  fetchBuildingsForInventory,
  fetchHeadquartersForInventory,
  fetchSubHeadquartersForInventory,
  type LocationHierarchyOption,
} from '../../infrastructure/storage-location-api'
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

export interface CrearUbicacionModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: () => void
}

const LOCATION_TYPE_OPTIONS: DropdownOption[] = [
  { label: 'Bodega central', value: 'central' },
  { label: 'Cocina', value: 'kitchen' },
  { label: 'Lencería / Camarería', value: 'housekeeping' },
  { label: 'Lavandería', value: 'laundry' },
  { label: 'Mantenimiento', value: 'maintenance' },
  { label: 'Minibar', value: 'minibar' },
  { label: 'Otra', value: 'other' },
]

const LOCATION_STATUS_OPTIONS: DropdownOption[] = [
  { label: 'Activo', value: 'active' },
  { label: 'Inactivo', value: 'inactive' },
]

const ALERT_DURATION_MS = 5000

/**
 * Molécula: Modal para crear ubicaciones de almacenamiento (`POST /api/v1/storage-locations`)
 * reutilizando `Modal`, `RecursosDropdown`, `Input`, `Rocket` y `PlanetAlert`.
 */
export const CrearUbicacionModal = memo(function CrearUbicacionModal({
  isOpen,
  onClose,
  onCreated,
}: CrearUbicacionModalProps) {
  const { policy } = useDeviceResourceProfile()
  const useLightMode = !policy.enableAnimations || policy.tier === 'ultra-light'

  const [sedes, setSedes] = useState<LocationHierarchyOption[]>([])
  const [subSedes, setSubSedes] = useState<LocationHierarchyOption[]>([])
  const [buildings, setBuildings] = useState<LocationHierarchyOption[]>([])
  const [loadingSedes, setLoadingSedes] = useState(false)
  const [loadingSubSedes, setLoadingSubSedes] = useState(false)
  const [loadingBuildings, setLoadingBuildings] = useState(false)

  const [headquartersId, setHeadquartersId] = useState('')
  const [subHeadquartersId, setSubHeadquartersId] = useState('')
  const [buildingId, setBuildingId] = useState('')
  const [name, setName] = useState('')
  const [kind, setKind] = useState('central')
  const [status, setStatus] = useState<'active' | 'inactive'>('active')

  const [submitting, setSubmitting] = useState(false)
  const [alertState, setAlertState] = useState<(PlanetAlertProps & { _id: number }) | null>(
    null,
  )
  const alertSeqRef = useRef(0)

  const showAlert = useCallback((props: PlanetAlertProps) => {
    alertSeqRef.current += 1
    setAlertState({ ...props, _id: alertSeqRef.current })
  }, [])

  useEffect(() => {
    if (!alertState) return
    const timer = window.setTimeout(() => {
      setAlertState(null)
    }, ALERT_DURATION_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [alertState])

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setLoadingSedes(true)
    setLoadingBuildings(true)

    void Promise.all([
      fetchHeadquartersForInventory(),
      fetchBuildingsForInventory(),
    ])
      .then(([hqList, buildingList]) => {
        if (cancelled) return
        setSedes(hqList)
        setBuildings(buildingList)
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSedes(false)
          setLoadingBuildings(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [isOpen])

  useEffect(() => {
    if (!headquartersId) {
      setSubSedes([])
      return
    }
    let cancelled = false
    setLoadingSubSedes(true)

    void fetchSubHeadquartersForInventory(headquartersId)
      .then((list) => {
        if (!cancelled) setSubSedes(list)
      })
      .finally(() => {
        if (!cancelled) setLoadingSubSedes(false)
      })

    return () => {
      cancelled = true
    }
  }, [headquartersId])

  const sedeOptions = useMemo<DropdownOption[]>(
    () => sedes.map((s) => ({ value: s.id, label: s.name })),
    [sedes],
  )

  const subSedeOptions = useMemo<DropdownOption[]>(
    () => [
      { value: '', label: 'Sin subsede' },
      ...subSedes.map((s) => ({ value: s.id, label: s.name })),
    ],
    [subSedes],
  )

  const buildingOptions = useMemo<DropdownOption[]>(() => {
    const filtered = buildings.filter((b) => {
      if (headquartersId && b.headquartersId && b.headquartersId !== headquartersId) {
        return false
      }
      if (
        subHeadquartersId &&
        b.subHeadquartersId &&
        b.subHeadquartersId !== subHeadquartersId
      ) {
        return false
      }
      return true
    })
    return [
      { value: '', label: 'Sin edificio' },
      ...filtered.map((b) => ({ value: b.id, label: b.name })),
    ]
  }, [buildings, headquartersId, subHeadquartersId])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setAlertState(null)

    if (!headquartersId) {
      showAlert({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Sede requerida',
        message: 'Selecciona una sede antes de crear la ubicación.',
      })
      return
    }

    if (!name.trim()) {
      showAlert({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Nombre requerido',
        message: 'Ingresa el nombre de la bodega o ubicación.',
      })
      return
    }

    setSubmitting(true)
    const result = await createStorageLocationBalanced({
      headquarters_id: headquartersId,
      sub_headquarters_id: subHeadquartersId || null,
      building_id: buildingId || null,
      name: name.trim(),
      kind,
      status,
    })
    setSubmitting(false)

    showAlert(result.alertProps)
    if (result.ok) {
      setName('')
      setSubHeadquartersId('')
      setBuildingId('')
      onCreated?.()
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva ubicación de almacenamiento"
      icon={faLocationDot}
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
            <p className="text-ink text-sm font-bold">Creando ubicación…</p>
            <p className="text-ink-muted text-xs">
              Sincronizando bodega con la sede y estructura seleccionada.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {alertState && (
            <PlanetAlert
              key={alertState._id}
              {...alertState}
              dismissible
              onClose={() => setAlertState(null)}
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <RecursosDropdown
              label="Sede"
              placeholder="Selecciona una sede"
              options={sedeOptions}
              isLoading={loadingSedes}
              value={headquartersId}
              onChange={(val) => {
                setHeadquartersId(val)
                setSubHeadquartersId('')
                setBuildingId('')
              }}
              required
            />

            <RecursosDropdown
              label="Sub sede"
              placeholder={headquartersId ? 'Selecciona sub sede' : 'Primero elige sede'}
              options={subSedeOptions}
              isLoading={loadingSubSedes}
              isDisabled={!headquartersId}
              value={subHeadquartersId}
              onChange={(val) => {
                setSubHeadquartersId(val)
                setBuildingId('')
              }}
            />

            <RecursosDropdown
              label="Edificio"
              placeholder="Selecciona edificio (opcional)"
              options={buildingOptions}
              isLoading={loadingBuildings}
              value={buildingId}
              onChange={setBuildingId}
            />

            <Input
              label="Nombre de bodega"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Bodega Central"
            />

            <RecursosDropdown
              label="Tipo"
              placeholder="Selecciona tipo"
              options={LOCATION_TYPE_OPTIONS}
              value={kind}
              onChange={setKind}
              searchable={false}
              required
            />

            <RecursosDropdown
              label="Estado"
              placeholder="Selecciona estado"
              options={LOCATION_STATUS_OPTIONS}
              value={status}
              onChange={(val) => setStatus(val === 'inactive' ? 'inactive' : 'active')}
              searchable={false}
              required
            />
          </div>

          <div className="border-line flex flex-wrap justify-end gap-2.5 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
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
              Crear ubicación
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
})
