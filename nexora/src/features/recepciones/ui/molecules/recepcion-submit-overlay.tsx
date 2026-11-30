import { memo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Rocket } from '../../../../shared/rocket/organisms/Rocket';
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile';

export interface RecepcionSubmitOverlayProps {
  visible: boolean;
  stage: 'idle' | 'preparing' | 'transmitting' | 'confirming';
  isUpdateMode?: boolean;
}

/**
 * Molécula: Overlay con animación Rocket adaptada a GPU/VRAM mientras se consume POST /stay.
 */
export const RecepcionSubmitOverlay = memo(function RecepcionSubmitOverlay({
  visible,
  stage,
  isUpdateMode = false,
}: RecepcionSubmitOverlayProps) {
  const {
    policy: { enableBackdropBlur, enableAnimations, tier },
  } = useDeviceResourceProfile();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 ${
            enableBackdropBlur ? 'backdrop-blur-xs' : ''
          }`}
          initial={enableAnimations ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={enableAnimations ? { opacity: 0 } : undefined}
        >
          <motion.div
            initial={enableAnimations ? { opacity: 0, scale: 0.95, y: 12 } : false}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              enableAnimations ? { opacity: 0, scale: 0.95, y: 12 } : undefined
            }
            className="bg-panel border-line flex w-full max-w-sm flex-col items-center rounded-3xl border p-8 text-center shadow-2xl"
          >
            <Rocket
              size="md"
              autoLaunch
              loop={enableAnimations && tier === 'full'}
              showStars={enableAnimations && tier === 'full'}
              interactive={false}
              timing={{ ignitionMs: 600, ascentMs: 1400 }}
              className="ring-primary/20 bg-canvas/60 shadow-xl ring-1"
            />
            <div className="mt-5 space-y-1.5">
              <h4 className="text-ink text-lg font-bold">
                {stage === 'preparing'
                  ? isUpdateMode
                    ? 'Preparando actualización…'
                    : 'Preparando recepción…'
                  : stage === 'transmitting'
                    ? isUpdateMode
                      ? 'Actualizando estadía…'
                      : 'Registrando estadía…'
                    : isUpdateMode
                      ? '¡Estadía actualizada!'
                      : '¡Recepción confirmada!'}
              </h4>
              <p className="text-ink-muted text-xs leading-relaxed">
                {isUpdateMode
                  ? 'Consumiendo endpoint PUT /stay/{id} con balanceo de carga. Tus datos están seguros.'
                  : 'Consumiendo endpoint POST /stay con balanceo de carga. Tus datos están seguros.'}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

export default RecepcionSubmitOverlay;
