import { memo } from 'react'
import { motion } from 'motion/react'
import { fadeIn, fadeUp } from '../../../../design-tokens/motion'
import { PlanetAlert } from '../../../../shared/alert/organisms/PlanetAlert'
import { Button } from '../../../recursos/ui/atoms/button'
import { useRecepcionForm } from '../../application/use-recepcion-form'
import type { Recepcion } from '../../domain/recepcion'
import { RecepcionCardForm } from '../molecules/recepcion-card-form'
import { RecepcionSuccess } from '../molecules/recepcion-success'

export interface RecepcionPanelProps {
  onSuccess?: (recepcion: Recepcion) => void
}

export const RecepcionPanel = memo(function RecepcionPanel({
  onSuccess,
}: RecepcionPanelProps = {}) {
  const {
    formValues,
    errors,
    loadingDependencies,
    loadingLocation,
    dependencyError,
    locationValidationError,
    detectedHeadquarter,
    detectedSubHeadquarter,
    isLocationLocked,
    sedeOptions,
    edificioOptions,
    habitacionOptions,
    camaOptions,
    reservaDropdownOptions,
    huespedDropdownOptions,
    metodoPagoOptions,
    estadoOptions,
    submitting,
    submitError,
    submitValidation,
    successRecepcion,
    syncNotice,
    handleFieldChange,
    handleSubmit,
    handleReset,
    loadDependencies,
    toggleManualLocation,
  } = useRecepcionForm(undefined, onSuccess)

  return (
    <motion.section
      variants={fadeIn}
      initial="hidden"
      animate="visible"
      aria-label="Panel de registro de recepciones"
      className="w-full"
    >
      {/* Error de dependencias si falla la carga inicial */}
      {dependencyError && !successRecepcion && (
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          role="alert"
          className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-amber-800 dark:text-amber-300"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-200">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="size-5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </span>
            <p className="text-sm font-medium leading-relaxed">{dependencyError}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void loadDependencies()}
            disabled={loadingDependencies}
            className="text-xs shrink-0"
          >
            {loadingDependencies ? 'Cargando…' : 'Volver a intentar'}
          </Button>
        </motion.div>
      )}

      {/* Pantalla de Éxito o Formulario */}
      {successRecepcion ? (
        <RecepcionSuccess recepcion={successRecepcion} onReset={handleReset} />
      ) : (
        <>
          <RecepcionCardForm
            formValues={formValues}
            errors={errors}
            sedeOptions={sedeOptions}
            edificioOptions={edificioOptions}
            habitacionDropdownOptions={habitacionOptions}
            camaOptions={camaOptions}
            reservaDropdownOptions={reservaDropdownOptions}
            huespedDropdownOptions={huespedDropdownOptions}
            metodoPagoOptions={metodoPagoOptions}
            estadoOptions={estadoOptions}
            loadingDependencies={loadingDependencies}
            loadingLocation={loadingLocation}
            locationValidationError={locationValidationError}
            detectedHeadquarter={detectedHeadquarter}
            detectedSubHeadquarter={detectedSubHeadquarter}
            isLocationLocked={isLocationLocked}
            submitting={submitting}
            syncNotice={syncNotice}
            onToggleManualLocation={toggleManualLocation}
            onFieldChange={handleFieldChange}
            onSubmit={handleSubmit}
          />

          {(submitValidation?.alertProps || submitError) && (
            <div className="mt-6">
              <PlanetAlert
                variant={submitValidation?.alertProps?.variant ?? 'danger'}
                planet={submitValidation?.alertProps?.planet ?? 'mars'}
                title={
                  submitValidation?.alertProps?.title ??
                  'No pudimos completar el registro en este momento'
                }
                message={
                  submitError ??
                  submitValidation?.alertProps?.message ??
                  undefined
                }
              />
            </div>
          )}
        </>
      )}
    </motion.section>
  )
})
