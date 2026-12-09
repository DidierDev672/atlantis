import { memo, useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCamera, faUpload, faXmark } from '@fortawesome/free-solid-svg-icons'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile'
import type { EvidenciaFoto } from '../../domain/proceso-operativo'
import {
  removeEvidenciaFromSupabase,
  uploadEvidenciaToSupabase,
} from '../../infrastructure/evidencia-storage-service'

export interface EvidenciasUploaderProps {
  evidencias: ReadonlyArray<EvidenciaFoto>
  onChange: (next: EvidenciaFoto[]) => void
}

const MAX_EVIDENCIAS = 5
const MAX_FILE_BYTES = 15 * 1024 * 1024
const ALERT_DURATION_MS = 3000

interface EvidenciaAlertState {
  id: number
  variant: 'success' | 'warning' | 'danger'
  planet: 'earth' | 'jupiter' | 'mars'
  title: string
  message: string
}

function createPhotoId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

async function compressImageToFile(
  file: File,
  maxDimension: number,
  quality: number,
): Promise<File> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('No se pudo leer la imagen.'))
      el.src = objectUrl
    })

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1))
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return file
    }
    ctx.drawImage(img, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    )
    if (!blob) return file

    const baseName = (file.name || 'evidencia').replace(/\.[^/.]+$/, '')
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * Molécula: Carga de evidencias fotográficas con soporte de subida de archivos,
 * arrastrar/soltar y captura directa desde cámara móvil (`capture="environment"`).
 */
export const EvidenciasUploader = memo(function EvidenciasUploader({
  evidencias,
  onChange,
}: EvidenciasUploaderProps) {
  const { network } = useDeviceResourceProfile()
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [alertState, setAlertState] = useState<EvidenciaAlertState | null>(null)
  const alertSeqRef = useRef(0)

  const showAlert = useCallback(
    (next: Omit<EvidenciaAlertState, 'id'>) => {
      alertSeqRef.current += 1
      setAlertState({ ...next, id: alertSeqRef.current })
    },
    [],
  )

  const dismissAlert = useCallback(() => {
    setAlertState(null)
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

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setAlertState(null)

    const remainingSlots = MAX_EVIDENCIAS - evidencias.length
    if (remainingSlots <= 0) {
      showAlert({
        variant: 'warning',
        planet: 'jupiter',
        title: 'Límite de fotografías alcanzado',
        message: `Ya adjuntaste el máximo de ${MAX_EVIDENCIAS} evidencias. Si necesitas cambiar una, elimina alguna antes de subir otra.`,
      })
      return
    }

    const candidates = Array.from(fileList).slice(0, remainingSlots)
    const maxDim = Math.min(720, Math.max(400, network.imageWidth || 640))
    const quality = Math.min(0.75, Math.max(0.5, network.imageQuality || 0.7))

    setProcessing(true)
    const added: EvidenciaFoto[] = []
    let lastFailure: Omit<EvidenciaAlertState, 'id'> | null = null

    try {
      for (const file of candidates) {
        if (!file.type.startsWith('image/')) {
          lastFailure = {
            variant: 'warning',
            planet: 'jupiter',
            title: 'Formato no compatible',
            message:
              'Por favor selecciona únicamente fotografías (JPG, PNG o WebP) para adjuntar como evidencia.',
          }
          continue
        }
        if (file.size > MAX_FILE_BYTES) {
          lastFailure = {
            variant: 'warning',
            planet: 'jupiter',
            title: 'Fotografía demasiado pesada',
            message:
              'La imagen supera los 15 MB permitidos. Intenta con una fotografía más ligera.',
          }
          continue
        }
        const compressedFile = await compressImageToFile(file, maxDim, quality)
        const upload = await uploadEvidenciaToSupabase(compressedFile)
        if (!upload.success || !upload.publicUrl) {
          lastFailure = {
            variant: 'danger',
            planet: 'mars',
            title: 'No pudimos guardar la fotografía',
            message:
              'Tu proceso sigue intacto. Verifica tu conexión e intenta subir la imagen nuevamente.',
          }
          continue
        }
        added.push({
          id: createPhotoId(),
          name: compressedFile.name || 'evidencia.webp',
          sizeBytes: compressedFile.size,
          publicUrl: upload.publicUrl,
          storagePath: upload.storagePath ?? undefined,
        })
      }

      if (added.length > 0) {
        onChange([...evidencias, ...added])
      }

      if (lastFailure) {
        showAlert(lastFailure)
      } else if (added.length > 0) {
        showAlert({
          variant: 'success',
          planet: 'earth',
          title: added.length === 1 ? 'Evidencia guardada' : 'Evidencias guardadas',
          message:
            added.length === 1
              ? 'La fotografía se guardó con éxito y quedó lista para enviarse con el proceso.'
              : `Se guardaron ${added.length} fotografías con éxito y quedaron listas para enviarse con el proceso.`,
        })
      }
    } catch {
      showAlert({
        variant: 'danger',
        planet: 'mars',
        title: 'No pudimos procesar la fotografía',
        message:
          'Tu proceso sigue intacto. Intenta nuevamente con otra imagen o vuelve a intentarlo en unos segundos.',
      })
    } finally {
      setProcessing(false)
    }
  }

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(e.target.files)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    void handleFiles(e.dataTransfer.files)
  }

  const handleRemove = (id: string) => {
    const target = evidencias.find((item) => item.id === id)
    if (target?.storagePath) {
      void removeEvidenciaFromSupabase(target.storagePath)
    }
    onChange(evidencias.filter((item) => item.id !== id))
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ink text-xs font-semibold">Evidencias fotográficas</span>
        <span className="text-ink-muted text-[11px]">
          {evidencias.length}/{MAX_EVIDENCIAS} fotos
        </span>
      </div>

      {/* Inputs ocultos: galería/archivo y cámara móvil */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleInputChange}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleInputChange}
        className="hidden"
        aria-hidden="true"
      />

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-4 text-center transition ${
          isDragging
            ? 'border-primary bg-primary/10'
            : 'border-line bg-canvas/50 hover:border-primary/45'
        }`}
      >
        <p className="text-ink text-xs font-semibold">
          {processing
            ? 'Procesando fotografía…'
            : 'Arrastra fotos aquí o usa una de las opciones'}
        </p>
        <p className="text-ink-muted mt-1 text-[11px]">
          En dispositivo móvil puedes tomar la foto directamente con la cámara.
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={processing || evidencias.length >= MAX_EVIDENCIAS}
            onClick={() => uploadInputRef.current?.click()}
            className="border-line bg-panel text-ink hover:border-primary/45 flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FontAwesomeIcon icon={faUpload} className="size-3.5" aria-hidden="true" />
            <span>Subir fotos</span>
          </button>

          <button
            type="button"
            disabled={processing || evidencias.length >= MAX_EVIDENCIAS}
            onClick={() => cameraInputRef.current?.click()}
            className="bg-primary/12 text-primary hover:bg-primary/20 flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-primary/30 px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FontAwesomeIcon icon={faCamera} className="size-3.5" aria-hidden="true" />
            <span>Tomar foto</span>
          </button>
        </div>
      </div>

      {alertState && (
        <PlanetAlert
          key={alertState.id}
          variant={alertState.variant}
          planet={alertState.planet}
          title={alertState.title}
          message={alertState.message}
          dismissible
          onClose={dismissAlert}
        />
      )}

      {evidencias.length > 0 && (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {evidencias.map((item) => (
            <li
              key={item.id}
              className="border-line bg-panel group relative overflow-hidden rounded-xl border"
            >
              {item.publicUrl || item.dataUrl ? (
                <img
                  src={item.publicUrl || item.dataUrl}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  className="h-24 w-full object-cover"
                />
              ) : (
                <div className="bg-canvas text-ink-muted flex h-24 w-full items-center justify-center text-[11px] font-medium">
                  Referencia guardada
                </div>
              )}
              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                aria-label={`Eliminar evidencia ${item.name}`}
                title="Eliminar evidencia"
                className="bg-ink/75 text-cream hover:bg-danger absolute top-1.5 right-1.5 grid size-7 cursor-pointer place-items-center rounded-full transition"
              >
                <FontAwesomeIcon icon={faXmark} className="size-3.5" aria-hidden="true" />
              </button>
              <p className="text-ink-muted truncate px-2 py-1 text-[10px]">
                {item.name}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})
