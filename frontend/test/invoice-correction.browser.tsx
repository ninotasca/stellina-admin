import React, { useState } from 'react'
import { AxiosError } from 'axios'
import '@ninotasca/web-platform/ui/styles.css'
import '../src/index.css'
import '../src/platform/ui/tailadmin.css'
import { BookingLabDialog } from '../src/features/commissions/BookingLabDialog'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { LineItemEditForm } from '../src/features/commissions/CommissionView'
import { commissionApi } from '../src/features/commissions/api'
import { stellinaProtectedApiClient } from '../src/platform/http'
import type { CommissionLineItem, CommissionLineItemCreate, PaymentStatus } from '../src/features/commissions/types'

const root = createRoot(document.getElementById('root')!)
const check = (value: unknown, message: string) => { if (!value) throw new Error(message) }
const tick = () => new Promise(resolve => setTimeout(resolve, 0))
let key = 0
let saved: Partial<CommissionLineItem>
let calls = 0
let fail = false
let loseResponse = false
let validationFail = false
let cancelled = false
const untouched: Partial<CommissionLineItem> = { id: 'other', payment_status: 'paid', paid_date: '2026-01-03' }
let records: Partial<CommissionLineItem>[] = [untouched]
// Exercise the real API serializer/response path against an isolated fake server.
stellinaProtectedApiClient.defaults.adapter = async config => {
  check(config.baseURL === '/api/v1/stellina', 'wrong application namespace')
  if (config.method === 'put') {
    check(config.url === '/commissions/line-items/hotel', 'updated wrong vendor')
    if (fail || validationFail) {
      const data = validationFail ? { detail: { code: 'invoice_correction_invalid', message: 'Review the invoice dates.',
        field_errors: [{ field: 'paid_date', code: 'not_applicable', message: 'Clear the payment date or change the status back to Paid.' }] } } : { detail: 'unavailable' }
      throw new AxiosError('request failed', 'ERR_BAD_RESPONSE', config, undefined,
        { status: validationFail ? 422 : 503, statusText: 'Rejected', headers: {}, config, data })
    }
    const payload = JSON.parse(config.data as string)
    const current = records.find(line => line.id === 'hotel')!
    check(payload.expected_invoice, 'editor omitted its invoice baseline')
    if (Object.entries(payload.expected_invoice).some(([field, value]) => current[field as keyof CommissionLineItem] !== value)) {
      throw new AxiosError('Stale draft', 'ERR_BAD_RESPONSE', config, undefined,
        { status: 409, statusText: 'Conflict', headers: {}, config, data: { detail: {
          code: 'invoice_correction_conflict', message: 'This vendor changed. Reopen the category and review its dates before saving.',
        } } })
    }
    records = records.map(line => line.id === 'hotel' ? { ...line, ...payload } : line)
    if (loseResponse) {
      loseResponse = false
      throw new AxiosError('Response lost after commit', 'ERR_NETWORK', config)
    }
  } else check(config.method === 'get' && config.url === '/commissions/events/fixture', 'unexpected API operation')
  const data = config.method === 'put' ? records.find(line => line.id === 'hotel') : { line_items: records }
  return { status: 200, statusText: 'OK', headers: {}, config, data }
}
export function Editor({ initial }: { initial: Partial<CommissionLineItem> }) {
  const [busy, setBusy] = useState(false)
  return <div className="ta-shell"><BookingLabDialog title={`Edit ${initial.line_type === 'dmc' ? 'DMC' : 'Hotel'}`}
    headingIcon={<span aria-hidden="true">◇</span>} busy={busy} onClose={() => { cancelled = true }}>
    <LineItemEditForm initial={{ line_type: 'hotel', ...initial }}
      invoicesEligible canRecordAdvance={false} onSavingChange={setBusy} onCancel={() => { cancelled = true }}
      onSave={async (payload: CommissionLineItemCreate) => {
        calls++
        if (location.hash.includes('saving')) await new Promise(() => {})
        saved = await commissionApi.updateLineItem(initial.id!, payload)
      }} />
  </BookingLabDialog></div>
}
function open(initial: Partial<CommissionLineItem>) {
  records = [{ ...initial }, untouched]
  flushSync(() => root.render(<Editor key={++key} initial={initial} />))
}
const input = (label: string) => {
  const node = Array.from(document.querySelectorAll('label')).find(node => (node.querySelector('span')?.textContent?.trim() || node.textContent?.trim()) === label)
  return (node?.htmlFor ? document.getElementById(node.htmlFor) : node?.querySelector('input,select')) as HTMLInputElement | HTMLSelectElement
}
function change(label: string, value: string) {
  const node = input(label)
  check(node, `missing ${label}`)
  flushSync(() => {
    const proto = node instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(node, value)
    node.dispatchEvent(new Event(node instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  })
}
function button(label: string) {
  const node = Array.from(document.querySelectorAll('button')).find(node => (node.getAttribute('aria-label') || node.textContent?.trim()) === label)
  check(node, `missing ${label}`)
  return node!
}
function click(label: string) { flushSync(() => button(label).click()) }
const base = { id: 'hotel', line_type: 'hotel' as const, resort_hotel: 'Synthetic Hotel', company_name: 'Synthetic Vendor', payment_status: 'paid' as PaymentStatus, invoice_sent_date: '2026-01-01', paid_date: '2026-01-03' }
async function saveReopen(status: PaymentStatus, invoice: string, payment: string) {
  const before = calls
  click('Save')
  await tick()
  check(calls === before + 1, 'save was blocked')
  check(saved.payment_status === status && saved.invoice_sent_date === (invoice || null) && saved.paid_date === (payment || null), 'payload changed retained/cleared facts')
  const reopened = await commissionApi.getEvent('fixture')
  check(JSON.stringify(reopened.line_items.find(line => line.id === 'other')) === JSON.stringify(untouched), 'another vendor changed')
  open(reopened.line_items.find(line => line.id === 'hotel')!)
  check(input('Invoice Status').value === status && input('Invoice Sent').value === invoice && input('Payment Received Date').value === payment, 'reopen mismatch')
}
async function run() {
  open(base)
  click('Clear Payment Received Date')
  check(button('Save').disabled && input('Payment Received Date').getAttribute('aria-invalid') === 'true', 'required payment clear needs a field error')
  click('Undo clear Payment Received Date')
  click('Clear Invoice Sent')
  check(button('Save').disabled && input('Invoice Sent').getAttribute('aria-invalid') === 'true', 'required invoice clear needs a field error')
  click('Undo clear Invoice Sent')
  await saveReopen('paid', base.invoice_sent_date, base.paid_date)

  for (const line_type of ['hotel', 'dmc'] as const) {
    for (const status of ['invoiced', 'on_hold', 'upcoming', 'pending_booking', 'cancelled'] as PaymentStatus[]) {
      open({ ...base, line_type })
      change('Invoice Status', status)
      check(input('Invoice Sent').value === base.invoice_sent_date && input('Payment Received Date').value === base.paid_date, 'status erased dates')
      check(button('Save').disabled, 'conflict allowed save')
      click('Clear Payment Received Date')
      check(document.activeElement === input('Payment Received Date'), 'clear lost keyboard focus')
      check(input('Invoice Sent').value === base.invoice_sent_date, 'payment clear affected invoice')
      click('Undo clear Payment Received Date')
      check(input('Payment Received Date').value === base.paid_date, 'undo lost payment')
      click('Clear Payment Received Date')
      const keep = status === 'invoiced' || status === 'on_hold'
      if (!keep) click('Clear Invoice Sent')
      await saveReopen(status, keep ? base.invoice_sent_date : '', '')
    }
    // On Hold supports clearing both, including Undo after a status change.
    open({ ...base, line_type })
    change('Invoice Status', 'on_hold')
    click('Clear Invoice Sent')
    click('Clear Payment Received Date')
    check(document.body.textContent?.includes('Clears on save'), 'clear confirmation absent')
    await saveReopen('on_hold', '', '')
    for (const status of ['upcoming', 'pending_booking', 'cancelled', 'on_hold'] as PaymentStatus[]) {
      open({ ...base, line_type, payment_status: 'invoiced', paid_date: null })
      change('Invoice Status', status)
      check(input('Invoice Sent').value === base.invoice_sent_date, 'invoiced transition lost date')
      if (status !== 'on_hold') click('Clear Invoice Sent')
      await saveReopen(status, status === 'on_hold' ? base.invoice_sent_date : '', '')
    }
  }
  // A real API-shaped response must survive the owned Axios error normalizer.
  open(base)
  validationFail = true
  click('Save')
  await tick()
  check(input('Payment Received Date').getAttribute('aria-invalid') === 'true' &&
    document.body.textContent?.includes('Clear the payment date or change the status back to Paid.'), 'API field error was lost')
  check(input('Payment Received Date').value === base.paid_date, 'API rejection discarded draft')
  validationFail = false
  change('Invoice Status', 'invoiced')
  click('Clear Payment Received Date')
  await saveReopen('invoiced', base.invoice_sent_date, '')
  open(base)
  change('Invoice Status', 'invoiced')
  click('Clear Payment Received Date')
  fail = true
  click('Save')
  await tick()
  check(document.querySelector('[role="alert"]') && input('Payment Received Date').value === '', 'failed save lost draft/error')
  fail = false
  await saveReopen('invoiced', base.invoice_sent_date, '')
  for (const line_type of ['hotel', 'dmc'] as const) {
    open({ ...base, line_type })
    change('Invoice Status', 'invoiced')
    click('Clear Payment Received Date')
    const beforeLoss = calls
    loseResponse = true
    click('Save')
    await tick()
    check(calls === beforeLoss + 1 && records.find(line => line.id === 'hotel')?.paid_date === null,
      'lost-response fixture did not commit the correction')
    check(document.querySelector('[role="alert"]') && !button('Save').disabled &&
      input('Invoice Status').value === 'invoiced' && input('Payment Received Date').value === '',
      'lost response discarded the retryable draft or reported success')
    const readback = await commissionApi.getEvent('fixture')
    check(readback.line_items.find(line => line.id === 'hotel')?.paid_date === null,
      'lost-response readback restored the cleared date')
    click('Save')
    await tick()
    check(document.body.textContent?.includes('Reopen the category') && input('Payment Received Date').value === '',
      'lost response retry must retain draft and report stale baseline')
    open(readback.line_items.find(line => line.id === 'hotel')!)
    await saveReopen('invoiced', base.invoice_sent_date, '')
  }
  for (const line_type of ['hotel', 'dmc'] as const) {
    open({ ...base, line_type })
    records = records.map(line => line.id === 'hotel' ? { ...line, invoice_sent_date: '2026-01-02' } : line)
    change('Invoice Status', 'invoiced')
    click('Clear Payment Received Date')
    const committed = JSON.stringify(records)
    click('Save')
    await tick()
    check(document.body.textContent?.includes('Reopen the category'), 'stale popup did not show conflict')
    check(input('Payment Received Date').value === '' && input('Invoice Sent').value === base.invoice_sent_date,
      'conflict discarded draft')
    check(JSON.stringify(records) === committed, 'stale popup overwrote newer correction')
  }
  open(base)
  change('Invoice Status', 'upcoming')
  click('Clear Invoice Sent')
  const before = calls
  const beforeCancel = JSON.stringify(records)
  click('Cancel')
  check(cancelled && calls === before && JSON.stringify(records) === beforeCancel, 'cancel saved draft')
  open({ ...base, invoice_sent_date: null, paid_date: null })
  change('Invoice Status', 'invoiced')
  check(button('Save').disabled, 'changed invalid legacy facts must be blocked')
  change('Invoice Status', 'paid')
  check(!button('Save').disabled, 'restoring legacy facts must allow unrelated edits')
  change('Hotel / Property', 'Corrected Synthetic Hotel')
  await saveReopen('paid', '', '')
  check(saved.resort_hotel === 'Corrected Synthetic Hotel', 'legacy unrelated edit was blocked')
  change('Payment Received Date', '2026-01-03')
  check(button('Save').disabled && input('Invoice Sent').getAttribute('aria-invalid') === 'true', 'unchanged-status correction not validated')
  change('Invoice Sent', '2026-01-04')
  check(button('Save').disabled, 'payment ordering not enforced')
  change('Invoice Sent', '2026-01-01')
  await saveReopen('paid', '2026-01-01', '2026-01-03')
  for (const status of ['invoiced', 'paid'] as PaymentStatus[]) {
    open({ ...base, payment_status: 'upcoming', invoice_sent_date: null, paid_date: null })
    change('Invoice Status', status)
    check(input('Invoice Sent').value === '' && button('Save').disabled, 'invented required date')
    change('Invoice Sent', '2026-01-01')
    if (status === 'paid') change('Payment Received Date', '2026-01-03')
    await saveReopen(status, '2026-01-01', status === 'paid' ? '2026-01-03' : '')
  }
  checkLayout()
  document.getElementById('result')!.textContent = 'PASS: matrix transitions; clear; undo; conflicts; retry; cancel; legacy; hotel; dmc'
}
async function visual() {
  document.documentElement.classList.toggle('dark', location.hash.includes('dark'))
  open(base)
  await tick()
  change('Invoice Status', 'upcoming')
  if (!location.hash.includes('conflict')) {
    click('Clear Invoice Sent')
    click('Clear Payment Received Date')
  }
  if (location.hash.includes('failure')) { fail = true; click('Save'); await tick() }
  if (location.hash.includes('saving')) { click('Save'); await tick() }
  checkLayout()
  document.getElementById('result')!.textContent = 'PASS: styled visual fixture'
}
function checkLayout() {
  const dialog = document.querySelector('dialog')!
  check(dialog.open, 'dialog not modal')
  check(dialog.scrollWidth <= dialog.clientWidth + 1, 'dialog horizontal overflow')
  check(document.documentElement.scrollWidth <= innerWidth, 'page horizontal overflow')
  if (innerWidth >= 640) {
    const fields = Array.from(dialog.querySelectorAll('section[aria-label=Invoices] input,section[aria-label=Invoices] select'))
    check(fields.every(node => Math.abs(node.getBoundingClientRect().top - fields[0].getBoundingClientRect().top) < 1), 'wide invoice controls must align')
  }
  for (const node of dialog.querySelectorAll('input,select,button,[role="alert"]')) {
    const bounds = node.getBoundingClientRect()
    check(bounds.left >= dialog.getBoundingClientRect().left && bounds.right <= dialog.getBoundingClientRect().right + 1, 'control outside dialog')
  }
  const luminance = (rgb: string) => {
    const channels = rgb.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(n => n / 255)
      .map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
  }
  const boundaryRatios: number[] = [], textRatios: number[] = []
  for (const node of dialog.querySelectorAll('.ta-invoice-date-control:not(:disabled)')) {
    const border = luminance(getComputedStyle(node).borderColor)
    const bg = luminance(getComputedStyle(node).backgroundColor)
    boundaryRatios.push((Math.max(border, bg) + .05) / (Math.min(border, bg) + .05))
    check(boundaryRatios.at(-1)! >= 3, `date control boundary contrast below 3:1: ${getComputedStyle(node).borderColor} / ${getComputedStyle(node).backgroundColor}`)
  }
  for (const node of dialog.querySelectorAll('label,[role="alert"],[role="status"],button:not(:disabled)')) {
    const style = getComputedStyle(node)
    let background = node
    while (getComputedStyle(background).backgroundColor === 'rgba(0, 0, 0, 0)' && background.parentElement) background = background.parentElement
    const foreground = luminance(style.color), bg = luminance(getComputedStyle(background).backgroundColor)
    textRatios.push((Math.max(foreground, bg) + .05) / (Math.min(foreground, bg) + .05))
    check(textRatios.at(-1)! >= 4.5, `low text contrast: ${node.textContent}`)
  }
  document.getElementById('result')!.dataset.contrast = JSON.stringify({ minText: Math.min(...textRatios), minBoundary: boundaryRatios.length ? Math.min(...boundaryRatios) : null })
}
void (location.hash ? visual() : run()).catch(error => { document.getElementById('result')!.textContent = `FAIL: ${error.message}` })
