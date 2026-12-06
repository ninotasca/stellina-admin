import type { LineType } from './types'
import { INVOICE_ICON_PATH } from '../../platform/ui/icon-paths'

const icons: Record<LineType, string> = {
  hotel: 'M3 18V9m18 9v-7a2 2 0 0 0-2-2H9v6m-6 0h18M5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  dmc: 'M4 21h16M10 21c1.7-4 2.5-8.1 2.2-12M12.2 9C8.6 4.3 4 6.1 3 9c3.1-1 5.9-1 9.2 0Zm0 0c-1-4.8 1.8-7.2 5-6.8C15.5 4 14 6.4 12.2 9Zm0 0c4.8-3.1 8.3-.9 9.8 2.3-3.5-1.6-6.5-2.4-9.8-2.3Zm0 0c-4.9.4-6.9 4-5.8 7 1.8-2.8 3.8-5.2 5.8-7Z',
  air: 'M10 10V5a2 2 0 1 1 4 0v5l7 4v3l-7-2v4l2 1v2l-4-1-4 1v-2l2-1v-4l-7 2v-3l7-4Z',
  cruise: 'M3 15h18l-3 4H7l-4-4Zm3 0v-4h12v4M9 11V8h6v3m-4-3V4h3v4M9 13h.01M12 13h.01M15 13h.01M5 22h14',
  other: 'M3 9h18v11H3zM8 9V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3m-4 3v5m-2.5-2.5h5',
}

export function PipelineLineIcon({ type, className = 'h-6 w-6' }: { type: LineType; className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinecap="round" strokeLinejoin="round"><path d={icons[type]} /></svg>
}

export function LineSectionIcon({ section }: { section: 'financials' | 'invoices' | 'points' }) {
  return <span aria-hidden="true" className="grid h-7 w-7 place-items-center font-semibold text-gray-600">
    {section === 'financials' ? '$' : <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round">
      <path d={section === 'invoices' ? INVOICE_ICON_PATH : 'M3 19h18M5 16v-1a7 7 0 0 1 14 0v1H5ZM12 8V5m-1 0h2'} />
    </svg>}
  </span>
}
