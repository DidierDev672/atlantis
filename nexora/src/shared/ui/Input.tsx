import {
  memo,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { fadeIn } from '../../design-tokens/motion';
import { cn } from '../lib/cn';
import {
  applyNumericBackspaceBeforeSeparator,
  findCursorPositionForDigitCount,
  formatNumericWithSeparator,
  processNumericInput,
  type NumericSeparatorOption,
  type ProcessedNumericInput,
} from '../lib/numeric-format';
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Tipo del campo. Soporta `numeric` para formatear separadores cada 3 dígitos en tiempo real. */
  type?: InputHTMLAttributes<HTMLInputElement>['type'] | 'numeric';
  /** Etiqueta superior del campo. Si se omite, el input queda sin label. */
  label?: string;
  /** Mensaje de error de validación, mostrado en rojo. */
  error?: string;
  /** Texto de ayuda bajo el campo. Se oculta mientras haya un error. */
  hint?: ReactNode;
  /** Icono opcional dentro del input (lado izquierdo o derecho). */
  icon?: ReactNode;
  /** Lado donde se coloca el icono. Por defecto `left`. */
  iconPosition?: 'left' | 'right';
  /** Elemento interactivo opcional al final del input (ej. botón para mostrar/ocultar). */
  action?: ReactNode;
  required?: boolean;
  /** Estado deshabilitado del campo (alias de `disabled`). */
  isDisabled?: boolean;
  /** Clases CSS adicionales específicas para el elemento <input>. */
  inputClassName?: string;
  /** Habilita/deshabilita el botón de alternar mostrar u ocultar contraseña cuando type="password". Por defecto true. */
  showPasswordToggle?: boolean;
  /** Separador cada 3 dígitos cuando `type="numeric"`. Por defecto `.` (ej. 3.000, 30.000, 450.000). */
  thousandSeparator?: NumericSeparatorOption;
  /** Permite decimales cuando `type="numeric"`. Por defecto `false`. */
  allowDecimals?: boolean;
  /** Callback opcional con el valor limpio (solo dígitos) y su equivalente numérico al usar `type="numeric"`. */
  onValueChange?: (rawValue: string, numericValue: number | null) => void;
}

/** Variantes de Framer Motion para el anillo de foco animado y suave */
const focusRingVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.99,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.2,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: {
    opacity: 0,
    scale: 0.99,
    transition: {
      duration: 0.15,
      ease: 'easeOut',
    },
  },
};

export const Input = memo(function Input({
  label,
  error,
  hint,
  icon,
  iconPosition = 'left',
  action,
  required,
  isDisabled,
  disabled,
  className,
  inputClassName,
  id,
  onFocus,
  onBlur,
  onChange,
  onKeyDown,
  value,
  defaultValue,
  inputMode,
  type = 'text',
  showPasswordToggle = true,
  thousandSeparator = '.',
  allowDecimals = false,
  onValueChange,
  ...props
}: InputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isNumeric = type === 'numeric';
  const isControlled = value !== undefined;
  const [uncontrolledNumeric, setUncontrolledNumeric] = useState(() =>
    isNumeric
      ? formatNumericWithSeparator(defaultValue, {
          thousandSeparator,
          allowDecimals,
        })
      : ''
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingDigitCursorRef = useRef<number | null>(null);

  const isInputDisabled = isDisabled ?? disabled;
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const hasIcon = icon != null;

  // Lógica de password y numeric
  const isPassword = type === 'password';
  const resolvedType = isNumeric
    ? 'text'
    : isPassword && showPassword
      ? 'text'
      : type;
  const resolvedInputMode = isNumeric
    ? inputMode ?? (allowDecimals ? 'decimal' : 'numeric')
    : inputMode;

  const formattedControlledNumeric = isNumeric && isControlled
    ? formatNumericWithSeparator(value, { thousandSeparator, allowDecimals })
    : undefined;

  const displayedValue = isNumeric
    ? isControlled
      ? formattedControlledNumeric
      : uncontrolledNumeric
    : value;

  useLayoutEffect(() => {
    if (!isNumeric || pendingDigitCursorRef.current === null) return;
    const el = inputRef.current;
    const targetDigits = pendingDigitCursorRef.current;
    pendingDigitCursorRef.current = null;
    if (!el || document.activeElement !== el) return;
    const nextPos = findCursorPositionForDigitCount(el.value, targetDigits);
    el.setSelectionRange(nextPos, nextPos);
  }, [displayedValue, isNumeric]);

  const commitNumericResult = useCallback(
    (el: HTMLInputElement, result: ProcessedNumericInput) => {
      pendingDigitCursorRef.current = result.digitsBeforeCursor;
      el.value = result.formatted;

      if (!isControlled) {
        setUncontrolledNumeric(result.formatted);
      }

      onValueChange?.(result.cleanRaw, result.parsedNum);
    },
    [isControlled, onValueChange]
  );

  const handleNumericKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (isNumeric && e.key === 'Backspace') {
        const result = applyNumericBackspaceBeforeSeparator(
          e.currentTarget.value,
          e.currentTarget.selectionStart,
          e.currentTarget.selectionEnd,
          { thousandSeparator, allowDecimals }
        );
        if (result) {
          e.preventDefault();
          commitNumericResult(e.currentTarget, result);
          return;
        }
      }
      onKeyDown?.(e);
    },
    [allowDecimals, commitNumericResult, isNumeric, onKeyDown, thousandSeparator]
  );

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      if (!isNumeric) {
        onChange?.(e);
        return;
      }

      const result = processNumericInput(
        e.target.value,
        e.target.selectionStart,
        { thousandSeparator, allowDecimals }
      );
      commitNumericResult(e.target, result);
      onChange?.(e);
    },
    [allowDecimals, commitNumericResult, isNumeric, onChange, thousandSeparator]
  );

  // El toggle aparece si es password, showPasswordToggle está activo y el consumidor no pasó su propio `action`
  const passwordToggle =
    isPassword && showPasswordToggle && !action ? (
      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        onMouseDown={(e) => e.preventDefault()} // mantiene el foco en el input
        disabled={isInputDisabled}
        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={showPassword}
        aria-controls={fieldId}
        className="text-ink-soft hover:text-ink focus-visible:ring-primary/40 flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        <FontAwesomeIcon
          icon={showPassword ? faEyeSlash : faEye}
          className="size-4"
          aria-hidden="true"
        />
      </button>
    ) : null;

  const actionNode = action ?? passwordToggle;
  const hasAction = Boolean(actionNode);

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label
          htmlFor={fieldId}
          className="text-ink mb-1.5 block text-sm font-medium"
        >
          {label}
          {required && (
            <span aria-hidden="true" className="text-danger ml-0.5">
              *
            </span>
          )}
        </label>
      )}

      <div className="relative">
        {hasIcon && (
          <span
            aria-hidden="true"
            className={cn(
              'text-ink-soft pointer-events-none absolute inset-y-0 z-10 flex items-center',
              iconPosition === 'left' ? 'left-3.5' : 'right-3.5'
            )}
          >
            {icon}
          </span>
        )}

        <input
          ref={inputRef}
          id={fieldId}
          type={resolvedType}
          inputMode={resolvedInputMode}
          value={displayedValue}
          defaultValue={isNumeric ? undefined : defaultValue}
          onChange={handleInputChange}
          onKeyDown={handleNumericKeyDown}
          disabled={isInputDisabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          className={cn(
            'bg-panel text-ink placeholder:text-ink-soft w-full rounded-xl border px-4 py-2.5 text-sm shadow-xs transition-colors outline-none',
            hasIcon && (iconPosition === 'left' ? 'pl-10' : 'pr-10'),
            hasAction && 'pr-11',
            Boolean(action) && 'pr-11',
            error
              ? 'border-danger/60 focus:border-danger'
              : 'border-line hover:border-ink-soft focus:border-primary',
            'disabled:cursor-not-allowed disabled:opacity-50',
            inputClassName
          )}
          {...props}
        />

        {/* Anillo de foco animado con Framer Motion: sutil ring y boxShadow que emerge suavemente */}
        <AnimatePresence>
          {isFocused && !isInputDisabled && (
            <motion.div
              aria-hidden="true"
              variants={focusRingVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className={cn(
                'pointer-events-none absolute inset-0 rounded-xl ring-2',
                error
                  ? 'ring-danger/30 shadow-[0_0_0_3px_rgba(156,59,49,0.12),0_0_14px_rgba(156,59,49,0.15)]'
                  : 'ring-primary/25 shadow-[0_0_0_3px_rgba(90,49,31,0.12),0_0_14px_rgba(90,49,31,0.15)] dark:shadow-[0_0_0_3px_rgba(212,199,183,0.1),0_0_14px_rgba(212,199,183,0.12)]'
              )}
            />
          )}
        </AnimatePresence>

        {actionNode && (
          <span className="pointer-events-none absolute inset-y-0 right-1.5 z-10 flex items-center [&_button]:pointer-events-auto">
            {actionNode}
          </span>
        )}
      </div>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key={errorId}
            variants={fadeIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            id={errorId}
            role="alert"
            className="text-danger mt-1.5 text-xs font-medium"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      {!error && hint != null && (
        <p className="text-ink-soft mt-1.5 text-xs leading-relaxed">{hint}</p>
      )}
    </div>
  );
});
