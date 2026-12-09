import {
  DEFAULT_ROOM_SERVICE_BUCKET,
  eliminarImagenSupabase,
  subirImagenSupabase,
} from '../../../shared/services/supabase-storage.service'

const EVIDENCIAS_FOLDER = 'operational-processes'

export interface UploadEvidenciaResult {
  success: boolean
  publicUrl: string | null
  storagePath: string | null
  error: string | null
}

/**
 * Sube una fotografía de evidencia operativa a Supabase Storage
 * y retorna su URL pública permanente.
 */
export async function uploadEvidenciaToSupabase(
  file: File,
): Promise<UploadEvidenciaResult> {
  const result = await subirImagenSupabase(file, {
    bucketName: DEFAULT_ROOM_SERVICE_BUCKET,
    folder: EVIDENCIAS_FOLDER,
    upsert: true,
  })

  return {
    success: result.success,
    publicUrl: result.publicUrl,
    storagePath: result.filePath,
    error: result.error,
  }
}

/**
 * Elimina una evidencia previamente subida a Supabase Storage.
 */
export async function removeEvidenciaFromSupabase(
  storagePath?: string,
): Promise<boolean> {
  if (!storagePath) return false
  return eliminarImagenSupabase(storagePath, DEFAULT_ROOM_SERVICE_BUCKET)
}
