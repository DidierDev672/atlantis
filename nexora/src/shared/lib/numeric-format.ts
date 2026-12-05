export type NumericSeparator = '.';
export type NumericSeparatorOption = '.' | ',';

export interface FormatNumericOptions {
  /** Separador de miles cada tres dígitos. Por defecto `.` (ej. 3.000, 30.000, 450.000). */
  thousandSeparator?: NumericSeparatorOption;
  /** Permite conservar una parte decimal usando el separador opuesto al de miles. Por defecto `false`. */
  allowDecimals?: boolean;
}

/**
 * Extrae únicamente los dígitos (y opcionalmente el separador decimal) de una cadena.
 */
export function extractRawNumericValue(
  raw: string | number | readonly string[] | undefined | null,
  options: FormatNumericOptions = {}
): string {
  if (raw === undefined || raw === null) return '';
  const text = Array.isArray(raw) ? raw.join('') : String(raw);
  const { thousandSeparator = '.', allowDecimals = false } = options;

  if (!allowDecimals) {
    return text.replace(/\D/g, '');
  }

  const decimalChar = thousandSeparator === '.' ? ',' : '.';
  const escapedDecimal = decimalChar === '.' ? '\\.' : ',';
  const cleaned = text.replace(new RegExp(`[^0-9${escapedDecimal}]`, 'g'), '');
  const firstSepIndex = cleaned.indexOf(decimalChar);

  if (firstSepIndex === -1) {
    return cleaned;
  }

  const intPart = cleaned.slice(0, firstSepIndex);
  const decPart = cleaned
    .slice(firstSepIndex + 1)
    .replace(new RegExp(escapedDecimal, 'g'), '');

  return `${intPart}${decimalChar}${decPart}`;
}

/**
 * Formatea una cadena o número agrupando cada 3 dígitos con `.` o `,`
 * (ej. 3000 -> "3.000", 30000 -> "30.000", 450000 -> "450.000").
 */
export function formatNumericWithSeparator(
  raw: string | number | readonly string[] | undefined | null,
  options: FormatNumericOptions = {}
): string {
  const { thousandSeparator = '.', allowDecimals = false } = options;
  const clean = extractRawNumericValue(raw, { thousandSeparator, allowDecimals });
  if (!clean) return '';

  const decimalChar = thousandSeparator === '.' ? ',' : '.';
  const hasDecimal = allowDecimals && clean.includes(decimalChar);
  const [rawInt, rawDec = ''] = hasDecimal ? clean.split(decimalChar) : [clean, ''];

  const normalizedInt =
    rawInt.length > 1 ? rawInt.replace(/^0+(?=\d)/, '') : rawInt;
  const groupedInt = normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSeparator);

  if (hasDecimal) {
    return `${groupedInt || '0'}${decimalChar}${rawDec}`;
  }

  return groupedInt;
}

/**
 * Convierte un texto formateado (ej. "450.000") a número estándar de JS, o `null` si está vacío.
 */
export function parseFormattedNumericValue(
  raw: string,
  options: FormatNumericOptions = {}
): number | null {
  const { thousandSeparator = '.', allowDecimals = false } = options;
  const clean = extractRawNumericValue(raw, { thousandSeparator, allowDecimals });
  if (!clean) return null;

  const decimalChar = thousandSeparator === '.' ? ',' : '.';
  const normalized = allowDecimals ? clean.replace(decimalChar, '.') : clean;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * Cuenta cuántos dígitos existen antes de la posición actual del cursor.
 */
export function countDigitsBeforeCursor(value: string, cursorPosition: number | null): number {
  if (cursorPosition === null || cursorPosition <= 0) return 0;
  let count = 0;
  const limit = Math.min(cursorPosition, value.length);
  for (let i = 0; i < limit; i += 1) {
    if (value[i] >= '0' && value[i] <= '9') {
      count += 1;
    }
  }
  return count;
}

/**
 * Calcula la nueva posición del cursor en la cadena formateada para preservar el lugar de edición.
 */
export function findCursorPositionForDigitCount(
  formattedValue: string,
  targetDigits: number
): number {
  if (targetDigits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formattedValue.length; i += 1) {
    if (formattedValue[i] >= '0' && formattedValue[i] <= '9') {
      seen += 1;
      if (seen === targetDigits) {
        return i + 1;
      }
    }
  }
  return formattedValue.length;
}

export interface ProcessedNumericInput {
  formatted: string;
  cleanRaw: string;
  parsedNum: number | null;
  digitsBeforeCursor: number;
}

/**
 * Formatea una entrada numérica y calcula el valor limpio, el número parseado y la posición de cursor por dígitos.
 */
export function processNumericInput(
  rawValue: string,
  cursorPosition: number | null,
  options: FormatNumericOptions = {}
): ProcessedNumericInput {
  const digitsBeforeCursor = countDigitsBeforeCursor(rawValue, cursorPosition);
  const formatted = formatNumericWithSeparator(rawValue, options);
  const cleanRaw = extractRawNumericValue(rawValue, options);
  const parsedNum = parseFormattedNumericValue(formatted, options);

  return { formatted, cleanRaw, parsedNum, digitsBeforeCursor };
}

/**
 * Maneja Backspace justo después de un separador de miles eliminando el dígito previo al separador.
 */
export function applyNumericBackspaceBeforeSeparator(
  value: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  options: FormatNumericOptions = {}
): ProcessedNumericInput | null {
  const { thousandSeparator = '.' } = options;
  if (
    selectionStart === null ||
    selectionEnd === null ||
    selectionStart !== selectionEnd ||
    selectionStart <= 1 ||
    value[selectionStart - 1] !== thousandSeparator
  ) {
    return null;
  }

  const nextRaw = value.slice(0, selectionStart - 2) + value.slice(selectionStart);
  return processNumericInput(nextRaw, selectionStart - 2, options);
}
