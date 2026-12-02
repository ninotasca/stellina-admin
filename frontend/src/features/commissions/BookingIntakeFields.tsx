import type { ReactNode } from 'react';
import { NimbleTypeahead, type NimbleSelection, type PickerItem } from '../nimble';
import { LINE_TYPE_COLOR } from './LineTypeBadge';
import type { ConsiderationType } from './types';

export const bookingIntakeFormClass = "[&_.ta-field]:gap-1.5 [&_.ta-field]:text-base [&_input:not([type=checkbox])]:min-h-11 [&_input:not([type=checkbox])]:text-base";

export const CONSIDERATION_OPTIONS: { value: ConsiderationType; label: string }[] = [
  { value: 'hotel', label: 'Hotel' },
  { value: 'dmc', label: 'DMC' },
  { value: 'air', label: 'Air' },
  { value: 'other', label: 'Other' },
];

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
  datesFlexible: boolean;
  destinationDraft: string;
  considerations: ReadonlySet<ConsiderationType>;
  nameInput: string;
  nameConflict?: boolean;
  setArrivalDate: (value: string) => void;
  setDepartDate: (value: string) => void;
  setDatesFlexible: (value: boolean) => void;
  setDestinationDraft: (value: string) => void;
  toggleConsideration: (value: ConsiderationType) => void;
  setMeetingName: (value: string) => void;
}

export function BookingIntakeFields({
  contactFields, arrivalDate, departDate, datesFlexible, destinationDraft, considerations, nameInput, nameConflict,
  setArrivalDate, setDepartDate, setDatesFlexible, setDestinationDraft, toggleConsideration, setMeetingName,
}: IntakeFieldsProps) {
  const datesReversed = Boolean(arrivalDate && departDate && departDate < arrivalDate);
  return <>
    {contactFields}

    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-base font-medium text-gray-700">Meeting Dates</legend>
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid min-w-0 flex-[1_1_14rem] grid-cols-2 gap-2">
          <input type="date" aria-label="Meeting start date" className="ta-control w-full px-2"
            value={arrivalDate} onChange={(event) => setArrivalDate(event.target.value)} />
          <input type="date" aria-label="Meeting end date" className="ta-control w-full px-2"
            aria-invalid={datesReversed} aria-describedby={datesReversed ? 'booking-date-error' : undefined}
            value={departDate} onChange={(event) => setDepartDate(event.target.value)} />
        </div>
        <label className="inline-flex min-h-11 shrink-0 items-center gap-2 text-base">
          <input type="checkbox" className="accent-brand-700" checked={datesFlexible}
            onChange={(event) => setDatesFlexible(event.target.checked)} />
          Flexible?
        </label>
      </div>
      {datesReversed && <p id="booking-date-error" role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">
        The end date must be on or after the start date.
      </p>}
    </fieldset>

    <label className="ta-field">
      <span>Destination</span>
      <input className="ta-control w-full" placeholder="e.g. Cancún, Mexico" value={destinationDraft}
        onChange={(event) => setDestinationDraft(event.target.value)} />
    </label>

    <fieldset>
      <legend className="mb-1.5 text-base font-medium text-gray-700">Considering</legend>
      <div className="flex flex-wrap gap-1.5">
        {CONSIDERATION_OPTIONS.map(({ value, label }) => {
          const selected = considerations.has(value);
          return <button key={value} type="button" aria-pressed={selected}
            className={`ta-chip !h-7 justify-center !px-2.5 !text-xs font-semibold uppercase tracking-wide ${selected ? '' : '!bg-gray-100 !text-gray-600 hover:!border-gray-500 dark:!bg-gray-800 dark:!text-gray-400'}`}
            style={selected ? { backgroundColor: LINE_TYPE_COLOR[value], borderColor: LINE_TYPE_COLOR[value], color: 'white' } : undefined}
            onClick={() => toggleConsideration(value)}>
            {label}
          </button>;
        })}
      </div>
    </fieldset>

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
