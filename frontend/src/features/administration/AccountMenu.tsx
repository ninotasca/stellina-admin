import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../platform/auth/auth-context'
import { publicConfig } from '../../platform/config'

export function AccountMenu() {
  const { context } = useAuth()
  const name = context?.identity.full_name || context?.identity.email || 'Signed-in user'
  const email = context?.identity.email || 'Authenticated'
  const avatar = context?.identity.avatar_url
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const first = useRef<HTMLAnchorElement>(null)
  const last = useRef<HTMLAnchorElement>(null)
  const focusOnOpen = useRef<'first' | 'last' | null>(null)

  useEffect(() => {
    if (!open) return
    if (focusOnOpen.current === 'first') first.current?.focus()
    if (focusOnOpen.current === 'last') last.current?.focus()
    focusOnOpen.current = null

    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        focusOnOpen.current = event.key === 'ArrowDown' ? 'first' : 'last'
        setOpen(true)
      } else if (event.target === first.current || (event.target === trigger.current && event.key === 'ArrowUp')) {
        last.current?.focus()
      } else {
        first.current?.focus()
      }
    } else if (open && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault()
      const destination = event.key === 'Home' ? first : last
      destination.current?.focus()
    }
  }

  return <div className="relative shrink-0" ref={root} onKeyDown={onKeyDown} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }}>
    <button type="button" ref={trigger}
      className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-brand-100 text-sm font-semibold text-brand-700 ring-offset-2 transition hover:ring-2 hover:ring-brand-300 focus-visible:ring-2 focus-visible:ring-brand-500"
      aria-label="Open account menu" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? 'stellina-account' : undefined}
      onClick={event => {
        if (!open && event.detail === 0) focusOnOpen.current = 'first'
        setOpen(value => !value)
      }}>
      {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : name.slice(0, 2).toUpperCase()}
    </button>
    {open && <div id="stellina-account" className="ta-account-menu absolute right-0 z-10 mt-3 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white" role="menu" aria-label="Account">
      <div className="border-b border-gray-100 px-4 py-4" role="presentation">
        <p className="truncate text-sm font-semibold text-gray-900" title={name}>{name}</p>
        <p className="mt-0.5 truncate text-sm text-gray-500" title={email}>{email}</p>
      </div>
      <div className="p-2" role="presentation">
        <Link ref={first} to="/account" role="menuitem" onClick={() => setOpen(false)} className="ta-account-menu-link">
          <svg className="h-5 w-5 shrink-0 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
          Account profile
        </Link>
      </div>
      <div className="border-t border-gray-100 p-2" role="presentation">
        <Link ref={last} to="/sign-out" role="menuitem" onClick={() => setOpen(false)} className="ta-account-menu-link">
          <svg className="h-5 w-5 shrink-0 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          </svg>
          Sign out
        </Link>
      </div>
      <div className="border-t border-gray-100 px-4 py-4" role="presentation">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">System info</p>
        <dl className="mt-3 space-y-2">
          <div><dt className="sr-only">Environment</dt><dd>
            <span className="ta-account-environment inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
              data-production={publicConfig.environment === 'production'}>{publicConfig.environment}</span>
          </dd></div>
          <div><dt className="sr-only">Git build</dt><dd className="break-all font-mono text-xs font-medium uppercase tracking-wide text-gray-700" title="Git build version">
            Build {publicConfig.buildVersion || 'development'}
          </dd></div>
        </dl>
      </div>
    </div>}
  </div>
}
