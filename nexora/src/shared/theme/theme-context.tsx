import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  THEME_STORAGE_KEY,
  ThemeContext,
  applyThemeToDOM,
  getInitialTheme,
  persistThemeToStorage,
  type Theme,
  type ThemeContextType,
} from './theme-utils'

export type { Theme, ThemeContextType }

export interface ThemeProviderProps {
  children: ReactNode
  defaultTheme?: Theme
}

/**
 * Proveedor de Contexto con la API de React Context para gestionar el estado del tema.
 * Exporta únicamente componentes y tipos para garantizar compatibilidad con Fast Refresh.
 */
export const ThemeProvider = memo(function ThemeProvider({
  children,
  defaultTheme,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(
    () => defaultTheme || getInitialTheme()
  )

  // Aplicar tema en el DOM y persistir en localStorage al cambiar de tema
  useEffect(() => {
    applyThemeToDOM(theme)
    persistThemeToStorage(theme)
  }, [theme])

  // Detectar dinámicamente si el usuario cambia el tema del sistema operativo
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (e: MediaQueryListEvent) => {
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
        // Solo adaptar automáticamente si el usuario no tiene preferencia manual guardada
        if (!stored) {
          setThemeState(e.matches ? 'dark' : 'light')
        }
      } catch {
        setThemeState(e.matches ? 'dark' : 'light')
      }
    }

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange)
      return () => mediaQuery.removeEventListener('change', handleChange)
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(handleChange)
      return () => mediaQuery.removeListener(handleChange)
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme)
  }, [])

  const value = useMemo<ThemeContextType>(
    () => ({
      theme,
      isDark: theme === 'dark',
      toggleTheme,
      setTheme,
    }),
    [setTheme, theme, toggleTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
})
