import { Suspense, lazy, memo, type ComponentType } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faRocket } from '@fortawesome/free-solid-svg-icons'
import { useDeviceResourceProfile } from '../../../../shared/lib/use-device-resource-profile'
import type { RocketProps } from '../../../../shared/rocket/types'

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

export interface GestionRocketFeedbackProps {
  title: string
  subtitle: string
}

/**
 * Molécula adaptativa para estados de envío POST/PUT usando `Rocket`
 * y degradación ligera cuando `policy.tier === 'ultra-light'` o sin animaciones.
 */
export const GestionRocketFeedback = memo(function GestionRocketFeedback({
  title,
  subtitle,
}: GestionRocketFeedbackProps) {
  const { policy } = useDeviceResourceProfile()
  const useLightMode = !policy.enableAnimations || policy.tier === 'ultra-light'

  return (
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
            labels={{
              idle: 'Plataforma de procesos lista',
              ignition: 'Ignición de secuencia operativa…',
              ascent: 'Propulsando flujo en órbita…',
              done: 'Telemetría de proceso acoplada',
            }}
            className="border-line/60 bg-panel border shadow-inner"
          />
        </Suspense>
      )}
      <div className="space-y-1">
        <p className="text-ink text-sm font-bold">{title}</p>
        <p className="text-ink-muted text-xs">{subtitle}</p>
      </div>
    </div>
  )
})
