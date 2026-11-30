import { memo, useCallback, useMemo, useState, type KeyboardEvent } from 'react';
import {
  canAccessGestionOperativaPage,
  canAccessRoute,
} from '../../../../shared/auth-storage';
import { cn } from '../lib/cn';
import { PAGE_META, type NavId } from '../navigation';
import { SearchField } from './search-field';

export interface HeaderQuickSearchProps {
  onNavigate?: (id: NavId) => void;
  className?: string;
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export const HeaderQuickSearch = memo(function HeaderQuickSearch({
  onNavigate,
  className,
}: HeaderQuickSearchProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const normalized = normalizeQuery(query);
    if (!normalized) return [];

    const canGestion = canAccessGestionOperativaPage();
    return (Object.keys(PAGE_META) as NavId[])
      .filter((navId) => {
        if (navId === 'gestion' && !canGestion) return false;
        if (!canAccessRoute(navId)) return false;
        const meta = PAGE_META[navId];
        const haystack = normalizeQuery(`${navId} ${meta.title} ${meta.subtitle}`);
        return haystack.includes(normalized);
      })
      .slice(0, 6)
      .map((navId) => ({
        id: navId,
        title: PAGE_META[navId].title,
        subtitle: PAGE_META[navId].subtitle,
      }));
  }, [query]);

  const handleSelect = useCallback(
    (navId: NavId) => {
      onNavigate?.(navId);
      setQuery('');
    },
    [onNavigate]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape') {
        setQuery('');
        return;
      }
      if (event.key === 'Enter' && results.length > 0) {
        event.preventDefault();
        handleSelect(results[0].id);
      }
    },
    [handleSelect, results]
  );

  const hasQuery = query.trim().length > 0;

  return (
    <div className={cn('relative hidden min-w-0 md:block', className)}>
      <SearchField
        value={query}
        onChange={setQuery}
        onKeyDown={handleKeyDown}
        className="w-full"
      />

      {hasQuery && (
        <div
          role="listbox"
          aria-label="Resultados rápidos de navegación"
          className="border-line bg-panel absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border p-1.5 shadow-lg"
        >
          {results.length > 0 ? (
            <ul className="max-h-72 space-y-0.5 overflow-y-auto">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="hover:bg-primary/8 focus-visible:ring-primary/30 flex min-h-10 w-full cursor-pointer flex-col items-start rounded-xl px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2"
                  >
                    <span className="text-ink text-xs font-semibold">
                      {item.title}
                    </span>
                    <span className="text-ink-muted line-clamp-1 text-[11px]">
                      {item.subtitle}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-muted px-3 py-2.5 text-xs">
              Sin módulos que coincidan con “{query.trim()}”.
            </p>
          )}
        </div>
      )}
    </div>
  );
});
