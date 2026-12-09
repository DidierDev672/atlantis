import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { readAuthUser } from '../../../shared/auth-storage'
import type { StatusCodeValidationResult } from '../../../shared/lib/status-code-validator'
import type { PersonaInput } from '../../personas/domain/persona'
import type { PersonListItem } from '../../personas/domain/persona-list'
import type { DropdownOption } from '../../recursos/domain/dropdown'
import type { RoleInput } from '../../roles/domain/role'
import type { ApiRole } from '../../roles/domain/role-router'
import type {
  EstadoProceso,
  ProcesoOperativo,
  ProcesoOperativoInput,
} from '../domain/proceso-operativo'
import {
  createGestionRole,
  createNonGuestPersona,
  fetchGestionRoles,
  fetchHabitacionDropdownOptions,
  fetchPersonsCatalogBundle,
  isGuestOnlyRoleToken,
  toResponsableDropdownItem,
  type ResponsableDropdownItem,
} from '../infrastructure/gestion-api-service'
import { LocalStorageProcesoRepository } from '../infrastructure/local-storage-proceso-repository'

export type GestionDrawerKind = 'procesos' | 'roles' | 'personas'

const procesoRepository = new LocalStorageProcesoRepository()

export function useGestionOperativa(enabled: boolean, includeTalent = true) {
  const [procesos, setProcesos] = useState<ProcesoOperativo[]>(() =>
    procesoRepository.list(),
  )
  const [roles, setRoles] = useState<ApiRole[]>([])
  const [rolesLoaded, setRolesLoaded] = useState(false)
  const [rolesLoading, setRolesLoading] = useState(false)
  const [personas, setPersonas] = useState<PersonListItem[]>([])
  const [personasLoaded, setPersonasLoaded] = useState(false)
  const [personasLoading, setPersonasLoading] = useState(false)
  const [habitacionOptions, setHabitacionOptions] = useState<DropdownOption[]>([])
  const [habitacionesLoaded, setHabitacionesLoaded] = useState(false)
  const [habitacionesLoading, setHabitacionesLoading] = useState(false)
  const [responsableItems, setResponsableItems] = useState<ResponsableDropdownItem[]>([])
  const [responsablesLoading, setResponsablesLoading] = useState(false)

  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const ensureRolesLoaded = useCallback(
    async (forceRefresh = false) => {
      if (!enabled || !includeTalent) return
      if (!forceRefresh && rolesLoaded) return
      setRolesLoading(true)
      try {
        const res = await fetchGestionRoles(forceRefresh)
        if (!mountedRef.current) return
        setRoles(res.roles)
        setRolesLoaded(true)
      } finally {
        if (mountedRef.current) setRolesLoading(false)
      }
    },
    [enabled, includeTalent, rolesLoaded],
  )

  const ensurePersonsBundleLoaded = useCallback(
    async (forceRefresh = false) => {
      if (!enabled) return
      if (!forceRefresh && personasLoaded) return
      setResponsablesLoading(true)
      if (includeTalent) setPersonasLoading(true)
      try {
        const bundle = await fetchPersonsCatalogBundle(forceRefresh)
        if (!mountedRef.current) return
        setResponsableItems(bundle.responsableItems)
        if (includeTalent) {
          setPersonas(bundle.nonGuestPersonas)
        }
        setPersonasLoaded(true)
      } finally {
        if (mountedRef.current) {
          setResponsablesLoading(false)
          if (includeTalent) setPersonasLoading(false)
        }
      }
    },
    [enabled, includeTalent, personasLoaded],
  )

  const ensureHabitacionesLoaded = useCallback(
    async (forceRefresh = false) => {
      if (!enabled) return
      if (!forceRefresh && habitacionesLoaded) return
      setHabitacionesLoading(true)
      try {
        const roomOptions = await fetchHabitacionDropdownOptions(forceRefresh)
        if (!mountedRef.current) return
        setHabitacionOptions(roomOptions)
        setHabitacionesLoaded(true)
      } finally {
        if (mountedRef.current) setHabitacionesLoading(false)
      }
    },
    [enabled, habitacionesLoaded],
  )

  /**
   * Carga bajo demanda únicamente los catálogos que requiere el drawer abierto.
   * Evita descargar roles, habitaciones o `/persons` al montar la página y deduplica `/persons`.
   */
  const ensureDrawerCatalogs = useCallback(
    (drawer: GestionDrawerKind) => {
      if (!enabled) return
      if (drawer === 'procesos') {
        void Promise.all([
          ensureHabitacionesLoaded(),
          ensurePersonsBundleLoaded(),
        ])
        return
      }
      if (drawer === 'roles') {
        void ensureRolesLoaded()
        return
      }
      if (drawer === 'personas') {
        void Promise.all([
          ensureRolesLoaded(),
          ensurePersonsBundleLoaded(),
        ])
      }
    },
    [
      enabled,
      ensureHabitacionesLoaded,
      ensurePersonsBundleLoaded,
      ensureRolesLoaded,
    ],
  )

  const reloadCatalogs = useCallback(() => {
    if (!enabled) return
    void Promise.all([
      includeTalent ? ensureRolesLoaded(true) : Promise.resolve(),
      ensurePersonsBundleLoaded(true),
      ensureHabitacionesLoaded(true),
    ])
  }, [
    enabled,
    includeTalent,
    ensureHabitacionesLoaded,
    ensurePersonsBundleLoaded,
    ensureRolesLoaded,
  ])

  const procesoStats = useMemo(() => {
    let limpieza = 0
    let lavanderia = 0
    let mantenimiento = 0
    let danos = 0
    let pendientes = 0

    for (const item of procesos) {
      if (item.tipo === 'limpieza') limpieza++
      else if (item.tipo === 'lavanderia') lavanderia++
      else if (item.tipo === 'mantenimiento') mantenimiento++
      else if (item.tipo === 'dano_habitaciones' || item.tipo === 'dano_lavanderia') danos++
      if (item.estado !== 'completado') pendientes++
    }

    return {
      total: procesos.length,
      limpieza,
      lavanderia,
      mantenimiento,
      danos,
      pendientes,
    }
  }, [procesos])

  const nonGuestRoles = useMemo(
    () => roles.filter((role) => !isGuestOnlyRoleToken(role.name)),
    [roles],
  )

  const createProceso = useCallback((input: ProcesoOperativoInput) => {
    const user = readAuthUser()
    const author =
      (typeof user?.name_full === 'string' && user.name_full.trim()) ||
      (typeof user?.email === 'string' && user.email.trim()) ||
      'Administrador'

    const created = procesoRepository.create(input, author)
    setProcesos(procesoRepository.list())
    return created
  }, [])

  const updateProcesoStatus = useCallback((id: string, estado: EstadoProceso) => {
    procesoRepository.updateStatus(id, estado)
    setProcesos(procesoRepository.list())
  }, [])

  const deleteProceso = useCallback((id: string) => {
    procesoRepository.remove(id)
    setProcesos(procesoRepository.list())
  }, [])

  const registerRole = useCallback(
    async (
      input: RoleInput,
    ): Promise<{ ok: boolean; validation: StatusCodeValidationResult }> => {
      const result = await createGestionRole(input)
      if (result.ok && result.role) {
        const created = result.role
        setRoles((prev) => [created, ...prev])
      }
      return { ok: result.ok, validation: result.validation }
    },
    [],
  )

  const registerNonGuestPersona = useCallback(
    async (
      input: PersonaInput,
    ): Promise<{ ok: boolean; updated?: boolean; validation: StatusCodeValidationResult }> => {
      const result = await createNonGuestPersona(input)
      if (result.ok && result.person) {
        const saved = result.person
        setPersonas((prev) => {
          const exists = prev.some((p) => p.id === saved.id)
          return exists
            ? prev.map((p) => (p.id === saved.id ? saved : p))
            : [saved, ...prev]
        })
        const dropdownItem = toResponsableDropdownItem(saved)
        setResponsableItems((prev) => {
          const exists = prev.some((item) => item.option.value === saved.id)
          return exists
            ? prev.map((item) => (item.option.value === saved.id ? dropdownItem : item))
            : [dropdownItem, ...prev]
        })
      }
      return { ok: result.ok, updated: result.updated, validation: result.validation }
    },
    [],
  )

  return {
    procesos,
    procesoStats,
    createProceso,
    updateProcesoStatus,
    deleteProceso,
    roles,
    nonGuestRoles,
    rolesLoaded,
    rolesLoading,
    registerRole,
    personas,
    personasLoaded,
    personasLoading,
    registerNonGuestPersona,
    habitacionOptions,
    habitacionesLoading,
    responsableItems,
    responsablesLoading,
    ensureDrawerCatalogs,
    reloadCatalogs,
  }
}
