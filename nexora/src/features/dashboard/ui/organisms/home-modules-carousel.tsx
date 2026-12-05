import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faBed,
  faBellConcierge,
  faCalendarCheck,
  faChevronLeft,
  faChevronRight,
  faClipboardList,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { canAccessRoute } from '../../../../shared/auth-storage';
import {
  HOME_CAROUSEL_CARDS,
  type HomeCarouselCardItem,
} from '../../domain/home-dashboard-overview';
import type { NavId } from '../navigation';

const CARD_ICONS: Record<HomeCarouselCardItem['iconKey'], IconDefinition> = {
  habitacion: faBed,
  personas: faClipboardList,
  reservas: faCalendarCheck,
  servicios: faBellConcierge,
};

export interface HomeModulesCarouselProps {
  onNavigate?: (id: NavId) => void;
}

export const HomeModulesCarousel = memo(function HomeModulesCarousel({
  onNavigate,
}: HomeModulesCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const visibleCards = useMemo(
    () => HOME_CAROUSEL_CARDS.filter((card) => canAccessRoute(card.id)),
    []
  );

  const scrollToIndex = useCallback(
    (targetIdx: number) => {
      const container = trackRef.current;
      if (!container || visibleCards.length === 0) return;
      const clamped = Math.max(0, Math.min(visibleCards.length - 1, targetIdx));
      const child = container.children.item(clamped) as HTMLElement | null;
      if (child) {
        child.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'start',
        });
      }
      setActiveIndex(clamped);
    },
    [visibleCards.length]
  );

  const handlePrev = useCallback(() => {
    scrollToIndex(
      activeIndex <= 0 ? visibleCards.length - 1 : activeIndex - 1
    );
  }, [activeIndex, scrollToIndex, visibleCards.length]);

  const handleNext = useCallback(() => {
    scrollToIndex(
      activeIndex >= visibleCards.length - 1 ? 0 : activeIndex + 1
    );
  }, [activeIndex, scrollToIndex, visibleCards.length]);

  const handleScroll = useCallback(() => {
    const container = trackRef.current;
    if (!container || container.children.length === 0) return;
    const firstCard = container.children.item(0) as HTMLElement | null;
    const cardWidth = (firstCard?.offsetWidth || 280) + 16;
    const idx = Math.round(container.scrollLeft / cardWidth);
    const clamped = Math.max(0, Math.min(visibleCards.length - 1, idx));
    setActiveIndex(clamped);
  }, [visibleCards.length]);

  if (visibleCards.length === 0) return null;

  return (
    <section aria-label="Accesos principales de operación" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-ink text-base font-bold sm:text-lg">
            Módulos operativos
          </h2>
          <p className="text-ink-muted text-xs">
            Acceso rápido a habitaciones, registros, reservas y room service
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Tarjeta anterior"
            title="Tarjeta anterior"
            className="border-line bg-panel text-ink-muted hover:border-primary/40 hover:text-primary inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border transition-colors"
          >
            <FontAwesomeIcon
              icon={faChevronLeft}
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Siguiente tarjeta"
            title="Siguiente tarjeta"
            className="border-line bg-panel text-ink-muted hover:border-primary/40 hover:text-primary inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border transition-colors"
          >
            <FontAwesomeIcon
              icon={faChevronRight}
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visibleCards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate?.(card.id)}
            className="group border-line bg-panel hover:border-primary/50 focus-visible:ring-primary/40 flex min-w-[84%] shrink-0 snap-start cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left shadow-2xs transition-all hover:shadow-md focus-visible:ring-2 focus-visible:outline-none sm:min-w-[47%] lg:min-w-[31.5%]"
          >
            <div className="w-full space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex size-11 items-center justify-center rounded-xl border ${card.accentClass}`}
                >
                  <FontAwesomeIcon
                    icon={CARD_ICONS[card.iconKey]}
                    className="size-5"
                    aria-hidden="true"
                  />
                </span>
                <span className="border-line bg-surface/60 text-ink-muted rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                  {card.badgeText}
                </span>
              </div>

              <h3 className="text-ink group-hover:text-primary text-base font-bold transition-colors sm:text-lg">
                {card.title}
              </h3>
            </div>

            <div className="border-line/60 text-ink-muted group-hover:text-primary mt-4 flex w-full items-center justify-between border-t pt-3 text-xs font-semibold transition-colors">
              <span>{card.ctaLabel}</span>
              <span className="bg-surface/60 group-hover:bg-primary inline-flex size-7 items-center justify-center rounded-full transition-colors group-hover:text-white">
                <FontAwesomeIcon
                  icon={faArrowRight}
                  className="size-3"
                  aria-hidden="true"
                />
              </span>
            </div>
          </button>
        ))}
      </div>

      <div
        className="flex items-center justify-center gap-1.5"
        role="tablist"
        aria-label="Indicadores del carrusel"
      >
        {visibleCards.map((card, index) => (
          <button
            key={card.id}
            type="button"
            role="tab"
            aria-selected={activeIndex === index}
            aria-label={`Ir a ${card.title}`}
            onClick={() => scrollToIndex(index)}
            className={`h-2 cursor-pointer rounded-full transition-all ${
              activeIndex === index
                ? 'bg-primary w-6'
                : 'bg-line hover:bg-ink-soft w-2'
            }`}
          />
        ))}
      </div>
    </section>
  );
});

export default HomeModulesCarousel;
