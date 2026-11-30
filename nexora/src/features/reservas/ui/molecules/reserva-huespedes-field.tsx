import { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faUsers } from '@fortawesome/free-solid-svg-icons';
import {
  RecursosDropdown,
  type DropdownOption,
} from '../../../recursos/ui/molecules/recursos-dropdown';
import type { PersonApiResponse } from '../../domain/reserva';

export interface ReservaHuespedesFieldProps {
  loadingPersons: boolean;
  submitting: boolean;
  personDropdownOptions: DropdownOption[];
  selectedPersonIds: string[];
  personError: string | null;
  fieldError?: string;
  selectedPerson?: PersonApiResponse;
  selectedCompanions: PersonApiResponse[];
  onMultiChange: (ids: string[]) => void;
  onOpenNewGuestModal: () => void;
  onRetryPersons: () => void;
}

export const ReservaHuespedesField = memo(function ReservaHuespedesField({
  loadingPersons,
  submitting,
  personDropdownOptions,
  selectedPersonIds,
  personError,
  fieldError,
  selectedPerson,
  selectedCompanions,
  onMultiChange,
  onOpenNewGuestModal,
  onRetryPersons,
}: ReservaHuespedesFieldProps) {
  return (
    <div>
      <div className="flex items-start gap-2.5">
        <div className="min-w-0 flex-1">
          <RecursosDropdown
            id="select-persona"
            label="Huésped titular registrado"
            isLoading={loadingPersons}
            placeholder={
              loadingPersons
                ? 'Consultando huéspedes (/persons)…'
                : '-- Selecciona uno o varios huéspedes registrados --'
            }
            options={personDropdownOptions}
            multiple={true}
            searchable={true}
            searchPlaceholder="Buscar huésped por nombre o documento..."
            selectedValues={selectedPersonIds}
            onMultiChange={onMultiChange}
            disabled={loadingPersons || submitting}
            required
            error={fieldError}
          />
        </div>

        {/* Botón que abre el modal de ingreso de información personal del huésped */}
        <div className="pt-[26px]">
          <button
            type="button"
            onClick={onOpenNewGuestModal}
            className="border-primary/30 bg-primary/10 text-primary hover:bg-primary inline-flex h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold shadow-xs transition-all hover:text-white active:scale-95"
            title="Registrar un nuevo huésped"
          >
            <FontAwesomeIcon icon={faPlus} className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Nuevo huésped</span>
            <span className="sm:hidden">Nuevo</span>
          </button>
        </div>
      </div>

      {/* Feedback de error de carga de huéspedes si ocurre */}
      {personError && (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger mt-1.5 flex items-center justify-between rounded-xl border p-2.5 text-[11px]"
        >
          <span>{personError}</span>
          <button
            type="button"
            onClick={onRetryPersons}
            className="hover:text-danger/80 ml-2 shrink-0 cursor-pointer font-bold underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Ficha del huésped titular y lista detallada de acompañantes debajo */}
      {selectedPerson && (
        <div className="mt-2.5 space-y-2">
          <div className="border-line bg-canvas/70 text-ink flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-[11px] shadow-xs">
            <span className="inline-flex items-center rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary border border-primary/20">
              Titular
            </span>
            <span className="text-ink font-semibold">{selectedPerson.name}</span>
            {selectedPerson.document_number && (
              <>
                <span className="text-ink-muted">·</span>
                <span className="text-ink-muted">
                  Doc: {selectedPerson.document_number}
                </span>
              </>
            )}
            {selectedPerson.phone_number && (
              <>
                <span className="text-ink-muted">·</span>
                <span className="text-ink-muted">
                  Tel: {selectedPerson.phone_number}
                </span>
              </>
            )}
            {selectedPerson.email && (
              <>
                <span className="text-ink-muted">·</span>
                <span className="text-ink-muted truncate max-w-[200px]">
                  {selectedPerson.email}
                </span>
              </>
            )}
          </div>

          {selectedCompanions.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-ink-muted flex items-center gap-1.5">
                  <FontAwesomeIcon icon={faUsers} className="size-3 text-primary" />
                  Acompañante{selectedCompanions.length > 1 ? 's' : ''} (
                  {selectedCompanions.length})
                </span>
              </div>

              <div className="space-y-1.5">
                {selectedCompanions.map((comp, idx) => (
                  <div
                    key={comp.id || idx}
                    className="border-line/70 bg-panel-soft/60 text-ink flex flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] transition hover:border-primary/30"
                  >
                    <span className="inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 border border-amber-500/20">
                      Acompañante #{idx + 1}
                    </span>
                    <span className="text-ink font-medium">{comp.name}</span>
                    {comp.document_number && (
                      <>
                        <span className="text-ink-muted">·</span>
                        <span className="text-ink-muted">
                          Doc: {comp.document_number}
                        </span>
                      </>
                    )}
                    {comp.phone_number && (
                      <>
                        <span className="text-ink-muted">·</span>
                        <span className="text-ink-muted">
                          Tel: {comp.phone_number}
                        </span>
                      </>
                    )}
                    {comp.email && (
                      <>
                        <span className="text-ink-muted">·</span>
                        <span className="text-ink-muted truncate max-w-[200px]">
                          {comp.email}
                        </span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
