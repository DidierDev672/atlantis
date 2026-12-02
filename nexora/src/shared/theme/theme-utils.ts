import { createContext, useContext } from 'react'

export type Theme = 'light' | 'dark'

export interface ThemeContextType {
  theme: Theme
  isDark: boolean
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
}

export const THEME_STORAGE_KEY = 'nexora-theme'

export const ThemeContext = createContext<ThemeContextType | undefined>(
  undefined
)

/**
 * Persiste de forma segura la preferencia de tema en localStorage.
 */
export function persistThemeToStorage(theme: Theme): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Ignorar si localStorage no está disponible o está restringido por privacidad
  }
}

/**
 * Detecta la preferencia inicial del usuario:
 * 1. Lee de localStorage si existe un valor guardado.
 * 2. Si no hay valor previo, evalúa el esquema de color del sistema operativo (window.matchMedia).
 */
export function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light'

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') {
      return stored
    }
  } catch {
    // Si localStorage no está disponible (ej. modo incógnito restringido)
  }

  if (
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark'
  }

  return 'light'
}

/**
 * Aplica los estilos usando el atributo data-theme="dark"|"light" en la etiqueta html y body,
 * además de sincronizar la clase .dark para compatibilidad integral con utilidades y variables CSS.
 */
export function applyThemeToDOM(theme: Theme): void {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const body = document.body

  root.setAttribute('data-theme', theme)
  if (body) {
    body.setAttribute('data-theme', theme)
  }

  const isDark = theme === 'dark'
  root.classList.toggle('dark', isDark)
  if (body) {
    body.classList.toggle('dark', isDark)
  }
}

/**
 * Hook personalizado (useTheme) para acceder y controlar el tema (light o dark).
 * Incluye un fallback autónomo si se invoca fuera del ThemeProvider.
 */
export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext)
  if (!context) {
    const currentTheme: Theme =
      typeof document !== 'undefined' &&
      (document.documentElement.getAttribute('data-theme') === 'dark' ||
        document.documentElement.classList.contains('dark'))
        ? 'dark'
        : 'light'

    return {
      theme: currentTheme,
      isDark: currentTheme === 'dark',
      toggleTheme: () => {
        const next = currentTheme === 'dark' ? 'light' : 'dark'
        applyThemeToDOM(next)
        persistThemeToStorage(next)
      },
      setTheme: (nextTheme: Theme) => {
        applyThemeToDOM(nextTheme)
        persistThemeToStorage(nextTheme)
      },
    }
  }
  return context
}
