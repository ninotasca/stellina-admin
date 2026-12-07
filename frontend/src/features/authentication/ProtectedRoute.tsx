import type { ReactElement } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../platform/auth/auth-context'
import { ViewState } from '../../platform/ui'
import { AuthLayout } from './Login'

export default function ProtectedRoute({ children, requireAdmin = false, renderPending }: {
  children: ReactElement
  requireAdmin?: boolean
  renderPending?: (state: ReactElement) => ReactElement
}) {
  const { status, isAuthenticated, isAdmin, loading, message, refresh } = useAuth()
  const location = useLocation()
  const showPending = (state: ReactElement) => renderPending?.(state) ?? <div className="mx-auto max-w-xl p-6">{state}</div>
  if (loading) return showPending(<ViewState kind="loading" title="Checking your access" />)
  if (status === 'unavailable') return showPending(<ViewState kind="unavailable" title="Authentication is unavailable"
    message={message ?? undefined} action={<button type="button" onClick={() => void refresh()}>Try again</button>} />)
  if (status === 'disabled') return <AuthLayout state="disabled"><ViewState kind="unavailable" title="Authentication is disabled" message="Stellina is not accepting sign-ins right now." /></AuthLayout>
  if (status === 'forbidden' || (isAuthenticated && requireAdmin && !isAdmin)) {
    return <AuthLayout><ViewState kind="forbidden" message="This account does not have permission to open this page."
      action={<Link className="ta-control" to="/sign-out">Sign out</Link>} /></AuthLayout>
  }
  if (!isAuthenticated) {
    const returnTo = location.pathname + location.search + location.hash
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />
  }
  return children
}
