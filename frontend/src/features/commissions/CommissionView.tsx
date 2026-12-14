import { useBookingBusinessDay } from './useBookingBusinessDay';
import { getApiErrorMessage, getInvoiceFieldErrors, type InvoiceFieldErrors } from '../../platform/http/index';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { commissionApi } from './api';
import { POINT_TYPE_OPTIONS, pointTypeDraft, pointTypeValue } from './point-types';
import { groupBookingPoints, hasKnownPointsAmount, HOTEL_POINTS_STATUS_LABEL, outstandingBookingPoints, pointsHotelId, resolvedHotelPointsStatus, type BookingPointsTarget } from './hotel-points';
import NoteFeed from './NoteFeed';
import { BookingLabDialog } from './BookingLabDialog';
import { calculatedLineCommission, hasActualCommission, LINE_FINANCIAL_LABEL } from './commission-amounts';
import { CommissionRateField, MoneyField } from './LineFinancialFields';
import { BookingCommissionEstimate, BookingContractCard } from './BookingContractCard';
import { BookingFollowUps, BookingInvoiceActions } from './BookingFollowUps';
import { BookingPointsCard } from './BookingPointsCard';
import { BookingPointsEditor, type BookingPointsValues } from './BookingPointsEditor';
import { PointsReceivedDateField } from './PointsReceivedDateField';
import { PipelineLineCards } from './PipelineLineCards';
import { PipelineLineButton } from './PipelineLineButton';
import { LineSectionIcon, PipelineLineIcon } from './PipelineLineIcon';
import { PipelineBookingEditor } from './PipelineBookingEditor';
import { countPlannedLines, isPipelineLinePlaceholder } from './planned-lines';
import { LINE_TYPE_LABEL, LINE_TYPE_ORDER } from './line-types';
import { InvoiceCorrectionDateField } from './InvoiceCorrectionDateField';
import { PAYMENT_STATUS_OPTIONS } from './payment-status';
import { assessBooking, ATTENTION_RULES, bookingBusinessDay, invoiceCorrectionErrors } from './booking-workflow';
import { bookingDestination } from './booking-location';
import { BookingDetailsCard } from './BookingDetailsCard';
import { BookingNotesLayout, CardNotesDisclosure } from './CardNotesDisclosure';
import { BookingStatusSelect } from './BookingStatusSelect';
import { BookingAttentionBanner, BookingStatusBanner } from './BookingStatusBanner';
import { classifyTransition, StatusInterstitial, type InterstitialVariant } from './StatusInterstitial';
import { formatDateInputValue } from '../../platform/ui/date';
import type {
  BookingStatus,
  CommissionEvent,
  CommissionEventWithLineItems,
  CommissionLineItem,
  CommissionLineItemCreate,
  CommissionPoints,
  CommissionPointsUpdate,
  HotelPointsStatus,
  LineType,
  PaymentStatus,
} from './types';

const CommissionView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<CommissionEventWithLineItems | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingIntakeId, setEditingIntakeId] = useState<string | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [interstitial, setInterstitial] = useState<InterstitialVariant | null>(null);
  const businessDay = useBookingBusinessDay();
  const statusRequest = useRef<symbol | null>(null);

  useEffect(() => {
    if (!id) return;
    const request = new AbortController();
    setStatusSaving(false);
    setStatusError(null);
    setInterstitial(null);
    setLoading(true);
    setError(null);
    queueMicrotask(async () => {
      if (request.signal.aborted) return;
      try {
        const ev = await commissionApi.getEvent(id, request.signal);
        if (!request.signal.aborted) setEvent(ev);
      } catch (err) {
        if (!request.signal.aborted) setError(getApiErrorMessage(err, 'Failed to load booking'));
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    });
    return () => {
      request.abort();
      statusRequest.current = null;
    };
  }, [id]);

  const reloadEventNotes = async () => {
    if (!id) return;
    const notes = await commissionApi.listEventNotes(id);
    setEvent((prev) => (prev?.id === id ? { ...prev, event_notes: notes } : prev));
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading…</div>;
  if (error || !event) return <div className="p-8 text-center text-red-600">{error || 'Not found'}</div>;

  async function changeBookingStatus(booking: CommissionEventWithLineItems, next: BookingStatus) {
    if (statusRequest.current || booking.booking_status === next) return;
    const request = Symbol();
    statusRequest.current = request;
    setStatusSaving(true);
    setStatusError(null);
    try {
      const updated = await commissionApi.updateEvent(booking.id, { booking_status: next });
      if (statusRequest.current !== request) return;
      setEvent(previous => previous?.id === updated.id ? { ...previous, ...updated } : previous);
      setInterstitial(classifyTransition(booking.booking_status, updated.booking_status));
    } catch (err) {
      if (statusRequest.current === request) setStatusError(getApiErrorMessage(err, 'Could not update booking status.'));
    } finally {
      if (statusRequest.current === request) {
        statusRequest.current = null;
        setStatusSaving(false);
      }
    }
  }

  const workflow = assessBooking(event, new Date(businessDay));
  const statusPicker = (trailingAction: React.ReactNode) => (
    <BookingStatusSelect value={event.booking_status} onChange={next => void changeBookingStatus(event, next)}
      variant="badge" meetingStatus={workflow.status} disabled={statusSaving} trailingAction={trailingAction} />
  );
  const statusAlert = statusError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{statusError}</p>;
  const statusAnimation = interstitial && <StatusInterstitial variant={interstitial} onDismiss={() => setInterstitial(null)} />;
  const notes = event.event_notes ?? [];
  const savedBookingNote = event.notes?.trim();
  const bookingPointsByHotel = groupBookingPoints(event);
  const bookingNoteFeed = <>
    {savedBookingNote && <div className="mb-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
      <p className="text-xs font-semibold text-gray-600">Saved booking note</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-800">{event.notes}</p>
    </div>}
    <NoteFeed
      notes={notes}
      enabled={true}
      placeholder="Add a booking note…"
      compact
      composerAtEnd
      onAdd={async (body) => {
        await commissionApi.addEventNote(event.id, body);
        await reloadEventNotes();
      }}
      onEdit={async (noteId, body) => {
        await commissionApi.updateNote(noteId, body);
        await reloadEventNotes();
      }}
      onDelete={async (noteId) => {
        await commissionApi.deleteNote(noteId);
        await reloadEventNotes();
      }}
    />
  </>;

  return <div className="mx-auto max-w-[1240px] space-y-4 px-4 py-6 sm:px-6">
    <nav aria-label="Booking breadcrumb" className="flex flex-wrap items-center justify-between gap-2">
      <Link className="text-sm font-medium text-brand-700 hover:underline" to="/commissions/list">Bookings</Link>
    </nav>
    <BookingColumns key={event.id} event={event} editingDetails={editingIntakeId === event.id}
      bookingPointsByHotel={bookingPointsByHotel}
      onRefreshed={latest => setEvent(previous => previous?.id === latest.id ? latest : previous)}
      heading={<>
        <header className="grid grid-cols-1 items-start gap-3 border-b border-gray-200 pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <h1 className="min-w-0 break-words text-3xl font-bold leading-tight sm:text-4xl">{event.meeting_name}</h1>
          <CardNotesDisclosure notes={{ label: 'Booking Notes', count: notes.length + (savedBookingNote ? 1 : 0), content: bookingNoteFeed }}>
            {button => statusPicker(button)}
          </CardNotesDisclosure>
        </header>
        {statusAlert}
      </>}
      bookingDetails={
        <BookingDetailsCard onEdit={() => setEditingIntakeId(event.id)} intake={{
          company: event.client_company_name ?? '',
          contact: event.primary_contact_name ?? '',
          start: event.arrival_date ?? '',
          end: event.depart_date ?? '',
          flexible: event.dates_flexible,
          destinations: [bookingDestination(event)].filter(Boolean),
          considering: event.considerations,
          peakRooms: event.peak_rooms,
          totalRoomNights: event.total_room_nights,
        }} />
      }
      onSaveEstimate={async amount => {
        const updated = await commissionApi.updateEvent(event.id, { estimated_commission: amount });
        const saved = updated.estimated_commission ?? null;
        setEvent(previous => previous?.id === event.id ? { ...previous, estimated_commission: saved } : previous);
        return saved;
      }}
      onSavePointRecord={async (point, values) => {
        const saved = await commissionApi.updatePoint(point.id, values);
        setEvent(previous => previous?.id === event.id ? {
          ...previous,
          points: (previous.points ?? []).map(record => record.id === saved.id ? saved : record),
        } : previous);
      }}
      onSaveInvoiceStatus={async (line, status, date) => {
        const latest = await commissionApi.getEvent(event.id);
        const currentLine = latest.line_items.find(item => item.id === line.id);
        const currentStatus = assessBooking(latest).invoices.get(line.id)?.status;
        if (!currentLine || currentStatus !== (status === 'paid' ? 'awaiting_payment' : 'needs_invoice')) {
          setEvent(previous => previous?.id === latest.id ? latest : previous);
          throw new Error('This vendor changed. Review the latest invoice details before trying again.');
        }
        if (status === 'paid' && currentLine.invoice_sent_date && date < currentLine.invoice_sent_date) {
          throw new Error('Payment must be on or after the currently recorded invoice date.');
        }
        const updated = await commissionApi.updateLineItem(line.id, {
          ...lineItemUpdatePayload(currentLine),
          paid_date: status === 'paid' ? date : currentLine.paid_date,
          payment_status: status,
          invoice_sent_date: status === 'invoiced' ? date : currentLine.invoice_sent_date,
        });
        setEvent(previous => previous?.id === event.id ? {
          ...previous,
          line_items: previous.line_items.map(item => item.id === updated.id ? updated : item),
        } : previous);
      }}
      onEditDetails={() => setEditingIntakeId(event.id)} onCloseDetails={() => setEditingIntakeId(null)} onSaveDetails={updated => {
        setEvent(previous => previous?.id === updated.id ? { ...previous, ...updated } : previous);
        setEditingIntakeId(null);
      }} onSaved={(line, canEarnPoints, savedPoint) => {
        setEvent(previous => {
          if (previous?.id !== event.id) return previous;
          const lines = previous.line_items;
          const points = previous.points ?? [];
          return {
            ...previous,
            can_earn_points: canEarnPoints ?? previous.can_earn_points,
            points: savedPoint ? [...points.filter(point => point.id !== savedPoint.id), savedPoint] : points,
            estimated_commission: hasActualCommission(line) ? null : previous.estimated_commission,
            line_items: lines.some(item => item.id === line.id)
              ? lines.map(item => item.id === line.id ? line : item)
              : [...lines, line],
          };
        });
      }} onDeleted={lineId => {
        setEvent(previous => previous?.id === event.id
          ? {
            ...previous,
            line_items: previous.line_items.filter(item => item.id !== lineId),
            points: previous.points?.map(point => pointsHotelId(point) === lineId
              ? { ...point, hotel_line_item_id: null } : point),
          }
          : previous);
      }} />
    {statusAnimation}
  </div>;
};

const trimToNullStr = (s: string): string | null => {
  const t = s.trim();
  return t === '' ? null : t;
};

function lineItemUpdatePayload(line: CommissionLineItem): CommissionLineItemCreate {
  return {
    line_type: line.line_type,
    company_name: line.company_name,
    resort_hotel: line.resort_hotel,
    arrival_date: line.arrival_date,
    depart_date: line.depart_date,
    revenue: line.revenue,
    commission_pct: line.commission_pct,
    commission_amount: line.commission_amount,
    payment_status: line.payment_status,
    invoice_sent_date: line.invoice_sent_date,
    paid_date: line.paid_date,
    expected_invoice: {
      payment_status: line.payment_status,
      invoice_sent_date: line.invoice_sent_date,
      paid_date: line.paid_date,
    },
  };
}

function BookingColumns({ event, bookingPointsByHotel, heading, bookingDetails, onSaveEstimate, onSaveInvoiceStatus, onSavePointRecord, editingDetails, onEditDetails, onCloseDetails, onSaveDetails, onSaved, onDeleted, onRefreshed }: {
  event: CommissionEventWithLineItems;
  bookingPointsByHotel: ReadonlyMap<string | null, CommissionPoints[]>;
  heading: React.ReactNode;
  bookingDetails: React.ReactNode;
  onSaveEstimate: (amount: string | null) => Promise<string | null>;
  onSaveInvoiceStatus: (line: CommissionLineItem, status: 'invoiced' | 'paid', date: string) => Promise<void>;
  onSavePointRecord: (point: CommissionPoints, values: CommissionPointsUpdate) => Promise<void>;
  editingDetails: boolean;
  onEditDetails: () => void;
  onCloseDetails: () => void;
  onSaveDetails: (value: CommissionEvent) => void;
  onSaved: (line: CommissionLineItem, canEarnPoints?: boolean, savedPoint?: CommissionPoints) => void;
  onDeleted: (lineId: string) => void;
  onRefreshed: (event: CommissionEventWithLineItems) => void;
}) {
  const [editor, setEditor] = useState<{ category: LineType; line?: CommissionLineItem } | null>(null);
  const category = editor?.category;
  const editingLine = editor?.line;
  const initialHotelPoints = editingLine?.line_type === 'hotel'
    ? event.points?.find(point => pointsHotelId(point) === editingLine.id)
    : undefined;
  const [saving, setSaving] = useState(false);
  const [pointsReceipt, setPointsReceipt] = useState<BookingPointsTarget | null>(null);
  const [message, setMessage] = useState('');
  const today = new Date(useBookingBusinessDay());
  const workflow = assessBooking(event, today);
  const invoicesEligible = workflow.status === 'ended';
  const invoiceLines = event.line_items.filter(line => workflow.invoices.get(line.id)?.status === 'needs_invoice');
  const paymentLines = event.line_items.filter(line => workflow.invoices.get(line.id)?.status === 'awaiting_payment');
  const outstandingPoints = outstandingBookingPoints(event, today);
  const canEstimate = event.booking_status === 'prospect' && !event.line_items.some(hasActualCommission);
  const savedCounts = countPlannedLines(event.line_items
    .filter(line => !isPipelineLinePlaceholder(line, event))
    .map(line => line.line_type));
  const plannedCounts = countPlannedLines(event.considerations);
  const pending = LINE_TYPE_ORDER.flatMap(type => {
    if (workflow.reasons.includes('A04') && workflow.missingVendors.includes(type)) return [];
    const remaining = (plannedCounts.get(type) ?? 0) - (savedCounts.get(type) ?? 0);
    return Array.from({ length: Math.max(0, remaining) }, (_, index) => ({
      type,
      index,
      label: `Add ${LINE_TYPE_LABEL[type]}`,
      accessibleLabel: remaining > 1 ? `Add ${LINE_TYPE_LABEL[type]} (${index + 1} of ${remaining})` : undefined,
    }));
  });

  function openLine(type: LineType, line?: CommissionLineItem) {
    setMessage('');
    setEditor({ category: type, line });
  }

  async function savePoints(target: BookingPointsTarget, values: BookingPointsValues) {
    const { line, point } = target;
    const { program, status, amount, received, receivedDate } = values;
    if (!line) {
      await onSavePointRecord(point, { point_type: program, points: amount, received, received_date: receivedDate });
      return;
    }
    const hotelPoints = status === 'contracted_known'
      ? { request_id: point?.id ?? line.id, point_type: program, points: amount, received, received_date: receivedDate }
      : point && program && program !== point.point_type ? { request_id: point.id, point_type: program } : undefined;
    const updated = await commissionApi.updateLineItem(line.id, {
      ...lineItemUpdatePayload(line),
      hotel_flag: program || null,
      hotel_points_status: status,
      ...(hotelPoints && { hotel_points: hotelPoints }),
    });
    onSaved(updated, hotelPoints ? true : undefined, hotelPoints && savedHotelPoint(updated, hotelPoints, point));
  }

  return <div className="min-w-0">
    <BookingNotesLayout heading={heading}>
      <div className="grid min-w-0 grid-cols-1 gap-4">
        {bookingDetails}
        <BookingContractCard event={event} onSaveEstimate={canEstimate ? onSaveEstimate : undefined}
          onSaveFinancials={async (line, values) => {
            const saved = await commissionApi.updateLineItem(line.id, { ...lineItemUpdatePayload(line), ...values });
            onSaved(saved);
            return saved;
          }} />
        <BookingPointsCard event={event} bookingPointsByHotel={bookingPointsByHotel} onSave={savePoints} />
      </div>
      <section aria-label="Booking actions" className="grid min-w-0 grid-cols-1 gap-4">
        <BookingStatusBanner status={workflow.status} startDate={event.arrival_date} startsIn={workflow.startsIn}
          complete={workflow.complete} ready={workflow.reasons.length === 0 && invoiceLines.length === 0 && paymentLines.length === 0} />
        {workflow.reasons.length > 0 && <BookingAttentionBanner>
          <ul className="mt-1 list-disc space-y-1 ps-5 text-sm">{workflow.reasons.map(rule => {
            const vendors = event.line_items.filter(line => workflow.invoices.get(line.id)?.reasons.includes(rule))
              .map(line => line.resort_hotel || line.company_name).filter(Boolean);
            return <li key={rule}>{ATTENTION_RULES[rule]} {vendors.length > 0 && <span className="font-medium">{vendors.join(', ')}</span>}
              {rule === 'A04' && <div className="mt-2 flex flex-wrap gap-2">
                {[...new Set(workflow.missingVendors)].map(type => <button key={type} type="button"
                  className="ta-control" onClick={() => openLine(type)}>Add {LINE_TYPE_LABEL[type]}</button>)}
                <button className="ta-control" type="button" onClick={onEditDetails}>Edit booking plan</button>
              </div>}
            </li>;
          })}</ul>
        </BookingAttentionBanner>}
        {invoiceLines.length > 0 && <BookingInvoiceActions lines={invoiceLines} status="invoiced" onSave={onSaveInvoiceStatus} />}
        {paymentLines.length > 0 && <BookingInvoiceActions lines={paymentLines} status="paid" onSave={onSaveInvoiceStatus} />}
        {canEstimate && event.estimated_commission == null && <BookingCommissionEstimate estimate={null} onSave={onSaveEstimate} />}
        <BookingFollowUps outstanding={outstandingPoints} onReceive={async entry => {
          const points = event.points ?? [];
          const line = event.line_items.find(item => item.id === entry.id && item.line_type === 'hotel');
          const point = line ? points.find(record => pointsHotelId(record) === line.id)
            : points.find(record => `booking:${record.id}` === entry.id);
          if (line) {
            setPointsReceipt({ line, point });
          } else if (point) {
            setPointsReceipt({ point });
          }
        }} />
        {pending.length > 0 && <section aria-label="Booking and category actions" className="flex flex-wrap gap-2">
          {pending.map(({ type, index, label, accessibleLabel }) => <PipelineLineButton key={`${type}-${index}`}
            type={type} label={label} accessibleLabel={accessibleLabel}
            onClick={() => openLine(type)} />)}
        </section>}
        {message && <p className="text-sm text-gray-700" role="status">{message}</p>}
        <PipelineLineCards event={event} bookingPointsByHotel={bookingPointsByHotel}
          invoices={workflow.invoices} onEdit={line => openLine(line.line_type, line)} />
      </section>
    </BookingNotesLayout>
    {pointsReceipt && <BookingPointsEditor targets={[pointsReceipt]} receiving onClose={() => setPointsReceipt(null)}
      onSave={async (target, values) => {
        if (target.point && hasKnownPointsAmount(target)) {
          await onSavePointRecord(target.point, { received: true, received_date: values.receivedDate });
        } else {
          await savePoints(target, values);
        }
      }} />}
    {editingDetails && <PipelineBookingEditor event={event} onClose={onCloseDetails} onSave={onSaveDetails} />}
    {category && <BookingLabDialog title={`${editingLine ? 'Edit' : 'Add'} ${LINE_TYPE_LABEL[category]}`}
      headingIcon={<span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-gray-600"><PipelineLineIcon type={category} /></span>}
      busy={saving} onClose={() => setEditor(null)}>
      <LineItemEditForm
        initial={editingLine ?? {
          line_type: category,
          arrival_date: event.arrival_date,
          depart_date: event.depart_date,
          payment_status: 'pending_booking',
        }}
        invoicesEligible={invoicesEligible || Boolean(editor.line && (
          editor.line.invoice_sent_date || editor.line.paid_date || ['invoiced', 'paid', 'on_hold'].includes(editor.line.payment_status)
        ))}
        canRecordAdvance={Boolean(editingLine && event.booking_status === 'definite' && !invoicesEligible)}
        eventCompanyName={event.client_company_name}
        initialHotelPoints={initialHotelPoints}
        isNew={!editingLine}
        onSavingChange={setSaving}
        onCancel={() => setEditor(null)}
        onDelete={editingLine ? async () => {
          await commissionApi.deleteLineItem(editingLine.id);
          onDeleted(editingLine.id);
          setEditor(null);
          setMessage(`${LINE_TYPE_LABEL[category]} deleted.`);
        } : undefined}
        onSave={async payload => {
          // New Booking seeds an empty line per category. Fill it before creating another.
          const existingId = editingLine?.id ?? event.line_items.find(line =>
            line.line_type === category && isPipelineLinePlaceholder(line, event))?.id;
          const hotelPoints = payload.hotel_points && {
            ...payload.hotel_points,
            request_id: initialHotelPoints?.id ?? existingId ?? payload.hotel_points.request_id,
          };
          const linePayload = hotelPoints ? { ...payload, hotel_points: hotelPoints } : payload;
          let saved: CommissionLineItem;
          try {
            saved = existingId ? await commissionApi.updateLineItem(existingId, linePayload)
              : await commissionApi.addLineItem(event.id, linePayload);
          } catch (error) {
            // Refresh the page's saved record for a later reopen. The current
            // editor keeps its original baseline and retryable draft, even if
            // a failed response actually followed a committed write.
            try { onRefreshed(await commissionApi.getEvent(event.id)); } catch { /* retain the original save error */ }
            throw error;
          }
          const savedPoint = hotelPoints && savedHotelPoint(saved, hotelPoints, initialHotelPoints);
          onSaved(saved, hotelPoints ? true : undefined, savedPoint);
          setEditor(null);
          setMessage(`${LINE_TYPE_LABEL[category]} ${editingLine ? 'updated' : 'added'}.`);
        }}
      />
    </BookingLabDialog>}
  </div>;
}

function savedHotelPoint(line: CommissionLineItem, values: NonNullable<CommissionLineItemCreate['hotel_points']>, previous?: CommissionPoints): CommissionPoints {
  const received = values.received ?? previous?.received ?? false;
  return {
    id: values.request_id,
    event_id: line.event_id,
    hotel_line_item_id: line.id,
    point_type: values.point_type ?? previous?.point_type ?? '',
    points: values.points === undefined ? previous?.points ?? null : values.points,
    notes: previous?.notes ?? '',
    received,
    received_date: received ? (values.received_date === undefined ? previous?.received_date ?? null : values.received_date) : null,
    created_at: previous?.created_at ?? line.updated_at,
    updated_at: line.updated_at,
  };
}

interface LineItemEditFormProps {
  initial: Partial<CommissionLineItem> & { line_type: LineType };
  isNew?: boolean;
  onSavingChange?: (saving: boolean) => void;
  // For hotel lines: company_name is auto-set to this on save (the event's
  // client company), since vendor/brand on hotel lines duplicates the event.
  eventCompanyName?: string | null;
  invoicesEligible: boolean;
  canRecordAdvance: boolean;
  initialHotelPoints?: CommissionPoints;
  onSave: (payload: CommissionLineItemCreate) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
  // Notes feed (accumulating). Omitted when isNew (line item not yet persisted).

}

export const LineItemEditForm: React.FC<LineItemEditFormProps> = ({
  initial, isNew, onSavingChange, eventCompanyName, invoicesEligible, canRecordAdvance, initialHotelPoints,
  onSave, onCancel, onDelete,
}) => {
  const lineType = initial.line_type;
  const isHotel = lineType === 'hotel';
  const [companyName, setCompanyName] = useState(initial.company_name || '');
  const [resortHotel, setResortHotel] = useState(initial.resort_hotel || '');
  const [revenue, setRevenue] = useState(initial.revenue || '');
  const [commissionPct, setCommissionPct] = useState(initial.commission_pct ?? (isNew && isHotel ? '10' : ''));
  const [commissionAmount, setCommissionAmount] = useState(initial.commission_amount || '');
  const [contractValue, setContractValue] = useState(initial.total_contract_value ?? '');
  const [paymentStatus, setPaymentStatus] = useState(initial.payment_status ?? 'pending_booking');
  const [invoiceSent, setInvoiceSent] = useState(initial.invoice_sent_date ?? '');
  const [paymentReceived, setPaymentReceived] = useState(initial.paid_date ?? '');
  const [recordAdvance, setRecordAdvance] = useState(false);
  const showInvoiceFields = invoicesEligible || recordAdvance;
  const invoiceSentApplies = paymentStatus === 'invoiced' || paymentStatus === 'paid';
  const [flag, setFlag] = useState(() => pointTypeDraft(initial.hotel_flag ?? initialHotelPoints?.point_type ?? ''));
  const [pointsStatus, setPointsStatus] = useState<HotelPointsStatus>(
    resolvedHotelPointsStatus(initial.hotel_points_status, initialHotelPoints)
  );
  const [pointCount, setPointCount] = useState(initialHotelPoints?.points?.toString() ?? '');
  const [pointsReceived, setPointsReceived] = useState(initialHotelPoints?.received ?? false);
  const [pointsReceivedDate, setPointsReceivedDate] = useState(initialHotelPoints?.received_date ?? '');
  const requiresPointsDate = pointsReceived && (!initialHotelPoints?.received || Boolean(initialHotelPoints.received_date));
  const [pointsRequestId] = useState(() => crypto.randomUUID());
  const [amountManual, setAmountManual] = useState(() => Boolean(
    initial.commission_amount != null &&
    Number(initial.commission_amount) !== Number(calculatedLineCommission(initial.revenue, initial.commission_pct) || NaN)
  ));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function changeInvoiceStatus(status: PaymentStatus) {
    setPaymentStatus(status);
  }

  // Auto-recompute commission amount from revenue × pct unless user typed it manually.
  useEffect(() => {
    if (amountManual) return;
    const calculated = calculatedLineCommission(revenue, commissionPct);
    if (calculated) {
      setCommissionAmount(calculated);
    } else {
      setCommissionAmount('');
    }
  }, [revenue, commissionPct, amountManual]);

  const today = formatDateInputValue(bookingBusinessDay());
  const draftFacts = JSON.stringify([paymentStatus, invoiceSent, paymentReceived]);
  const [serverDateErrors, setServerDateErrors] = useState<{ facts: string; fields: InvoiceFieldErrors } | null>(null);
  const invoiceChanged = paymentStatus !== (initial.payment_status ?? 'pending_booking') ||
    invoiceSent !== (initial.invoice_sent_date ?? '') || paymentReceived !== (initial.paid_date ?? '');
  const dateErrors = {
    ...((invoiceChanged || (isNew && showInvoiceFields)) ? invoiceCorrectionErrors(paymentStatus, invoiceSent, paymentReceived) : {}),
    ...(serverDateErrors?.facts === draftFacts ? serverDateErrors.fields : {}),
  };
  const dateConflict = Boolean(dateErrors.invoice || dateErrors.payment);
  const handleSave = async () => {
    if (saving) return;
    // For hotels: vendor/brand is just the event's client company; the line's
    // own identifier is the property/resort. For others: vendor is required.
    const finalCompany = isHotel
      ? (companyName.trim() || (eventCompanyName ?? '').trim() || resortHotel.trim() || 'Hotel')
      : companyName.trim();
    if (isHotel && !resortHotel.trim()) {
      setErr('Hotel / Property is required.');
      return;
    }
    if (!finalCompany) {
      setErr('Vendor / company name is required.');
      return;
    }
    if (contractValue && !/^(?:\d{1,12}(?:\.\d{0,2})?|\.\d{1,2})$/.test(contractValue)) {
      setErr('Enter a valid total contract value with up to two decimal places.');
      return;
    }
    if (commissionPct && !/^(?:\d{1,3}(?:\.\d{0,2})?|\.\d{1,2})$/.test(commissionPct)) {
      setErr('Enter a valid commission rate with up to two decimal places.');
      return;
    }
    if (dateConflict) return;
    const hotelFlag = pointTypeValue(flag);
    const amountKnown = isHotel && pointsStatus === 'contracted_known';
    const points = pointCount.trim() === '' ? null : Number(pointCount);
    const updatePointAmount = amountKnown && points !== initialHotelPoints?.points;
    const updatePointsReceived = amountKnown && pointsReceived !== (initialHotelPoints?.received ?? false);
    const receivedDate = pointsReceived ? pointsReceivedDate || null : null;
    const updatePointsDate = amountKnown && receivedDate !== (initialHotelPoints?.received_date ?? null);
    const updatePointProgram = Boolean(hotelFlag && hotelFlag !== initialHotelPoints?.point_type);
    if (isHotel && flag.selection === 'Other' && !hotelFlag) {
      setErr('Enter the hotel flag or choose a flag from the list.');
      return;
    }
    if (amountKnown && (points == null || !Number.isSafeInteger(points) || points < 0)) {
      setErr('Enter a valid whole number of points.');
      return;
    }
    if (amountKnown && !hotelFlag && !initialHotelPoints) {
      setErr('Choose a hotel flag for these points.');
      return;
    }
    if (amountKnown && requiresPointsDate && !receivedDate) {
      setErr('Enter the date the points were received.');
      return;
    }
    const savePoints = isHotel && (
      updatePointAmount || updatePointsReceived || updatePointsDate || (updatePointProgram && (amountKnown || initialHotelPoints))
    );
    setErr(null);
    setSaving(true);
    onSavingChange?.(true);
    try {
      const payload: CommissionLineItemCreate = {
        line_type: lineType,
        company_name: finalCompany,
        resort_hotel: trimToNullStr(resortHotel),
        arrival_date: initial.arrival_date ?? null,
        depart_date: initial.depart_date ?? null,
        revenue: trimToNullStr(revenue),
        commission_pct: trimToNullStr(commissionPct),
        commission_amount: trimToNullStr(commissionAmount),
        total_contract_value: trimToNullStr(contractValue),
        ...(isHotel ? {
          hotel_flag: hotelFlag || null,
          hotel_points_status: pointsStatus,
        } : {}),
        ...(savePoints ? {
          hotel_points: {
            request_id: initialHotelPoints?.id ?? pointsRequestId,
            ...(updatePointProgram ? { point_type: hotelFlag } : {}),
            ...(updatePointAmount ? { points } : {}),
            ...(updatePointsReceived ? { received: pointsReceived } : {}),
            ...(updatePointsDate ? { received_date: receivedDate } : {}),
          },
        } : {}),
        ...(!isNew ? { expected_invoice: {
          payment_status: initial.payment_status ?? 'pending_booking',
          invoice_sent_date: initial.invoice_sent_date ?? null,
          paid_date: initial.paid_date ?? null,
        } } : {}),
        payment_status: paymentStatus,
        invoice_sent_date: invoiceSent || null,
        paid_date: paymentReceived || null,
      };
      await onSave(payload);
    } catch (e: any) {
      setServerDateErrors({ facts: draftFacts, fields: getInvoiceFieldErrors(e) });
      setErr(getApiErrorMessage(e, 'Failed to save line item'));
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || saving) return;
    if (!window.confirm('Are you sure you want to delete this entry? This cannot be undone.')) return;
    setErr(null);
    setSaving(true);
    onSavingChange?.(true);
    try {
      await onDelete();
    } catch (e: any) {
      setErr(getApiErrorMessage(e, 'Failed to delete line item'));
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  };

  return (
    <div className="space-y-5">
      {err && <div role="alert" className="text-sm bg-red-50 text-red-700 px-3 py-2 rounded">{err}</div>}

      {/* Row 1: type + identifier(s) */}
      {isHotel ? (
        <div className="grid gap-3">
          <div className={flag.selection === 'Other' ? 'grid grid-cols-2 gap-3' : ''}>
            <label className="ta-field min-w-0"><span>Flag</span>
              <select className="ta-control w-full" value={flag.selection} onChange={event =>
                setFlag({ selection: event.target.value as typeof flag.selection, custom: flag.custom })}>
                <option value="">Select a flag</option>
                {POINT_TYPE_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            {flag.selection === 'Other' && <label className="ta-field min-w-0">Other flag
              <input className="ta-control w-full" type="text" value={flag.custom}
                onChange={event => setFlag({ ...flag, custom: event.target.value })} />
            </label>}
          </div>
          <label className="ta-field">Hotel / Property
            <input required className="ta-control w-full" type="text" value={resortHotel}
              onChange={event => setResortHotel(event.target.value)} placeholder="e.g., Secrets Cap Cana" />
          </label>
        </div>
      ) : (
        <div className="grid gap-3">
          <label className="ta-field">Vendor
            <input
              required
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="ta-control w-full"
            />
          </label>
          <label className="ta-field">Property / Destination
            <input
              type="text"
              value={resortHotel}
              onChange={(e) => setResortHotel(e.target.value)}
              className="ta-control w-full"
            />
          </label>
        </div>
      )}

      <section aria-label="Financials"
        className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <LineSectionIcon section="financials" />
        <div className="grid grid-cols-2 gap-3">
          <MoneyField label={LINE_FINANCIAL_LABEL.total_contract_value} value={contractValue} onChange={setContractValue} />
          <MoneyField label={LINE_FINANCIAL_LABEL.revenue} value={revenue} onChange={setRevenue} />
          <CommissionRateField value={commissionPct} onChange={setCommissionPct} />
          <MoneyField label={LINE_FINANCIAL_LABEL.commission_amount} value={commissionAmount}
            onChange={value => { setCommissionAmount(value); setAmountManual(Boolean(value)); }} />
        </div>
      </section>

      {canRecordAdvance && !invoicesEligible && <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5" checked={recordAdvance} onChange={change => {
          setRecordAdvance(change.target.checked);
          if (!change.target.checked) {
            setPaymentStatus(initial.payment_status ?? 'pending_booking');
            setInvoiceSent(initial.invoice_sent_date ?? '');
            setPaymentReceived(initial.paid_date ?? '');
          }
        }} />
        Record an invoice already sent under agreed advance terms
      </label>}
      {showInvoiceFields && <section aria-label="Invoices"
        className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <LineSectionIcon section="invoices" />
        <div className="grid items-start gap-3 sm:grid-cols-3">
          <label className="ta-field"><span>Invoice Status</span>
            <select className="ta-control w-full" disabled={saving} value={paymentStatus}
              onChange={event => changeInvoiceStatus(event.target.value as PaymentStatus)}>
              {PAYMENT_STATUS_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <InvoiceCorrectionDateField label="Invoice Sent" value={invoiceSent} max={today}
            required={invoiceSentApplies} error={dateErrors.invoice} disabled={saving}
            onChange={setInvoiceSent} />
          <InvoiceCorrectionDateField label="Payment Received Date" value={paymentReceived}
            min={invoiceSent || undefined} max={today} required={paymentStatus === 'paid'}
            error={dateErrors.payment} disabled={saving}
            onChange={setPaymentReceived} />
        </div>
      </section>}

      {isHotel && <section aria-label="Hotel loyalty points"
        className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <LineSectionIcon section="points" />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <label className="ta-field min-w-0"><span>Hotel Points</span>
            <select className="ta-control w-full" value={pointsStatus}
              onChange={event => setPointsStatus(event.target.value as HotelPointsStatus)}>
              {Object.entries(HOTEL_POINTS_STATUS_LABEL).map(([status, label]) =>
                <option key={status} value={status}>{label}</option>)}
            </select>
          </label>
          {pointsStatus === 'contracted_known' && <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <label className="ta-field">Number of Points
              <input type="number" min={0} max={Number.MAX_SAFE_INTEGER} step="1" className="ta-control w-full tabular-nums"
                value={pointCount} onChange={event => setPointCount(event.target.value)} />
            </label>
            <label className="ta-field"><span>Received</span>
              <select className="ta-control" value={pointsReceived ? 'yes' : 'no'}
                onChange={event => {
                  const received = event.target.value === 'yes';
                  setPointsReceived(received);
                  if (received) setPointsReceivedDate(previous => previous || formatDateInputValue(new Date()));
                }}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </label>
          </div>}
          {pointsStatus === 'contracted_known' && pointsReceived && <div className="sm:col-span-2">
            <PointsReceivedDateField value={pointsReceivedDate} onChange={setPointsReceivedDate} required={requiresPointsDate} />
          </div>}
        </div>
      </section>}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4">
        {onDelete && !isNew ? (
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving}
            className="min-h-10 rounded-md px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950"
          >
            Delete
          </button>
        ) : <span />}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="ta-control px-4"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || dateConflict}
            className="ta-primary"
          >
            {saving ? 'Saving…' : isNew ? `Add ${LINE_TYPE_LABEL[lineType]}` : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommissionView;
