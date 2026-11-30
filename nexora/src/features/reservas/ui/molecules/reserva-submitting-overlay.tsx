import {
  Suspense,
  lazy,
  memo,
  type ComponentProps,
  type ComponentType,
} from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRocket } from '@fortawesome/free-solid-svg-icons';
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile';

type RocketProps = ComponentProps<
  typeof import('../../../../shared/rocket/organisms/Rocket')['Rocket']
>;

const LazyRocket = lazy<ComponentType<RocketProps>>(async () => {
  try {
    const mod = await import('../../../../shared/rocket/organisms/Rocket');
    return { default: mod.Rocket };
  } catch (error) {
    console.error('Error cargando Rocket:', error);
    const Fallback: ComponentType<RocketProps> = () => null;
    return { default: Fallback };
  }
});

export const ReservaSubmittingOverlay = memo(function ReservaSubmittingOverlay() {
  const { policy } = useDeviceResourceProfile();
  const useLightFallback =
    !policy.enableAnimations || policy.tier === 'ultra-light';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 ${
        policy.enableBackdropBlur ? 'backdrop-blur-xs' : ''
      }`}
    >
      <div className="bg-panel border-line flex w-full max-w-sm flex-col items-center rounded-3xl border p-8 text-center shadow-2xl">
        {useLightFallback ? (
          <div className="bg-canvas/80 ring-primary/25 text-primary flex size-16 items-center justify-center rounded-2xl shadow-md ring-1">
            <FontAwesomeIcon icon={faRocket} className="size-7" aria-hidden="true" />
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="bg-canvas/60 ring-primary/20 flex size-24 items-center justify-center rounded-2xl ring-1">
                <FontAwesomeIcon
                  icon={faRocket}
                  className="text-primary size-7"
                  aria-hidden="true"
                />
              </div>
            }
          >
            <LazyRocket
              size="md"
              autoLaunch
              loop
              interactive={false}
              timing={{ ignitionMs: 600, ascentMs: 1400 }}
              className="ring-primary/20 bg-canvas/60 shadow-xl ring-1"
            />
          </Suspense>
        )}
        <div className="mt-5 space-y-1.5">
          <h4 className="text-ink text-lg font-bold">
            Creando y asegurando reserva…
          </h4>
          <p className="text-ink-muted text-xs leading-relaxed">
            Transmitiendo el payload al endpoint /reserve con balanceo de carga.
            Tus datos están seguros.
          </p>
        </div>
      </div>
    </div>
  );
});
