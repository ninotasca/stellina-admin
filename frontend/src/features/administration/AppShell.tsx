import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BrandMark } from '../authentication'
import { CreateBookingAction, NEW_BOOKING_PATH } from '../commissions'
import { AccountMenu } from './AccountMenu'
import { applyTheme, storedDarkTheme } from '../../platform/ui/theme'
import { COMMISSION_ICON_PATH, INVOICE_ICON_PATH } from '../../platform/ui/icon-paths'

const icons = {
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  commission: COMMISSION_ICON_PATH,
  hotel: 'M4 21V4h12v17m0-11h4v11M2 21h20M8 8h1m3 0h1m-5 4h1m3 0h1m-5 4h1m3 0h1',
  lifecycle: 'M8 5h12M8 12h12m-12 7h12M4 5h.01M4 12h.01M4 19h.01',
  invoice: INVOICE_ICON_PATH,
  abacus: 'M3 4h18v16H3z M8 4v16m8-16v16m-2-9h4m-12 5h4m-4-8h4',
  people: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-4M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm3-4a4 4 0 0 1 0 8',
  lab: 'M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4L12 3zm7 12v6m-3-3h6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M18 6 6 18',
  chevron: 'm6 9 6 6 6-6',
}

function Icon({ name, className = 'h-6 w-6' }: { name: keyof typeof icons; className?: string }) {
  return <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}

function ThemeIcon({ dark }: { dark: boolean }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {dark ? <><circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </> : <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />}
  </svg>
}

const navigation = [
  ['/dashboard', 'Home', 'home'],
  ['/commissions', 'Commissions', 'commission'],
  ['/commissions/list', 'Bookings', 'hotel'],
  ['/invoices', 'Invoices', 'invoice'],
  ['/points', 'Points', 'abacus'],
  ['/nimble', 'CRM', 'people'],
  ['/commissions/lifecycle', 'Booking Lifecycle', 'lifecycle'],
] as const

const experimental = [
  ['/hotel-comparisons', 'Hotel Comparison'],
  ['/rfps', 'RFPs'],
  ['/site-selection', 'Site Selection'],
  ['/experimental/home-designs', 'Home Design Lab'],
  ['/experimental/color-standards', 'Color Standards Lab'],
  ['/experimental/booking-designs', 'Booking Design Lab'],
  ['/experimental/pipeline-booking-designs', 'Pipeline Booking Design Lab'],
  ['/experimental/commission-grouping', 'Commission Grouping Lab'],
  ['/experimental/sandbox', 'Sandbox'],
  ...(import.meta.env.DEV ? [['/experimental/workbook-finder', 'PeakMade Finder']] as const : []),
] as const

export default function AppShell({ pending }: { pending?: ReactNode }) {
  const { pathname } = useLocation()
  const [dark, setDark] = useState(storedDarkTheme)
  const [collapsed, setCollapsed] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [navigationFocused, setNavigationFocused] = useState(false)
  const [experimentChoice, setExperimentChoice] = useState<{ path: string; open: boolean } | null>(null)
  const mobileDrawer = useRef<HTMLDialogElement>(null)
  const mobileTrigger = useRef<HTMLButtonElement>(null)
  const hasExperimentalPage = experimental.some(([to]) => pathname === to || pathname.startsWith(to + '/'))
  const experimentExpanded = experimentChoice?.path === pathname ? experimentChoice.open : hasExperimentalPage
  const expanded = !collapsed || hovered || navigationFocused

  function closeMobileNavigation() {
    mobileDrawer.current?.close()
    mobileTrigger.current?.focus()
  }

  useEffect(() => { applyTheme(dark) }, [dark])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1280px)')
    const closeDrawer = () => { if (desktop.matches) mobileDrawer.current?.close() }
    desktop.addEventListener('change', closeDrawer)
    return () => desktop.removeEventListener('change', closeDrawer)
  }, [])

  function renderNav(showText: boolean, mobile = false) {
    const close = () => { if (mobile) closeMobileNavigation() }
    return <>
      <div className="flex h-24 shrink-0 items-center justify-center">
        <Link to="/dashboard" aria-label="Stellina home" title="Stellina home" onClick={close} className="grid h-11 w-11 place-items-center rounded-xl border border-brand-100 bg-brand-50">
          <BrandMark variant="compact" />
        </Link>
        {mobile && <button type="button" className="ta-icon-button absolute right-4 top-7" aria-label="Close navigation" onClick={close}><Icon name="close" /></button>}
      </div>
      <nav aria-label="Primary navigation" className="overflow-y-auto pb-5">
        <p className={`mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500 ${showText ? '' : 'text-center'}`}>{showText ? 'Workspace' : '•••'}</p>
        <ul className="space-y-1">
          {navigation.filter(([to]) => !mobile || (to !== '/nimble' && to !== '/commissions/lifecycle')).map(([to, label, icon]) => <li key={to}>
            <NavLink to={to} end aria-label={label} title={showText ? undefined : label} onClick={close}
              data-current={label === 'Bookings' && pathname === NEW_BOOKING_PATH ? true : undefined}
              className={`ta-menu-item ${showText ? '' : 'justify-center'}`}>
              <Icon name={icon} />{showText && <span>{label}</span>}
            </NavLink>
          </li>)}
          {!mobile && <li>
            <button type="button" aria-label="Experimental" title="Experimental"
              aria-expanded={experimentExpanded && showText} aria-controls="desktop-experiments"
              data-current={hasExperimentalPage} className={`ta-menu-item w-full ${showText ? '' : 'justify-center'}`}
              onClick={() => {
                if (!showText) setCollapsed(false)
                setExperimentChoice({ path: pathname, open: !showText || !experimentExpanded })
              }}>
              <Icon name="lab" />{showText && <><span>Experimental</span><Icon name="chevron" className={`ml-auto h-4 w-4 ${experimentExpanded ? 'rotate-180' : ''}`} /></>}
            </button>
            <ul id="desktop-experiments" hidden={!showText || !experimentExpanded} className="ml-7 mt-1 space-y-1">
              {experimental.map(([to, label]) => <li key={to}><NavLink to={to} onClick={close} className="ta-menu-item">{label}</NavLink></li>)}
            </ul>
          </li>}
        </ul>
      </nav>
    </>
  }

  return <div className="ta-shell min-h-screen bg-gray-50 text-gray-900">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:bg-white focus:p-3">Skip to content</a>
    <aside className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-gray-200 bg-white px-5 transition-[width] xl:flex ${expanded ? 'w-[290px]' : 'w-[90px]'}`}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={event => { if (event.target instanceof HTMLElement && event.target.closest('nav')) setNavigationFocused(true) }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setNavigationFocused(false) }}>
      {renderNav(expanded)}
    </aside>
    <dialog ref={mobileDrawer} onClose={() => mobileTrigger.current?.focus()} onClick={event => {
      if (event.target === event.currentTarget) closeMobileNavigation()
    }} className="ta-nav-drawer" aria-label="Navigation">
      <div className="flex h-full flex-col bg-white px-5">{renderNav(true, true)}</div>
    </dialog>
    <div className={`min-w-0 transition-[margin] ${expanded ? 'xl:ml-[290px]' : 'xl:ml-[90px]'}`}>
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-2 border-b border-gray-200 bg-white/95 px-3 backdrop-blur max-[374px]:gap-0 max-[374px]:px-0.5 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 max-[374px]:gap-0">
          <button type="button" ref={mobileTrigger} className="ta-icon-button ta-mobile-trigger" aria-label="Open navigation"
            onClick={event => {
              event.currentTarget.focus()
              mobileDrawer.current?.showModal()
            }}><Icon name="menu" /></button>
          <button type="button" className="ta-icon-button ta-desktop-trigger" aria-label={collapsed ? 'Pin expanded navigation' : 'Collapse navigation'}
            aria-pressed={!collapsed} onClick={() => { setCollapsed(value => !value); setHovered(false) }}><Icon name="menu" /></button>
          <Link to="/dashboard" className="ta-wordmark shrink-0" aria-label="Stellina Connections home">
            <img src="/brand/stellina-logo-white.png" alt="" />
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2 max-[374px]:gap-0 sm:gap-3">
          <CreateBookingAction />
          <button type="button" className="ta-theme-toggle" onClick={() => setDark(value => !value)}
            aria-label={dark ? 'Use light theme' : 'Use dark theme'}><ThemeIcon dark={dark} /></button>
          <AccountMenu />
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="ta-main min-w-0">{pending ?? <Outlet />}</main>
    </div>
  </div>
}
