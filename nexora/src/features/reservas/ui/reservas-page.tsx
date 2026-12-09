import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useState,
  type ComponentType,
} from 'react';
import { MotionConfig } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faListUl, faPlus } from '@fortawesome/free-solid-svg-icons';
import { useDeviceResourceProfile } from '../../../shared/lib/use-device-resource-profile';
import { Loading } from '../../../shared/loading';
import type { ReservaAutoFinalizedBannerProps } from './molecules/reserva-auto-finalized-banner';
import type { ReservasListaPageProps } from './reservas-lista-page';

type ReservasTab = 'lista' | 'nueva';

function lazyWithFallback<P>(
  loader: () => Promise<ComponentType<P>>,
  label: string,
) {
  return lazy<ComponentType<P>>(async () => {
    try {
      const Component = await loader();
      return { default: Component };
    } catch (error) {
      console.error(`Error cargando ${label}:`, error);
      const Fallback: ComponentType<P> = () => (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger rounded-xl border p-4 text-sm"
        >
          No fue posible cargar {label}. Recarga la página e inténtalo de nuevo.
        </div>
      );
      return { default: Fallback };
    }
  });
}

const LazyReservasListaPage = lazyWithFallback<ReservasListaPageProps>(
  async () => (await import('./reservas-lista-page')).ReservasListaPage,
  'Lista de reservas',
);

const LazyReservaInteractiveForm = lazyWithFallback<Record<string, never>>(
  async () =>
    (await import('./organisms/reserva-interactive-form'))
      .ReservaInteractiveForm,
  'Formulario de nueva reserva',
);

const LazyReservaAutoFinalizedBanner =
  lazyWithFallback<ReservaAutoFinalizedBannerProps>(
    async () =>
      (await import('./molecules/reserva-auto-finalized-banner'))
        .ReservaAutoFinalizedBanner,
    'Aviso de finalización automática',
  );

export const ReservasPage = memo(function ReservasPage() {
  const { policy } = useDeviceResourceProfile();
  const [activeTab, setActiveTab] = useState<ReservasTab>('lista');

  const handleSelectLista = useCallback(() => setActiveTab('lista'), []);
  const handleSelectNueva = useCallback(() => setActiveTab('nueva'), []);

  return (
    <MotionConfig reducedMotion={policy.enableAnimations ? 'user' : 'always'}>
      <div className="mx-auto w-full max-w-6xl space-y-6">
        {/* Pestañas accesibles de navegación de alto nivel */}
        <div className="border-line flex items-center justify-between border-b pb-4">
          <nav
            role="tablist"
            aria-label="Secciones de reservas"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lista'}
              onClick={handleSelectLista}
              className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                activeTab === 'lista'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-surface/50 text-ink-muted hover:bg-surface hover:text-ink'
              }`}
            >
              <FontAwesomeIcon
                icon={faListUl}
                className="size-3.5"
                aria-hidden="true"
              />
              <span>Lista de reservas</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'nueva'}
              onClick={handleSelectNueva}
              className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                activeTab === 'nueva'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-surface/50 text-ink-muted hover:bg-surface hover:text-ink'
              }`}
            >
              <FontAwesomeIcon
                icon={faPlus}
                className="size-3.5"
                aria-hidden="true"
              />
              <span>Nueva reserva</span>
            </button>
          </nav>
        </div>

        {/* Aviso de reservas finalizadas automáticamente (+5 días entrada y salida) */}
        <Suspense fallback={null}>
          <LazyReservaAutoFinalizedBanner onReviewReserva={handleSelectLista} />
        </Suspense>

        {/* Desmonta la pestaña inactiva y carga bajo demanda con Suspense */}
        {activeTab === 'lista' ? (
          <Suspense
            fallback={
              <Loading
                visible
                variant="block"
                size="md"
                label="Cargando reservas…"
                delay={0}
                minDuration={250}
              />
            }
          >
            <LazyReservasListaPage onNuevaReserva={handleSelectNueva} />
          </Suspense>
        ) : (
          <div className="space-y-8">
            <Suspense
              fallback={
                <Loading
                  visible
                  variant="block"
                  size="md"
                  label="Abriendo formulario de reserva…"
                  delay={0}
                  minDuration={250}
                />
              }
            >
              <LazyReservaInteractiveForm />
            </Suspense>
          </div>
        )}
      </div>
    </MotionConfig>
  );
});
