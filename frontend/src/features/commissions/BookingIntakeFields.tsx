import { useId, useState, type ReactNode } from 'react';
import { NimbleTypeahead, type NimbleSelection, type PickerItem } from '../nimble';
import { LINE_TYPE_COLOR } from './LineTypeBadge';
import { LINE_TYPE_OPTIONS } from './line-types';
import type { ConsiderationType } from './types';

export const bookingIntakeFormClass = "[&_.ta-field]:gap-1.5 [&_.ta-field]:text-base [&_input:not([type=checkbox])]:min-h-11 [&_input:not([type=checkbox])]:text-base";

interface ContactFieldsProps {
  company: NimbleSelection;
  contact: NimbleSelection;
  companyRequired?: boolean;
  companyItems: PickerItem[];
  contactItems: PickerItem[];
  companiesLoading?: boolean;
  contactsLoading?: boolean;
  onCompanyChange: (value: NimbleSelection) => void;
  onContactChange: (value: NimbleSelection) => void;
}

export function BookingContactFields({
  company, contact, companyRequired, companyItems, contactItems, companiesLoading, contactsLoading, onCompanyChange, onContactChange,
}: ContactFieldsProps) {
  return <>
    <div className="ta-field">
      <label htmlFor="booking-company">Company *</label>
      <NimbleTypeahead
        inputId="booking-company"
        required={companyRequired}
        items={companyItems}
        loading={companiesLoading}
        loadingHint="Loading companies from Nimble…"
        emptyHint="No companies in Nimble."
        value={company}
        onChange={onCompanyChange}
        placeholder={companiesLoading ? 'Loading companies…' : 'Search Nimble companies…'}
      />
    </div>
    <div className="ta-field">
      <label htmlFor="booking-contact">Primary Contact</label>
      <NimbleTypeahead
        inputId="booking-contact"
        items={contactItems}
        loading={contactsLoading}
        loadingHint="Loading contacts at this company…"
        emptyHint={company.name ? 'No contacts at this company in Nimble — type a name to save.' : 'Pick a company first.'}
        disabled={!company.name && !company.id}
        value={contact}
        onChange={onContactChange}
        placeholder={company.name ? 'Search contacts at this company…' : 'Pick a company first'}
      />
    </div>
  </>;
}

interface IntakeFieldsProps {
  contactFields: ReactNode;
  arrivalDate: string;
  departDate: string;
  destinations: string[];
  considerations: ReadonlySet<ConsiderationType>;
  peakRooms: number | null;
  totalRoomNights: number | null;
  nameInput: string;
  nameConflict?: boolean;
  setArrivalDate: (value: string) => void;
  onArrivalBlur?: (value: string) => void;
  setDepartDate: (value: string) => void;
  setDestinations: (value: string[]) => void;
  toggleConsideration: (value: ConsiderationType) => void;
  considerationCounts?: ReadonlyMap<ConsiderationType, number>;
  onAddMultiple?: (value: ConsiderationType) => void;
  setPeakRooms: (value: number | null) => void;
  setTotalRoomNights: (value: number | null) => void;
  setMeetingName: (value: string) => void;
}

export function BookingIntakeFields({
  contactFields, arrivalDate, departDate, destinations, considerations, peakRooms, totalRoomNights, nameInput, nameConflict,
  setArrivalDate, onArrivalBlur, setDepartDate, setDestinations, toggleConsideration, considerationCounts, onAddMultiple,
  setPeakRooms, setTotalRoomNights, setMeetingName,
}: IntakeFieldsProps) {
  const destinationId = useId();
  const additionalTypesId = useId();
  const [showAdditionalTypes, setShowAdditionalTypes] = useState(false);
  const destinationRows = destinations.length ? destinations : [''];
  const datesReversed = Boolean(arrivalDate && departDate && departDate < arrivalDate);
  return <>
    {contactFields}

    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-base font-medium text-gray-700">Meeting Dates</legend>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" aria-label="Meeting start date" className="ta-control w-full px-2"
          value={arrivalDate} onChange={event => setArrivalDate(event.target.value)}
          onBlur={event => onArrivalBlur?.(event.currentTarget.value)} />
        <input type="date" aria-label="Meeting end date" className="ta-control w-full px-2"
          aria-invalid={datesReversed} aria-describedby={datesReversed ? 'booking-date-error' : undefined}
          value={departDate} onChange={(event) => setDepartDate(event.target.value)} />
      </div>
      {datesReversed && <p id="booking-date-error" role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">
        The end date must be on or after the start date.
      </p>}
    </fieldset>

    <fieldset className="min-w-0 space-y-2">
      <legend className="text-base font-medium text-gray-700">Destination</legend>
      {destinationRows.map((value, index) => (
        <div key={index} className="flex items-center gap-2">
          <input id={`${destinationId}-${index}`} aria-label={index === 0 ? 'Destination' : `Destination ${index + 1}`}
            className="ta-control w-full" placeholder={index === 0 ? 'e.g. Cancún, Mexico' : 'Another destination'} value={value}
            onChange={(event) => setDestinations(destinationRows.map((row, i) => i === index ? event.target.value : row))} />
          {index === 0 ? (
            <button type="button" className="ta-icon-button !h-11 !w-11" aria-label="Add destination" title="Add destination"
              onClick={() => {
                setDestinations([...destinationRows, '']);
                const newInput = `${destinationId}-${destinationRows.length}`;
                requestAnimationFrame(() => document.getElementById(newInput)?.focus());
              }}>
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          ) : (
            <button type="button" className="ta-icon-button !h-11 !w-11 hover:text-red-700 dark:hover:text-red-300"
              aria-label={`Remove destination ${index + 1}`} title="Remove destination"
              onClick={() => {
                const destination = value.trim();
                if (!destination || window.confirm(`Remove "${destination}" from this booking?`)) {
                  setDestinations(destinationRows.filter((_, i) => i !== index));
                }
              }}>
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5" />
              </svg>
            </button>
          )}
        </div>
      ))}
    </fieldset>

    <fieldset>
      <legend className="mb-1.5 text-base font-medium text-gray-700">Considering</legend>
      <div className="flex flex-wrap gap-1.5">
        {LINE_TYPE_OPTIONS.map(({ value, label }) => {
          const selected = considerations.has(value);
          const count = considerationCounts?.get(value) ?? 0;
          const chip = <button key={value} type="button" aria-pressed={selected}
            aria-label={count > 1 ? `${label}, ${count} planned` : undefined}
            className={`ta-chip !h-7 justify-center !px-2.5 !text-xs font-semibold uppercase tracking-wide ${selected ? '' : '!bg-gray-100 !text-gray-600 hover:!border-gray-500 dark:!bg-gray-800 dark:!text-gray-400'}`}
            style={selected ? { backgroundColor: LINE_TYPE_COLOR[value], borderColor: LINE_TYPE_COLOR[value], color: 'white' } : undefined}
            onClick={() => toggleConsideration(value)}>
            {label}
            {count > 1 && <span className="ml-1.5 min-w-4 rounded-full bg-white/25 px-1 text-center tabular-nums">{count}</span>}
          </button>;
          return value === 'other' && onAddMultiple ? (
            <div key={value} className="flex items-center gap-2">
              {chip}
              <button type="button"
                className="min-h-7 rounded text-xs font-medium text-gray-600 underline decoration-gray-400 underline-offset-2 hover:text-brand-700"
                aria-expanded={showAdditionalTypes} aria-controls={additionalTypesId}
                onClick={() => setShowAdditionalTypes(previous => !previous)}>
                add multiple
              </button>
            </div>
          ) : chip;
        })}
      </div>
      {onAddMultiple && <div id={additionalTypesId} role="group" aria-label="Additional line categories"
        hidden={!showAdditionalTypes} className="mt-2 max-w-xs rounded-xl border border-gray-200 bg-white p-1.5">
        {LINE_TYPE_OPTIONS.map(({ value, label }) => <button key={value} type="button" className="ta-menu-item w-full text-left"
          onClick={() => onAddMultiple(value)}>
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: LINE_TYPE_COLOR[value] }} />
          {label}
        </button>)}
      </div>}
    </fieldset>

    {considerations.has('hotel') && (
      <div className="grid grid-cols-2 gap-2">
        <label className="ta-field">
          Peak Rooms
          <input type="number" min={0} className="ta-control w-full" value={peakRooms ?? ''}
            onChange={event => setPeakRooms(event.target.value === '' ? null : event.target.valueAsNumber)} />
        </label>
        <label className="ta-field">
          Total Room Nights
          <input type="number" min={0} className="ta-control w-full" value={totalRoomNights ?? ''}
            onChange={event => setTotalRoomNights(event.target.value === '' ? null : event.target.valueAsNumber)} />
        </label>
      </div>
    )}

    <div className="ta-field">
      <label htmlFor="booking-meeting-name">Meeting Name *</label>
      <input id="booking-meeting-name" className="ta-control w-full" required value={nameInput}
        placeholder="e.g. Northstar Labs 2027" aria-invalid={nameConflict}
        aria-describedby={nameConflict ? 'booking-name-error' : undefined}
        onChange={(event) => setMeetingName(event.target.value)} />
      {nameConflict && <p id="booking-name-error" role="alert" className="text-sm text-red-700 dark:text-red-300">
        A booking with this meeting name already exists. Enter a different meeting name.
      </p>}
    </div>
  </>;
}
