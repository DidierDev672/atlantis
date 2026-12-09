import type { CSSProperties } from 'react'
import { brandPalette, darkThemeTokens } from '../../../../design-tokens/colors'

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => `${ch}${ch}`)
          .join('')
      : clean
  const num = Number.parseInt(full, 16)
  if (Number.isNaN(num)) return hex
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

interface BadgeToneSpec {
  lightStart: string
  lightEnd: string
  lightBorder: string
  lightInk: string
  darkStart: string
  darkEnd: string
  darkBorder: string
  darkInk: string
}

const BADGE_TONES: ReadonlyArray<BadgeToneSpec> = [
  {
    lightStart: darkThemeTokens.primary,
    lightEnd: darkThemeTokens.secondary,
    lightBorder: darkThemeTokens.primary,
    lightInk: darkThemeTokens.surface,
    darkStart: brandPalette.royalBlue,
    darkEnd: brandPalette.navy,
    darkBorder: brandPalette.royalBlue,
    darkInk: brandPalette.white,
  },
  {
    lightStart: darkThemeTokens.secondary,
    lightEnd: darkThemeTokens.accent,
    lightBorder: darkThemeTokens.secondary,
    lightInk: darkThemeTokens.surface,
    darkStart: brandPalette.cyberLime,
    darkEnd: brandPalette.royalBlue,
    darkBorder: brandPalette.cyberLime,
    darkInk: brandPalette.cyberLime,
  },
  {
    lightStart: darkThemeTokens.surface,
    lightEnd: darkThemeTokens.primary,
    lightBorder: darkThemeTokens.surface,
    lightInk: darkThemeTokens.surface,
    darkStart: brandPalette.navy,
    darkEnd: brandPalette.royalBlue,
    darkBorder: brandPalette.royalBlue,
    darkInk: brandPalette.white,
  },
  {
    lightStart: darkThemeTokens.accent,
    lightEnd: darkThemeTokens.primary,
    lightBorder: darkThemeTokens.primary,
    lightInk: darkThemeTokens.surface,
    darkStart: brandPalette.royalBlue,
    darkEnd: brandPalette.cyberLime,
    darkBorder: brandPalette.cyberLime,
    darkInk: brandPalette.white,
  },
  {
    lightStart: darkThemeTokens.neutral,
    lightEnd: darkThemeTokens.secondary,
    lightBorder: darkThemeTokens.neutral,
    lightInk: darkThemeTokens.surface,
    darkStart: brandPalette.navy,
    darkEnd: brandPalette.cyberLime,
    darkBorder: brandPalette.cyberLime,
    darkInk: brandPalette.cyberLime,
  },
  {
    lightStart: darkThemeTokens.danger,
    lightEnd: darkThemeTokens.secondary,
    lightBorder: darkThemeTokens.danger,
    lightInk: darkThemeTokens.danger,
    darkStart: brandPalette.royalBlue,
    darkEnd: brandPalette.obsidian,
    darkBorder: brandPalette.royalBlue,
    darkInk: brandPalette.white,
  },
  {
    lightStart: darkThemeTokens.danger,
    lightEnd: darkThemeTokens.surface,
    lightBorder: darkThemeTokens.danger,
    lightInk: darkThemeTokens.surface,
    darkStart: brandPalette.navy,
    darkEnd: brandPalette.cyberLime,
    darkBorder: brandPalette.royalBlue,
    darkInk: brandPalette.cyberLime,
  },
  {
    lightStart: darkThemeTokens.primary,
    lightEnd: darkThemeTokens.accent,
    lightBorder: darkThemeTokens.primary,
    lightInk: darkThemeTokens.primary,
    darkStart: brandPalette.cyberLime,
    darkEnd: brandPalette.navy,
    darkBorder: brandPalette.cyberLime,
    darkInk: brandPalette.cyberLime,
  },
]

export const INVENTARIO_BADGE_CLASS =
  'border bg-transparent [background-image:var(--inv-grad-light)] border-[var(--inv-border-light)] text-[var(--inv-text-light)] dark:[background-image:var(--inv-grad-dark)] dark:border-[var(--inv-border-dark)] dark:text-[var(--inv-text-dark)]'

/**
 * Genera gradientes semitransparentes para badges de inventario:
 * - Modo claro: gradiente semitransparente con `darkThemeTokens`.
 * - Modo oscuro: gradiente semitransparente con `brandPalette`.
 */
export function getInventarioBadgeStyle(
  index: number,
  active: boolean,
): CSSProperties {
  const tone = BADGE_TONES[index % BADGE_TONES.length]
  const lightStartAlpha = active ? 0.28 : 0.14
  const lightEndAlpha = active ? 0.18 : 0.08
  const darkStartAlpha = active ? 0.34 : 0.16
  const darkEndAlpha = active ? 0.24 : 0.1
  return {
    '--inv-grad-light': `linear-gradient(135deg, ${hexToRgba(tone.lightStart, lightStartAlpha)} 0%, ${hexToRgba(tone.lightEnd, lightEndAlpha)} 100%)`,
    '--inv-border-light': hexToRgba(tone.lightBorder, active ? 0.72 : 0.28),
    '--inv-text-light': tone.lightInk,
    '--inv-grad-dark': `linear-gradient(135deg, ${hexToRgba(tone.darkStart, darkStartAlpha)} 0%, ${hexToRgba(tone.darkEnd, darkEndAlpha)} 100%)`,
    '--inv-border-dark': hexToRgba(tone.darkBorder, active ? 0.78 : 0.36),
    '--inv-text-dark': tone.darkInk,
  } as CSSProperties
}

export const THEME_PRIMARY_BUTTON_CLASS =
  'bg-[var(--inv-btn-light-bg)] text-[var(--inv-btn-light-text)] border border-[var(--inv-btn-light-border)] dark:bg-[var(--inv-btn-dark-bg)] dark:text-[var(--inv-btn-dark-text)] dark:border-[var(--inv-btn-dark-border)]'

export const THEME_PRIMARY_BUTTON_STYLE: CSSProperties = {
  '--inv-btn-light-bg': darkThemeTokens.primary,
  '--inv-btn-light-text': darkThemeTokens.ink,
  '--inv-btn-light-border': darkThemeTokens.surface,
  '--inv-btn-dark-bg': brandPalette.cyberLime,
  '--inv-btn-dark-text': brandPalette.obsidian,
  '--inv-btn-dark-border': brandPalette.cyberLime,
} as CSSProperties

export const INVENTARIO_CARD_CLASS =
  'bg-surface border-line dark:bg-[var(--inv-card-dark-bg)] dark:border-[var(--inv-card-dark-border)]'

export const INVENTARIO_CARD_STYLE: CSSProperties = {
  '--inv-card-dark-bg': hexToRgba(brandPalette.navy, 0.42),
  '--inv-card-dark-border': hexToRgba(brandPalette.royalBlue, 0.3),
} as CSSProperties

export const INVENTARIO_ALERT_CARD_CLASS =
  'border bg-transparent [background-image:var(--inv-acard-light)] border-[var(--inv-acard-light-border)] dark:[background-image:var(--inv-acard-dark)] dark:border-[var(--inv-acard-dark-border)]'

export const INVENTARIO_ALERT_CARD_STYLE: CSSProperties = {
  '--inv-acard-light': `linear-gradient(135deg, ${hexToRgba(darkThemeTokens.danger, 0.12)} 0%, ${hexToRgba(darkThemeTokens.primary, 0.08)} 100%)`,
  '--inv-acard-light-border': hexToRgba(darkThemeTokens.danger, 0.32),
  '--inv-acard-dark': `linear-gradient(135deg, ${hexToRgba(brandPalette.navy, 0.52)} 0%, ${hexToRgba(brandPalette.royalBlue, 0.24)} 100%)`,
  '--inv-acard-dark-border': hexToRgba(brandPalette.cyberLime, 0.38),
} as CSSProperties

export const BRAND_GRADIENT_BUTTON_CLASS =
  'border [background-image:var(--inv-bgrad-light)] border-[var(--inv-bgrad-light-border)] text-[var(--inv-bgrad-light-text)] dark:[background-image:var(--inv-bgrad-dark)] dark:border-[var(--inv-bgrad-dark-border)] dark:text-[var(--inv-bgrad-dark-text)]'

export function getBrandGradientButtonStyle(
  variant: 'ingreso' | 'egreso',
): CSSProperties {
  if (variant === 'ingreso') {
    return {
      '--inv-bgrad-light': `linear-gradient(135deg, ${hexToRgba(brandPalette.royalBlue, 0.24)} 0%, ${hexToRgba(brandPalette.cyberLime, 0.28)} 100%)`,
      '--inv-bgrad-light-border': hexToRgba(brandPalette.royalBlue, 0.55),
      '--inv-bgrad-light-text': brandPalette.navy,
      '--inv-bgrad-dark': `linear-gradient(135deg, ${hexToRgba(brandPalette.royalBlue, 0.36)} 0%, ${hexToRgba(brandPalette.cyberLime, 0.24)} 100%)`,
      '--inv-bgrad-dark-border': hexToRgba(brandPalette.cyberLime, 0.65),
      '--inv-bgrad-dark-text': brandPalette.white,
    } as CSSProperties
  }

  return {
    '--inv-bgrad-light': `linear-gradient(135deg, ${hexToRgba(brandPalette.navy, 0.16)} 0%, ${hexToRgba(brandPalette.royalBlue, 0.22)} 100%)`,
    '--inv-bgrad-light-border': hexToRgba(brandPalette.navy, 0.45),
    '--inv-bgrad-light-text': brandPalette.navy,
    '--inv-bgrad-dark': `linear-gradient(135deg, ${hexToRgba(brandPalette.navy, 0.52)} 0%, ${hexToRgba(brandPalette.royalBlue, 0.3)} 100%)`,
    '--inv-bgrad-dark-border': hexToRgba(brandPalette.royalBlue, 0.65),
    '--inv-bgrad-dark-text': brandPalette.cyberLime,
  } as CSSProperties
}

export const THEME_GRADIENT_BUTTON_CLASS =
  'border [background-image:var(--inv-tg-light)] border-[var(--inv-tg-light-border)] text-[var(--inv-tg-light-text)] dark:[background-image:var(--inv-tg-dark)] dark:border-[var(--inv-tg-dark-border)] dark:text-[var(--inv-tg-dark-text)]'

export const THEME_GRADIENT_BUTTON_STYLE: CSSProperties = {
  '--inv-tg-light': `linear-gradient(135deg, ${hexToRgba(darkThemeTokens.primary, 0.2)} 0%, ${hexToRgba(darkThemeTokens.secondary, 0.28)} 100%)`,
  '--inv-tg-light-border': hexToRgba(darkThemeTokens.primary, 0.55),
  '--inv-tg-light-text': darkThemeTokens.surface,
  '--inv-tg-dark': `linear-gradient(135deg, ${hexToRgba(brandPalette.royalBlue, 0.34)} 0%, ${hexToRgba(brandPalette.cyberLime, 0.24)} 100%)`,
  '--inv-tg-dark-border': hexToRgba(brandPalette.cyberLime, 0.65),
  '--inv-tg-dark-text': brandPalette.white,
} as CSSProperties

export const THEME_DANGER_BUTTON_CLASS =
  'border bg-[var(--inv-del-light-bg)] border-[var(--inv-del-light-border)] text-[var(--inv-del-light-text)] hover:bg-[var(--inv-del-light-hover)] dark:bg-[var(--inv-del-dark-bg)] dark:border-[var(--inv-del-dark-border)] dark:text-[var(--inv-del-dark-text)] dark:hover:bg-[var(--inv-del-dark-hover)]'

export const THEME_DANGER_BUTTON_STYLE: CSSProperties = {
  '--inv-del-light-bg': hexToRgba(darkThemeTokens.danger, 0.1),
  '--inv-del-light-border': hexToRgba(darkThemeTokens.danger, 0.35),
  '--inv-del-light-text': darkThemeTokens.danger,
  '--inv-del-light-hover': hexToRgba(darkThemeTokens.danger, 0.18),
  '--inv-del-dark-bg': hexToRgba(brandPalette.navy, 0.45),
  '--inv-del-dark-border': hexToRgba(brandPalette.royalBlue, 0.45),
  '--inv-del-dark-text': brandPalette.white,
  '--inv-del-dark-hover': hexToRgba(brandPalette.royalBlue, 0.28),
} as CSSProperties
