import type {
  EstadoProceso,
  EvidenciaFoto,
  IProcesoRepository,
  ProcesoOperativo,
  ProcesoOperativoInput,
  TipoProceso,
} from '../domain/proceso-operativo';

const STORAGE_KEY = 'nexora.procesos_operativos.v1';
const MAX_INLINE_DATAURL_CHARS = 24_000;
const MAX_TOTAL_DATAURL_CHARS = 120_000;

/**
 * Limita la cantidad de Base64 almacenado en localStorage y conserva referencias ligeras
 * `{ id, name, sizeBytes }` cuando una evidencia supera el presupuesto.
 */
function sanitizeProcesosForStorage(
  items: ProcesoOperativo[],
  stripAllDataUrls = false,
): ProcesoOperativo[] {
  let remainingBudget = stripAllDataUrls ? 0 : MAX_TOTAL_DATAURL_CHARS;

  return items.map((item) => {
    if (!item.evidencias || item.evidencias.length === 0) return item;

    const compactEvidencias: EvidenciaFoto[] = item.evidencias.map((ev) => {
      const approxBytes =
        ev.sizeBytes ?? (ev.dataUrl ? Math.round((ev.dataUrl.length * 3) / 4) : undefined);

      const baseFields: EvidenciaFoto = {
        id: ev.id,
        name: ev.name,
        sizeBytes: approxBytes,
        ...(ev.publicUrl ? { publicUrl: ev.publicUrl } : {}),
        ...(ev.storagePath ? { storagePath: ev.storagePath } : {}),
      };

      if (
        !stripAllDataUrls &&
        ev.dataUrl &&
        ev.dataUrl.length <= MAX_INLINE_DATAURL_CHARS &&
        remainingBudget >= ev.dataUrl.length
      ) {
        remainingBudget -= ev.dataUrl.length;
        return {
          ...baseFields,
          dataUrl: ev.dataUrl,
        };
      }

      return baseFields;
    });

    return {
      ...item,
      evidencias: compactEvidencias,
    };
  });
}

function createId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `proc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildInitialProcesos(): ProcesoOperativo[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'proc-seed-limpieza',
      tipo: 'limpieza',
      titulo: 'Desinfección profunda post check-out',
      descripcion:
        'Protocolo completo de cambio de lencería, sanitización de baño y ventilación.',
      habitacionLabel: 'General / Pisos',
      prioridad: 'media',
      responsable: 'Equipo de Aseo',
      requiereBloqueoHabitacion: false,
      estado: 'pendiente',
      creadoPor: 'Sistema Aloja',
      creadoEn: now,
    },
    {
      id: 'proc-seed-mantenimiento',
      tipo: 'mantenimiento',
      titulo: 'Revisión preventiva de aire acondicionado',
      descripcion:
        'Limpieza de filtros, control de drenaje y verificación de termostato.',
      habitacionLabel: 'Torre Principal',
      prioridad: 'alta',
      responsable: 'Mantenimiento',
      requiereBloqueoHabitacion: false,
      estado: 'en_proceso',
      creadoPor: 'Sistema Aloja',
      creadoEn: now,
    },
    {
      id: 'proc-seed-danos',
      tipo: 'dano_habitaciones',
      titulo: 'Reporte de avería en cerradura electrónica',
      descripcion:
        'Lectura intermitente de tarjeta RFID; requiere calibración o cambio de batería.',
      habitacionLabel: 'Por asignar',
      prioridad: 'urgente',
      responsable: 'Soporte Técnico',
      costoEstimado: 120000,
      requiereBloqueoHabitacion: true,
      estado: 'pendiente',
      creadoPor: 'Sistema Aloja',
      creadoEn: now,
    },
  ];
}

export interface EvidenciaVisualizacionCheck {
  visualizable: boolean
  src: string | null
  reason: string | null
}

/**
 * Verifica si una evidencia fotográfica almacenada cuenta con una fuente válida
 * para visualizarse y explica la causa amigable cuando no es posible mostrarla.
 */
export function checkEvidenciaVisualizable(
  ev: EvidenciaFoto,
): EvidenciaVisualizacionCheck {
  const src = (ev.publicUrl || ev.dataUrl || '').trim()
  if (!src) {
    return {
      visualizable: false,
      src: null,
      reason:
        'Esta fotografía solo conservó su referencia local porque superó el espacio disponible del navegador o no completó la subida.',
    }
  }

  const isSupportedProtocol =
    src.startsWith('https://') ||
    src.startsWith('http://') ||
    src.startsWith('data:image/') ||
    src.startsWith('blob:')

  if (!isSupportedProtocol) {
    return {
      visualizable: false,
      src: null,
      reason:
        'La ruta guardada para esta fotografía no tiene un formato compatible para mostrarse en pantalla.',
    }
  }

  return { visualizable: true, src, reason: null }
}

export class LocalStorageProcesoRepository implements IProcesoRepository {
  constructor() {
    try {
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem(STORAGE_KEY) === null
      ) {
        this.saveAll(buildInitialProcesos());
      }
    } catch {
      // Almacenamiento no disponible
    }
  }

  list(): ProcesoOperativo[] {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return [];
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => {
        const record = item as Omit<ProcesoOperativo, 'tipo'> & { tipo?: unknown }
        const rawTipo = typeof record.tipo === 'string' ? record.tipo : 'limpieza'
        const normalizedTipo: TipoProceso =
          rawTipo === 'danos' ? 'dano_habitaciones' : (rawTipo as TipoProceso)
        return { ...record, tipo: normalizedTipo }
      })
    } catch {
      return [];
    }
  }

  create(input: ProcesoOperativoInput, creadoPor: string): ProcesoOperativo {
    const costo =
      input.costoEstimado && input.costoEstimado.trim() !== ''
        ? Number(input.costoEstimado)
        : undefined;

    const cleanIds = (input.habitacionIds ?? []).map((id) => id.trim()).filter(Boolean)
    const cleanLabels = (input.habitacionLabels ?? []).map((l) => l.trim()).filter(Boolean)
    const combinedLabel =
      cleanLabels.length > 0
        ? cleanLabels.join(', ')
        : input.habitacionLabel?.trim() || undefined

    const cantidadParsed =
      input.danoLavanderia?.cantidad.trim() !== '' &&
      input.danoLavanderia?.cantidad != null
        ? Number(input.danoLavanderia.cantidad)
        : undefined;
    const costoOpParsed =
      input.danoLavanderia?.costoOperacion.trim() !== '' &&
      input.danoLavanderia?.costoOperacion != null
        ? Number(input.danoLavanderia.costoOperacion)
        : undefined;

    const danoLavanderia =
      input.tipo === 'dano_lavanderia' && input.danoLavanderia
        ? {
            equipoArea: input.danoLavanderia.equipoArea || undefined,
            articulosAfectados:
              input.danoLavanderia.articulosAfectados.trim() || undefined,
            cantidad:
              typeof cantidadParsed === 'number' && Number.isFinite(cantidadParsed)
                ? cantidadParsed
                : undefined,
            causa: input.danoLavanderia.causa || undefined,
            etapa: input.danoLavanderia.etapa || undefined,
            costoOperacion:
              typeof costoOpParsed === 'number' && Number.isFinite(costoOpParsed)
                ? costoOpParsed
                : undefined,
          }
        : undefined;

    const lavanderiaQty =
      input.lavanderiaDetalle?.cantidad.trim() !== '' &&
      input.lavanderiaDetalle?.cantidad != null
        ? Number(input.lavanderiaDetalle.cantidad)
        : undefined;

    const lavanderiaDetalle =
      input.tipo === 'lavanderia' && input.lavanderiaDetalle
        ? {
            cantidad:
              typeof lavanderiaQty === 'number' && Number.isFinite(lavanderiaQty)
                ? lavanderiaQty
                : undefined,
            etapa: input.lavanderiaDetalle.etapa || undefined,
            origen: input.lavanderiaDetalle.origen || undefined,
          }
        : undefined;

    const limpiezaDetalle =
      input.tipo === 'limpieza' && input.limpiezaDetalle
        ? {
            verificaciones: input.limpiezaDetalle.verificaciones,
            tiempoEmpleado: input.limpiezaDetalle.tiempoEmpleado.trim() || undefined,
          }
        : undefined;

    const danoHabitacionesDetalle =
      input.tipo === 'dano_habitaciones' && input.danoHabitacionesDetalle
        ? {
            elemento: input.danoHabitacionesDetalle.elemento || undefined,
            causaProbable:
              input.danoHabitacionesDetalle.causaProbable || undefined,
            crearOrdenMantenimiento:
              input.danoHabitacionesDetalle.crearOrdenMantenimiento ?? undefined,
          }
        : undefined;

    const rawNuevo: ProcesoOperativo = {
      id: createId(),
      tipo: input.tipo,
      subtipo: input.subtipo?.trim() || undefined,
      modalidadMantenimiento:
        input.tipo === 'mantenimiento' ? input.modalidadMantenimiento : undefined,
      danoHabitacionesDetalle,
      danoLavanderia,
      lavanderiaDetalle,
      limpiezaDetalle,
      titulo: input.titulo.trim(),
      descripcion: input.descripcion.trim(),
      observaciones: input.observaciones?.trim() || undefined,
      evidencias:
        input.evidencias && input.evidencias.length > 0
          ? input.evidencias
          : undefined,
      habitacionId: cleanIds[0] || input.habitacionId?.trim() || undefined,
      habitacionLabel: combinedLabel,
      habitacionIds: cleanIds.length > 0 ? cleanIds : undefined,
      habitacionLabels: cleanLabels.length > 0 ? cleanLabels : undefined,
      prioridad: input.prioridad,
      responsableId: input.responsableId?.trim() || undefined,
      responsable: input.responsable?.trim() || undefined,
      costoEstimado:
        typeof costo === 'number' && Number.isFinite(costo)
          ? costo
          : danoLavanderia?.costoOperacion,
      requiereBloqueoHabitacion: input.requiereBloqueoHabitacion,
      estado: 'completado',
      creadoPor: creadoPor.trim() || 'Administrador',
      creadoEn: new Date().toISOString(),
    };

    const next = sanitizeProcesosForStorage([rawNuevo, ...this.list()]);
    this.saveAll(next);
    return next[0] ?? rawNuevo;
  }

  updateStatus(id: string, estado: EstadoProceso): ProcesoOperativo | null {
    const items = this.list();
    let updated: ProcesoOperativo | null = null;
    const next = items.map((item) => {
      if (item.id !== id) return item;
      updated = { ...item, estado };
      return updated;
    });
    if (updated) {
      this.saveAll(next);
    }
    return updated;
  }

  remove(id: string): void {
    this.saveAll(this.list().filter((item) => item.id !== id));
  }

  private saveAll(items: ProcesoOperativo[]): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const sanitized = sanitizeProcesosForStorage(items);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Fallback de emergencia ante cuota llena: guarda solo referencias ligeras sin Base64
      try {
        const lightweight = sanitizeProcesosForStorage(items, true);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
      } catch {
        // Almacenamiento bloqueado o sin espacio
      }
    }
  }
}
