import { useAuth } from '../../platform/auth/auth-context'
import { publicConfig } from '../../platform/config'
import type { ReactNode } from 'react'

function formatProvider(value: string): string {
  if (value === 'google') return 'Google'
  if (value === 'magic_login') return 'Magic Login'
  return value.replaceAll('_', ' ').replace(/\b\w/g, character => character.toUpperCase())
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-sm text-gray-500">{label}</dt><dd className="mt-1 break-words text-base font-medium text-gray-900">{children}</dd></div>
}

export function AccountProfilePage() {
  const auth = useAuth()
  const context = auth.context

  if (!context) return null

  const { identity } = context
  const name = identity.full_name || identity.email
  const initials = name.slice(0, 2).toUpperCase()

  return <div className="mx-auto max-w-[1400px] space-y-6 p-4 md:p-6">
    <header>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-brand-600">Account</p>
      <h1 className="text-2xl font-semibold text-gray-900 sm:text-3xl">Profile</h1>
      <p className="mt-2 text-sm leading-6 text-gray-500">Identity and access details for your current application session.</p>
    </header>

    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="text-lg font-semibold text-gray-900">Personal information</h2>
      <div className="mt-6 flex flex-col gap-5 border-b border-gray-100 pb-6 sm:flex-row sm:items-center">
        {identity.avatar_url ? <img src={identity.avatar_url} alt="" className="size-20 rounded-full object-cover" referrerPolicy="no-referrer" /> : <span className="grid size-20 shrink-0 place-items-center rounded-full bg-brand-100 text-xl font-semibold text-brand-700">{initials}</span>}
        <div className="min-w-0"><h3 className="truncate text-xl font-semibold text-gray-900">{name}</h3><p className="mt-1 truncate text-sm text-gray-500">{identity.email}</p><span className="mt-3 inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">{formatProvider(identity.provider)}</span></div>
      </div>
      <dl className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Full name">{identity.full_name || 'Not provided'}</Detail>
        <Detail label="Email address">{identity.email}</Detail>
        <Detail label="Sign-in method">{formatProvider(identity.provider)}</Detail>
      </dl>
    </section>

    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
      <div><h2 className="text-lg font-semibold text-gray-900">Access and session</h2><p className="mt-1 text-sm leading-6 text-gray-500">These values are issued by the authentication service and cannot be edited here.</p></div>
      <dl className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Application">{publicConfig.manifest.branding.displayName}</Detail>
        <Detail label="Roles">{context.roles.length ? context.roles.join(', ') : 'No roles assigned'}</Detail>
        <Detail label="Permissions">{context.permissions.length ? context.permissions.join(', ') : 'No permissions assigned'}</Detail>
        <Detail label="Session started">{formatTime(context.session_started_at)}</Detail>
        <Detail label="Session expires">{formatTime(context.session_expires_at)}</Detail>
        <Detail label="Idle timeout">{formatTime(context.idle_expires_at)}</Detail>
      </dl>
    </section>
  </div>
}
