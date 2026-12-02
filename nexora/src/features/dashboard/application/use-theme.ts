/**
 * Re-exporta el hook useTheme y utilidades del contexto de tema compartido
 * para su consumo dentro del módulo de dashboard y otras características.
 */
export {
  useTheme,
  getInitialTheme,
  applyThemeToDOM,
  THEME_STORAGE_KEY,
  type Theme,
  type ThemeContextType,
} from '../../../shared/theme/theme-utils'
export type { ThemeProviderProps } from '../../../shared/theme/theme-context'
