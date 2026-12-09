import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type ChangeEvent,
} from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { fadeIn } from '../../../../design-tokens/motion';
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile';
import { revocarBlobUrlSegura } from '../../domain/item-menu';
import { generarMiniaturaBlobUrl } from '../../infrastructure/image-thumbnail.service';
import { ImagenDropzone } from '../atoms/ImagenDropzone';
import { ImagenPreviewMiniatura } from '../atoms/ImagenPreviewMiniatura';

export interface SeccionCargaImagenProps {
  imageFile: File | null;
  imagePreview: string | null;
  onImageChange: (file: File | null, previewUrl: string | null) => void;
  error?: string | null;
}

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Molécula: Sección de selección de imagen con generación de miniatura optimizada
 * (<=160px) para evitar decodificar bitmaps completos en RAM/VRAM.
 */
export const SeccionCargaImagen = memo(function SeccionCargaImagen({
  imageFile,
  imagePreview,
  onImageChange,
  error,
}: SeccionCargaImagenProps) {
  const {
    policy: { enableAnimations },
  } = useDeviceResourceProfile();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastBlobUrlRef = useRef<string | null>(null);
  const selectionRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      selectionRequestIdRef.current += 1;
      revocarBlobUrlSegura(lastBlobUrlRef.current);
      lastBlobUrlRef.current = null;
    };
  }, []);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      setLocalError(null);
      if (!files || files.length === 0) return;

      const file = files[0];
      if (!file.type.startsWith('image/')) {
        setLocalError(
          'El archivo seleccionado no es una imagen válida. Por favor elige una foto (JPG, PNG, WebP o AVIF).'
        );
        return;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        setLocalError(
          'La imagen seleccionada supera los 15 MB. Por favor elige una imagen de menor peso.'
        );
        return;
      }

      const requestId = ++selectionRequestIdRef.current;
      setIsProcessing(true);

      try {
        const thumbnailBlobUrl = await generarMiniaturaBlobUrl(file, {
          maxDimension: 160,
          quality: 0.82,
        });

        // Si el usuario canceló, reemplazó la selección o desmontó el componente, liberar de inmediato
        if (
          !isMountedRef.current ||
          requestId !== selectionRequestIdRef.current
        ) {
          revocarBlobUrlSegura(thumbnailBlobUrl);
          return;
        }

        if (
          lastBlobUrlRef.current &&
          lastBlobUrlRef.current !== thumbnailBlobUrl
        ) {
          revocarBlobUrlSegura(lastBlobUrlRef.current);
        }
        if (imagePreview && imagePreview !== lastBlobUrlRef.current) {
          revocarBlobUrlSegura(imagePreview);
        }

        lastBlobUrlRef.current = thumbnailBlobUrl;
        onImageChange(file, thumbnailBlobUrl);
      } catch (err) {
        if (
          !isMountedRef.current ||
          requestId !== selectionRequestIdRef.current
        ) {
          return;
        }
        const fallbackMessage =
          'No se pudo generar la vista previa optimizada en memoria. Por favor intenta con otra imagen.';
        setLocalError(
          err instanceof Error && err.message ? err.message : fallbackMessage
        );
      } finally {
        if (
          isMountedRef.current &&
          requestId === selectionRequestIdRef.current
        ) {
          setIsProcessing(false);
        }
      }
    },
    [imagePreview, onImageChange]
  );

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      void handleFiles(e.target.files);
    },
    [handleFiles]
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      void handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleQuitar = useCallback(() => {
    selectionRequestIdRef.current += 1;
    setIsProcessing(false);
    revocarBlobUrlSegura(imagePreview);
    revocarBlobUrlSegura(lastBlobUrlRef.current);
    lastBlobUrlRef.current = null;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onImageChange(null, null);
    setLocalError(null);
  }, [imagePreview, onImageChange]);

  const abrirSelector = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const activeError = error || localError;
  const formattedSize = imageFile ? formatBytes(imageFile.size) : '';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-ink block text-sm font-medium">
          Fotografía o imagen del servicio
          <span className="text-ink-muted ml-1 text-xs font-normal">
            (Para mostrar en tablets y cartas digitales)
          </span>
        </label>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Seleccionar imagen o tomar foto desde el dispositivo"
      />

      <AnimatePresence mode="wait" initial={enableAnimations}>
        {!imagePreview ? (
          <ImagenDropzone
            key="dropzone"
            isDragging={isDragging}
            hasError={Boolean(activeError)}
            isProcessing={isProcessing}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onSelectClick={abrirSelector}
          />
        ) : (
          <ImagenPreviewMiniatura
            key="preview"
            imagePreview={imagePreview}
            imageFile={imageFile}
            formattedSize={formattedSize}
            onCambiar={abrirSelector}
            onQuitar={handleQuitar}
          />
        )}
      </AnimatePresence>

      <AnimatePresence initial={enableAnimations}>
        {activeError && (
          <motion.p
            variants={enableAnimations ? fadeIn : undefined}
            initial={enableAnimations ? 'hidden' : false}
            animate="visible"
            exit={enableAnimations ? 'exit' : undefined}
            role="alert"
            className="text-danger text-xs font-medium"
          >
            {activeError}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
});
