import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import {
  getActiveHeadquarterId,
  getAllowedHeadquarters,
  setActiveHeadquarterId,
  type AllowedHeadquarterItem,
} from '../../../shared/auth-storage';
import { validateStatusCode } from '../../../shared/lib/status-code-validator';
import { executeBalancedRequest } from '../../reservas/infrastructure/api-load-balancer';

export function useActiveHeadquarter() {
  const [headquarters, setHeadquarters] = useState<AllowedHeadquarterItem[]>(
    () => getAllowedHeadquarters()
  );
  const [activeHqId, setActiveHqIdState] = useState<string>(
    () => getActiveHeadquarterId() ?? ''
  );

  useEffect(() => {
    let mounted = true;

    const syncFromStorage = () => {
      if (!mounted) return;
      const allowed = getAllowedHeadquarters();
      if (allowed.length > 0) {
        setHeadquarters(allowed);
      }
      setActiveHqIdState(getActiveHeadquarterId() ?? allowed[0]?.id ?? '');
    };

    syncFromStorage();

    executeBalancedRequest(() =>
      api.get<AllowedHeadquarterItem[]>('/headquarters', {
        validateStatus: () => true,
      })
    )
      .then((res) => {
        if (!mounted) return;
        const validation = validateStatusCode(res.status);
        if (!validation.isValid || !Array.isArray(res.data)) return;

        if (res.data.length > 0) {
          setHeadquarters(res.data);
          const current = getActiveHeadquarterId();
          if (!current || !res.data.some((h) => h.id === current)) {
            setActiveHeadquarterId(res.data[0].id);
            setActiveHqIdState(res.data[0].id);
          }
        }
      })
      .catch(() => {
        // Fallback controlado a sedes guardadas en sesión
      });

    window.addEventListener('nexora:auth-change', syncFromStorage);
    window.addEventListener('nexora:headquarter-change', syncFromStorage);
    return () => {
      mounted = false;
      window.removeEventListener('nexora:auth-change', syncFromStorage);
      window.removeEventListener('nexora:headquarter-change', syncFromStorage);
    };
  }, []);

  const handleHeadquarterSwitch = useCallback((nextId: string) => {
    setActiveHqIdState(nextId);
    setActiveHeadquarterId(nextId);
  }, []);

  return {
    headquarters,
    activeHqId,
    handleHeadquarterSwitch,
  };
}
