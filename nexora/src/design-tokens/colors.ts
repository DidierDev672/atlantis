/**
 * Paleta oficial de marca de la plataforma Nexora.
 * - obsidian:  #0B0F14 (Fondo principal oscuro / Tinta principal en modo claro)
 * - navy:      #0B1A5C (Azul marino estructural / Sidebar / Superficie oscura)
 * - royalBlue: #2F5BFF (Azul eléctrico primario / Acciones principales y foco)
 * - cyberLime: #D4F53C (Lima de acento / Indicadores activos y destacados)
 * - white:     #FFFFFF (Paneles en modo claro / Tinta principal en modo oscuro)
 */
export const brandPalette = {
  obsidian: '#0B0F14',
  navy: '#0B1A5C',
  royalBlue: '#2F5BFF',
  cyberLime: '#D4F53C',
  white: '#FFFFFF',
} as const;

export const colors = {
  primary: brandPalette.royalBlue,
  secondary: brandPalette.navy,
  accent: brandPalette.cyberLime,
  obsidian: brandPalette.obsidian,
  white: brandPalette.white,
  neutral: '#526077',
  surface: '#E8EEFF',
  danger: '#DC2626',
} as const;

export type ColorToken = keyof typeof colors;

export interface ThemeSemanticTokens {
  primary: string;
  secondary: string;
  accent: string;
  neutral: string;
  surface: string;
  danger: string;
  canvas: string;
  panel: string;
  line: string;
  ink: string;
  inkMuted: string;
  inkSoft: string;
  sidebar: string;
  sidebarHover: string;
  cream: string;
}

export const lightThemeTokens: ThemeSemanticTokens = {
  primary: brandPalette.royalBlue,
  secondary: brandPalette.navy,
  accent: brandPalette.cyberLime,
  neutral: '#526077',
  surface: '#E8EEFF',
  danger: '#DC2626',
  canvas: '#F4F7FC',
  panel: brandPalette.white,
  line: '#D8E1F0',
  ink: brandPalette.obsidian,
  inkMuted: '#475569',
  inkSoft: '#64748B',
  sidebar: brandPalette.navy,
  sidebarHover: 'rgba(47, 91, 255, 0.24)',
  cream: brandPalette.white,
};

export const darkThemeTokens: ThemeSemanticTokens = {
  primary: brandPalette.royalBlue,
  secondary: '#4D73FF',
  accent: brandPalette.cyberLime,
  neutral: '#94A3B8',
  surface: brandPalette.navy,
  danger: '#F87171',
  canvas: brandPalette.obsidian,
  panel: '#101726',
  line: '#1D2C5E',
  ink: brandPalette.white,
  inkMuted: '#B0BDD1',
  inkSoft: '#7E8FA8',
  sidebar: brandPalette.obsidian,
  sidebarHover: 'rgba(47, 91, 255, 0.22)',
  cream: brandPalette.white,
};

export function getThemeTokens(mode: 'light' | 'dark'): ThemeSemanticTokens {
  return mode === 'dark' ? darkThemeTokens : lightThemeTokens;
}

export const brandDefaults = {
  primary: lightThemeTokens.primary,
  secondary: lightThemeTokens.secondary,
  accent: lightThemeTokens.accent,
  canvas: lightThemeTokens.canvas,
  panel: lightThemeTokens.panel,
  line: lightThemeTokens.line,
  ink: lightThemeTokens.ink,
  inkMuted: lightThemeTokens.inkMuted,
  cream: lightThemeTokens.cream,
} as const;
