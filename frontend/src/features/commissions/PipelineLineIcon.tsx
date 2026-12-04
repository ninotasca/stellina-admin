import type { LineType } from './types'
import { INVOICE_ICON_PATH } from '../../platform/ui/icon-paths'

const icons: Record<LineType, string> = {
  hotel: 'M3 18V9m18 9v-7a2 2 0 0 0-2-2H9v6m-6 0h18M5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  dmc: 'M4 21h16M10 21c1.7-4 2.5-8.1 2.2-12M12.2 9C8.6 4.3 4 6.1 3 9c3.1-1 5.9-1 9.2 0Zm0 0c-1-4.8 1.8-7.2 5-6.8C15.5 4 14 6.4 12.2 9Zm0 0c4.8-3.1 8.3-.9 9.8 2.3-3.5-1.6-6.5-2.4-9.8-2.3Zm0 0c-4.9.4-6.9 4-5.8 7 1.8-2.8 3.8-5.2 5.8-7Z',
  air: 'M10 10V5a2 2 0 1 1 4 0v5l7 4v3l-7-2v4l2 1v2l-4-1-4 1v-2l2-1v-4l-7 2v-3l7-4Z',
  cruise: 'M12 21v-5m-8 1 2-6 6-2 6 2 2 6M7 11V6h10v5m-5-5V3M3 19c2.4 0 3.6 2 6 2s3.6-2 6-2 3.6 2 6 2',
  other: 'M3 9h18v11H3zM8 9V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3m-4 3v5m-2.5-2.5h5',
}

export function PipelineLineIcon({ type, className = 'h-6 w-6' }: { type: LineType; className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinecap="round" strokeLinejoin="round"><path d={icons[type]} /></svg>
}

const sectionColors = {
  financials: 'bg-emerald-200 font-semibold text-emerald-950 dark:bg-emerald-800 dark:text-emerald-100',
  invoices: 'bg-red-200 text-red-950 dark:bg-red-800 dark:text-red-100',
  points: 'bg-blue-200 text-blue-950 dark:bg-blue-800 dark:text-blue-100',
}

export function LineSectionIcon({ section }: { section: keyof typeof sectionColors }) {
  return <span aria-hidden="true" className={`grid h-7 w-7 place-items-center rounded-md ${sectionColors[section]}`}>
    {section === 'financials' ? '$' : <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round">
      <path d={section === 'invoices' ? INVOICE_ICON_PATH : 'M3 19h18M5 16v-1a7 7 0 0 1 14 0v1H5ZM12 8V5m-1 0h2'} />
    </svg>}
  </span>
}
